import { NextRequest, NextResponse } from "next/server";
import {
  cleanQueryString,
  extractIsbnFromText,
  generateAiReadingTip,
  mapCategoryToPortuguese,
  searchCatalogBooks,
} from "@/lib/catalog-lookup";
import type { BookCategory, IdentifiedBookCandidate } from "@/types/book";

interface OcrLineInput {
  text: string;
  height?: number;
  confidence?: number;
}

interface IdentifyRequestBody {
  imageBase64?: string;
  mimeType?: string;
  ocrText?: string;
  ocrLines?: OcrLineInput[];
  isbn?: string;
  provider?: "auto" | "gemini" | "openai" | "local";
  userApiKey?: string;
  mode?: "cover" | "page";
}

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

async function callGeminiVision(
  apiKey: string,
  base64: string,
  mimeType: string,
  mode: "cover" | "page"
): Promise<VisionLlmResult | null> {
  const prompt =
    mode === "page"
      ? `Analise esta foto de uma página aberta de livro. Identifique o número da página visível (se houver) e, se possível pelos cabeçalhos/rodapés ou texto, o título e autor do livro. Responda APENAS em JSON válido com os campos: {"title": string, "author": string, "detectedPageNumber": number|null, "confidence": number (0 a 1), "aiTipPtBr": string}.`
      : `Você é uma IA especialista em catalogação de livros. Analise a foto desta capa, contracapa ou código de barras de livro e extraia todas as informações possíveis. Se não tiver certeza do número de páginas exato, faça uma estimativa realista para a edição. Responda APENAS em JSON válido (em português do Brasil para sinopse e dica) com as chaves: {"title": string, "subtitle": string|null, "author": string, "isbn": string|null, "publisher": string|null, "estimatedPages": number, "category": "Ficção"|"Produtividade"|"Tecnologia"|"Psicologia"|"Biografia"|"Fantasia"|"Negócios"|"Ciências"|"Filosofia"|"Outro", "synopsisPtBr": string, "aiTipPtBr": string, "confidence": number (0 a 1)}.`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inlineData: { mimeType, data: base64 } },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
      }
    );

    if (!res.ok) return null;
    const payload = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    return JSON.parse(rawText) as VisionLlmResult;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenAiVision(
  apiKey: string,
  dataUrl: string,
  mode: "cover" | "page"
): Promise<VisionLlmResult | null> {
  const prompt =
    mode === "page"
      ? `Analyze this photo of an open book page. Return valid JSON: {"title": string, "author": string, "detectedPageNumber": number|null, "confidence": number, "aiTipPtBr": string}.`
      : `Analyze this book cover/back cover photo and return valid JSON in Brazilian Portuguese for synopsis/tip: {"title": string, "subtitle": string|null, "author": string, "isbn": string|null, "publisher": string|null, "estimatedPages": number, "category": "Ficção"|"Produtividade"|"Tecnologia"|"Psicologia"|"Biografia"|"Fantasia"|"Negócios"|"Ciências"|"Filosofia"|"Outro", "synopsisPtBr": string, "aiTipPtBr": string, "confidence": number}.`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
        max_tokens: 500,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;
    return JSON.parse(content) as VisionLlmResult;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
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
  // Header or footer standalone number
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

function guessTitleAndAuthorFromOcr(ocrText: string, ocrLines: OcrLineInput[]) {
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

  // Rank lines by visual box height (largest text on cover is usually the title)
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
    const body = (await request.json()) as IdentifyRequestBody;
    const mode = body.mode ?? "cover";
    const provider = body.provider ?? "auto";
    const ocrText = body.ocrText ?? "";
    const ocrLines = body.ocrLines ?? [];
    const detectedIsbn = body.isbn || extractIsbnFromText(ocrText);

    const userKey = body.userApiKey?.trim();
    const geminiKey =
      (provider === "gemini" || (provider === "auto" && (!userKey || userKey.startsWith("AIza"))))
        ? userKey || process.env.GEMINI_API_KEY
        : process.env.GEMINI_API_KEY;
    const openAiKey =
      (provider === "openai" || (provider === "auto" && userKey?.startsWith("sk-")))
        ? userKey || process.env.OPENAI_API_KEY
        : process.env.OPENAI_API_KEY;

    let llmResult: VisionLlmResult | null = null;
    let usedEngine: "gemini" | "openai" | "ocr-local" | "catalog" = "ocr-local";

    if (provider !== "local" && body.imageBase64) {
      const { mimeType, base64 } = parseDataUrl(body.imageBase64, body.mimeType);
      if ((provider === "gemini" || provider === "auto") && geminiKey) {
        llmResult = await callGeminiVision(geminiKey, base64, mimeType, mode);
        if (llmResult) usedEngine = "gemini";
      }
      if (!llmResult && (provider === "openai" || provider === "auto") && openAiKey) {
        const dataUrl = body.imageBase64.startsWith("data:")
          ? body.imageBase64
          : `data:${mimeType};base64,${base64}`;
        llmResult = await callOpenAiVision(openAiKey, dataUrl, mode);
        if (llmResult) usedEngine = "openai";
      }
    }

    if (mode === "page") {
      const pageNum =
        llmResult?.detectedPageNumber ?? detectPageNumberFromOcr(ocrText);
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
        usedCloudAi: usedEngine === "gemini" || usedEngine === "openai",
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
          llmResult.aiTipPtBr ||
          generateAiReadingTip(llmResult.title, category, totalPages),
        confidence: llmResult.confidence ?? 0.94,
        engine: usedEngine,
        alternatives: enriched.slice(1, 5),
      };

      return NextResponse.json({ candidate, usedCloudAi: true });
    }

    // Zero-key local OCR + Catalog Enrichment engine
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
      return NextResponse.json({ candidate, usedCloudAi: false });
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

    return NextResponse.json({ candidate: fallbackCandidate, usedCloudAi: false });
  } catch (error) {
    console.error("AI identify error:", error);
    return NextResponse.json(
      { error: "Falha ao analisar a imagem do livro." },
      { status: 500 }
    );
  }
}
