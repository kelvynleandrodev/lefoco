import { NextRequest, NextResponse } from "next/server";
import { getAiService } from "@/lib/ai/service";
import {
  cleanQueryString,
  extractIsbnFromText,
  generateAiReadingTip,
  mapCategoryToPortuguese,
  searchCatalogBooks,
} from "@/lib/catalog-lookup";
import { checkRateLimit, getAiHourlyLimit } from "@/lib/security/rate-limit";
import { identifyBookRequestSchema } from "@/lib/security/schemas";
import { verifyRequestAuth } from "@/lib/security/verify-auth";
import type { BookCategory, IdentifiedBookCandidate } from "@/types/book";

interface VisionLlmResult {
  title?: string;
  subtitle?: string;
  author?: string;
  isbn?: string;
  publisher?: string;
  estimatedPages?: number;
  category?: string;
  synopsisPtBr?: string;
  aiTipPtBr?: string;
  confidence?: number;
  detectedPageNumber?: number;
}

const VALID_CATEGORIES = new Set<BookCategory>([
  "Ficção",
  "Produtividade",
  "Tecnologia",
  "Psicologia",
  "Biografia",
  "Fantasia",
  "Negócios",
  "Ciências",
  "Filosofia",
  "Outro",
]);

function normalizeCategory(cat?: string): BookCategory {
  if (!cat) return "Outro";
  for (const valid of VALID_CATEGORIES) {
    if (valid.toLowerCase() === cat.toLowerCase()) return valid;
  }
  return mapCategoryToPortuguese(cat);
}

function parseDataUrl(imageBase64: string, fallbackMime = "image/jpeg") {
  const match = imageBase64.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], base64: match[2] };
  }
  return { mimeType: fallbackMime, base64: imageBase64 };
}

function detectPageNumberFromOcr(ocrText: string): number | undefined {
  const explicitMatch = ocrText.match(/(?:p[aá]g(?:ina)?\.?\s*|page\s*)(\d{1,4})/i);
  if (explicitMatch) {
    const num = Number(explicitMatch[1]);
    if (num >= 1 && num <= 2500) return num;
  }
  const lines = ocrText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const edgeLines = [...lines.slice(0, 2), ...lines.slice(-2)];
  for (const line of edgeLines) {
    const m = line.match(/^[-–—\s]*(\d{1,4})[-–—\s]*$/);
    if (m) {
      const num = Number(m[1]);
      if (num >= 1 && num <= 2500) return num;
    }
  }
  return undefined;
}

function guessTitleAndAuthorFromOcr(
  ocrText: string,
  ocrLines: Array<{ text: string; height?: number; confidence?: number }>
) {
  const noiseRegex =
    /(best[\s-]*seller|nova\s+edi[cç][aã]o|edi[cç][aã]o|pref[aá]cio|milh[oõ]es\s+de\s+exemplares|editora|alta\s+books|sextante|companhia\s+das\s+letras|intrinseca|objetiva|harpercollins|rocco|alep[h]?|novatec|l&pm|^\d+$)/i;

  const cleanLines = (
    ocrLines.length > 0
      ? ocrLines
      : ocrText.split(/\r?\n/).map((text) => ({ text, height: 16, confidence: 75 }))
  )
    .map((l) => ({
      text: l.text.replace(/[|_~`]+/g, " ").replace(/\s+/g, " ").trim(),
      height: l.height ?? 16,
      confidence: l.confidence ?? 75,
    }))
    .filter((l) => l.text.length >= 2 && !noiseRegex.test(l.text));

  const sortedByHeight = [...cleanLines].sort((a, b) => b.height - a.height);
  const topHeight = sortedByHeight[0]?.height ?? 16;

  const titleParts = sortedByHeight
    .filter((l) => l.height >= topHeight * 0.72)
    .slice(0, 3)
    .map((l) => l.text);

  const title = titleParts.join(" ").trim() || cleanLines[0]?.text || "";

  const remaining = cleanLines.filter((l) => !titleParts.includes(l.text));
  const authorLine =
    remaining.find((l) => l.text.split(" ").length >= 2 && l.text.split(" ").length <= 4) ??
    remaining[0];

  const searchQuery = cleanQueryString(
    [title, authorLine?.text].filter(Boolean).join(" ") || ocrText
  );

  return {
    guessedTitle: title || "Livro Escaneado",
    guessedAuthor: authorLine?.text || "Autor a confirmar",
    searchQuery,
  };
}

export async function POST(request: NextRequest) {
  try {
    // 1. Autenticação (exige token Firebase quando Firebase estiver configurado)
    const authResult = await verifyRequestAuth(request, {
      requireAuthWhenEnabled: true,
    });
    if (!authResult.ok) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status });
    }

    // 2. Rate limiting por usuário/IP
    const rate = checkRateLimit(
      `identify:${authResult.actor.uid}`,
      getAiHourlyLimit(),
      60 * 60 * 1000
    );
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Limite de análises atingido por esta hora. Tente novamente em ${Math.ceil(
            rate.resetInSeconds / 60
          )} min.`,
        },
        { status: 429 }
      );
    }

    // 3. Validação estrita com Zod (tamanho, MIME e formato)
    const rawJson = await request.json();
    const parsed = identifyBookRequestSchema.safeParse(rawJson);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Dados de imagem inválidos.",
        },
        { status: 400 }
      );
    }

    const { imageBase64, mimeType, ocrText, ocrLines, isbn, provider, mode, aiConsent } =
      parsed.data;

    const detectedIsbn = isbn || extractIsbnFromText(ocrText);
    const aiService = getAiService();

    let llmResult: VisionLlmResult | null = null;
    let usedEngine: "gemini" | "ocr-local" | "catalog" = "ocr-local";

    // Só envia imagem para Gemini na nuvem quando houver consentimento de IA + chave no servidor
    const canUseGeminiCloud =
      provider !== "local" &&
      Boolean(imageBase64) &&
      aiConsent &&
      aiService.isCloudAiConfigured();

    if (canUseGeminiCloud && imageBase64) {
      const { mimeType: resolvedMime, base64 } = parseDataUrl(imageBase64, mimeType);
      const visionPrompt =
        mode === "page"
          ? `Analise esta foto de uma página aberta de livro. Identifique o número da página visível (se houver) e, se possível pelos cabeçalhos/rodapés, o título e autor do livro. Nunca reproduza trechos extensos do texto. Responda APENAS em JSON válido: {"title": string, "author": string, "detectedPageNumber": number|null, "confidence": number, "aiTipPtBr": string}.`
          : `Você é uma IA especialista em catalogação de livros. Analise a foto desta capa, contracapa ou código de barras e extraia os metadados bibliográficos sem inventar informações ausentes. Responda APENAS em JSON válido (em português do Brasil para sinopse original curta e dica): {"title": string, "subtitle": string|null, "author": string, "isbn": string|null, "publisher": string|null, "estimatedPages": number, "category": "Ficção"|"Produtividade"|"Tecnologia"|"Psicologia"|"Biografia"|"Fantasia"|"Negócios"|"Ciências"|"Filosofia"|"Outro", "synopsisPtBr": string, "aiTipPtBr": string, "confidence": number}.`;

      const aiRes = await aiService.analyzeImageJson<VisionLlmResult>({
        task: mode === "page" ? "page_identify" : "book_identify",
        actorId: authResult.actor.uid,
        prompt: visionPrompt,
        imageBase64: base64,
        mimeType: resolvedMime,
      });

      if (aiRes?.data) {
        llmResult = aiRes.data;
        usedEngine = "gemini";
      }
    }

    if (mode === "page") {
      const pageNum = llmResult?.detectedPageNumber ?? detectPageNumberFromOcr(ocrText);
      return NextResponse.json({
        candidate: {
          title: llmResult?.title || "Página fotografada",
          author: llmResult?.author || "",
          totalPages: 0,
          category: "Outro",
          confidence: llmResult?.confidence ?? (pageNum ? 0.88 : 0.45),
          engine: usedEngine,
          detectedPageNumber: pageNum,
          aiTip:
            llmResult?.aiTipPtBr ||
            (pageNum
              ? `Página ${pageNum} detectada na foto! Confirme para atualizar seu progresso e ganhar XP.`
              : "Não consegui enxergar o número da página com clareza — ajuste manualmente abaixo."),
          rawExtractedText: ocrText.slice(0, 300),
        } satisfies IdentifiedBookCandidate,
        usedCloudAi: usedEngine === "gemini",
        rateRemaining: rate.remaining,
      });
    }

    if (llmResult && llmResult.title) {
      const llmIsbn = llmResult.isbn ? extractIsbnFromText(llmResult.isbn) : detectedIsbn;
      const enriched = await searchCatalogBooks({
        query: `${llmResult.title} ${llmResult.author ?? ""}`,
        isbn: llmIsbn,
      });
      const bestMatch = enriched[0];
      const category = normalizeCategory(llmResult.category || bestMatch?.category);
      const totalPages = bestMatch?.totalPages || llmResult.estimatedPages || 256;

      const candidate: IdentifiedBookCandidate = {
        title: bestMatch?.title || llmResult.title,
        subtitle: llmResult.subtitle || bestMatch?.subtitle,
        author: bestMatch?.author || llmResult.author || "Autor desconhecido",
        isbn: bestMatch?.isbn || llmIsbn,
        publisher: llmResult.publisher || bestMatch?.publisher,
        totalPages,
        category,
        coverUrl: bestMatch?.coverUrl,
        synopsis: llmResult.synopsisPtBr || bestMatch?.synopsis,
        aiTip:
          llmResult.aiTipPtBr || generateAiReadingTip(llmResult.title, category, totalPages),
        confidence: llmResult.confidence ?? 0.94,
        engine: "gemini",
        alternatives: enriched.slice(1, 5),
      };

      return NextResponse.json({
        candidate,
        usedCloudAi: true,
        rateRemaining: rate.remaining,
      });
    }

    // Fallback gratuito sem chave / sem consentimento nuvem: OCR Local + Catálogo
    const { guessedTitle, guessedAuthor, searchQuery } = guessTitleAndAuthorFromOcr(
      ocrText,
      ocrLines
    );

    const catalogMatches = await searchCatalogBooks({
      query: searchQuery || guessedTitle,
      isbn: detectedIsbn,
    });

    if (catalogMatches.length > 0) {
      const primary = catalogMatches[0];
      const candidate: IdentifiedBookCandidate = {
        ...primary,
        confidence: detectedIsbn ? 0.96 : Math.max(primary.confidence, 0.82),
        engine: detectedIsbn ? "catalog" : "ocr-local",
        rawExtractedText: ocrText.slice(0, 300),
        alternatives: catalogMatches.slice(1, 5),
      };
      return NextResponse.json({
        candidate,
        usedCloudAi: false,
        rateRemaining: rate.remaining,
      });
    }

    const fallbackCategory: BookCategory = "Outro";
    const fallbackCandidate: IdentifiedBookCandidate = {
      title: guessedTitle,
      author: guessedAuthor,
      isbn: detectedIsbn,
      totalPages: 240,
      category: fallbackCategory,
      aiTip: generateAiReadingTip(guessedTitle, fallbackCategory, 240),
      confidence: ocrText.trim().length > 8 ? 0.62 : 0.35,
      engine: "ocr-local",
      rawExtractedText: ocrText.slice(0, 300),
      alternatives: [],
    };

    return NextResponse.json({
      candidate: fallbackCandidate,
      usedCloudAi: false,
      rateRemaining: rate.remaining,
    });
  } catch (error) {
    console.error("AI identify error:", error);
    return NextResponse.json(
      { error: "Falha ao analisar a imagem do livro." },
      { status: 500 }
    );
  }
}
