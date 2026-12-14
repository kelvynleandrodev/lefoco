"use client";

export interface OcrLineBox {
  text: string;
  height: number;
  confidence: number;
}

export interface ClientVisionSignals {
  compressedAiImage: string;
  thumbnailDataUrl: string;
  isbn?: string;
  ocrText: string;
  ocrLines: OcrLineBox[];
}

export async function resizeImageDataUrl(
  sourceDataUrl: string,
  maxWidth: number,
  quality = 0.84
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
      const w = Math.max(1, Math.round(img.width * ratio));
      const h = Math.max(1, Math.round(img.height * ratio));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(sourceDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => reject(new Error("Não foi possível processar a imagem."));
    img.src = sourceDataUrl;
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Erro ao ler o arquivo."));
    reader.readAsDataURL(file);
  });
}

async function detectBarcodeIsbn(imageDataUrl: string): Promise<string | undefined> {
  // 1. Native Chrome BarcodeDetector API if available
  try {
    const win = window as unknown as {
      BarcodeDetector?: new (opts?: { formats?: string[] }) => {
        detect: (img: HTMLImageElement) => Promise<Array<{ rawValue?: string }>>;
      };
    };
    if (win.BarcodeDetector) {
      const detector = new win.BarcodeDetector({
        formats: ["ean_13", "ean_8", "upc_a"],
      });
      const img = new Image();
      img.src = imageDataUrl;
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
      });
      const codes = await detector.detect(img);
      for (const c of codes) {
        const val = c.rawValue?.replace(/[^0-9Xx]/g, "");
        if (val && (val.startsWith("978") || val.startsWith("979") || val.length === 10)) {
          return val;
        }
      }
    }
  } catch {
    // fallback to zxing
  }

  // 2. Pure JS @zxing/browser fallback
  try {
    const { BrowserMultiFormatReader } = await import("@zxing/browser");
    const reader = new BrowserMultiFormatReader();
    const img = new Image();
    img.src = imageDataUrl;
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = rej;
    });
    const result = await reader.decodeFromImageElement(img);
    const val = result.getText()?.replace(/[^0-9Xx]/g, "");
    if (val && (val.startsWith("978") || val.startsWith("979") || val.length === 10)) {
      return val;
    }
  } catch {
    // no barcode in image
  }

  return undefined;
}

async function runLocalOcr(
  imageDataUrl: string,
  onProgress?: (label: string) => void
): Promise<{ ocrText: string; ocrLines: OcrLineBox[] }> {
  try {
    onProgress?.("Lendo título e autor na capa (OCR)...");
    const { createWorker } = await import("tesseract.js");

    const workerPromise = (async () => {
      const worker = await createWorker(["por", "eng"], 1, {
        logger: () => {},
      });
      try {
        const result = await worker.recognize(imageDataUrl);
        const rawText = result.data.text ?? "";
        const blocks = result.data.blocks ?? [];
        const ocrLines: OcrLineBox[] = [];
        for (const block of blocks) {
          for (const para of block.paragraphs ?? []) {
            for (const line of para.lines ?? []) {
              const text = line.text.trim();
              if (!text) continue;
              const height = Math.max(8, (line.bbox?.y1 ?? 0) - (line.bbox?.y0 ?? 0));
              ocrLines.push({
                text,
                height,
                confidence: line.confidence ?? 70,
              });
            }
          }
        }
        return { ocrText: rawText, ocrLines };
      } finally {
        await worker.terminate();
      }
    })();

    const timeoutPromise = new Promise<{ ocrText: string; ocrLines: OcrLineBox[] }>((resolve) =>
      setTimeout(() => resolve({ ocrText: "", ocrLines: [] }), 16000)
    );

    return await Promise.race([workerPromise, timeoutPromise]);
  } catch {
    return { ocrText: "", ocrLines: [] };
  }
}

export async function analyzeBookImageClient(
  sourceDataUrl: string,
  options?: {
    skipOcr?: boolean;
    onProgress?: (stepLabel: string) => void;
  }
): Promise<ClientVisionSignals> {
  options?.onProgress?.("Preparando imagem...");
  const [compressedAiImage, thumbnailDataUrl] = await Promise.all([
    resizeImageDataUrl(sourceDataUrl, 1080, 0.85),
    resizeImageDataUrl(sourceDataUrl, 400, 0.8),
  ]);

  options?.onProgress?.("Procurando código de barras ISBN...");
  const isbn = await detectBarcodeIsbn(compressedAiImage);

  let ocrText = "";
  let ocrLines: OcrLineBox[] = [];
  if (!options?.skipOcr && !isbn) {
    const ocr = await runLocalOcr(compressedAiImage, options?.onProgress);
    ocrText = ocr.ocrText;
    ocrLines = ocr.ocrLines;
  }

  return {
    compressedAiImage,
    thumbnailDataUrl,
    isbn,
    ocrText,
    ocrLines,
  };
}

export interface SampleBookPreset {
  id: string;
  label: string;
  titleLines: string[];
  author: string;
  accent: string;
  bgTop: string;
  bgBottom: string;
  isbn: string;
}

export const SAMPLE_COVER_PRESETS: SampleBookPreset[] = [
  {
    id: "sample-clean-code",
    label: "Código Limpo",
    titleLines: ["CÓDIGO", "LIMPO"],
    author: "Robert C. Martin",
    accent: "#38BDF8",
    bgTop: "#0F172A",
    bgBottom: "#1E293B",
    isbn: "9788576082675",
  },
  {
    id: "sample-duna",
    label: "Duna",
    titleLines: ["DUNA"],
    author: "Frank Herbert",
    accent: "#F59E0B",
    bgTop: "#2B1810",
    bgBottom: "#7C2D12",
    isbn: "9788576573135",
  },
  {
    id: "sample-essencialismo",
    label: "Essencialismo",
    titleLines: ["ESSENCIALISMO"],
    author: "Greg McKeown",
    accent: "#F8FAFC",
    bgTop: "#1E1B4B",
    bgBottom: "#312E81",
    isbn: "9788543102146",
  },
  {
    id: "sample-psicologia",
    label: "A Psicologia Financeira",
    titleLines: ["A PSICOLOGIA", "FINANCEIRA"],
    author: "Morgan Housel",
    accent: "#34D399",
    bgTop: "#064E3B",
    bgBottom: "#0F172A",
    isbn: "9786555111101",
  },
];

export function renderSampleBookCoverDataUrl(preset: SampleBookPreset): string {
  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = 840;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const grad = ctx.createLinearGradient(0, 0, 0, 840);
  grad.addColorStop(0, preset.bgTop);
  grad.addColorStop(1, preset.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 600, 840);

  // Subtle decorative spine & emblem
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fillRect(0, 0, 32, 840);

  ctx.strokeStyle = preset.accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, 504, 744);

  // Clean high-contrast typography so OCR reads it reliably
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.font = "bold 56px Arial, sans-serif";
  let y = 250;
  for (const line of preset.titleLines) {
    ctx.fillText(line, 310, y);
    y += 74;
  }

  // Accent divider
  ctx.fillStyle = preset.accent;
  ctx.fillRect(210, y + 10, 180, 6);

  // Author
  ctx.fillStyle = "#E2E8F0";
  ctx.font = "bold 34px Arial, sans-serif";
  ctx.fillText(preset.author, 310, 560);

  // ISBN footer
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "22px monospace";
  ctx.fillText(`ISBN ${preset.isbn}`, 310, 745);

  return canvas.toDataURL("image/jpeg", 0.92);
}

export function renderSampleOpenPageDataUrl(pageNumber = 128): string {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 820;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#F5F0E6";
  ctx.fillRect(0, 0, 640, 820);

  ctx.fillStyle = "#1E293B";
  ctx.font = "bold 24px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText(`pág. ${pageNumber}`, 575, 72);

  ctx.textAlign = "left";
  ctx.font = "22px Georgia, serif";
  const lines = [
    "Capítulo 6 — A força das pequenas vitórias",
    "",
    "Cada página lida envia um sinal claro para a",
    "sua mente: eu sou o tipo de pessoa que cumpre",
    "o combinado consigo mesma, um passo de cada vez.",
    "",
    "Não espere o dia perfeito de duas horas livres.",
    "Comece com cinco minutos agora e deixe a inércia",
    "positiva trabalhar a seu favor.",
  ];
  let y = 155;
  for (const line of lines) {
    ctx.fillText(line, 64, y);
    y += 42;
  }

  return canvas.toDataURL("image/jpeg", 0.9);
}
