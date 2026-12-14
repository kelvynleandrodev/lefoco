import { z } from "zod";

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const MAX_BASE64_CHARS = 4_200_000; // ~3.1 MB em binário (abaixo do teto de 4.5 MB da Vercel)

export const ocrLineSchema = z.object({
  text: z.string().max(400),
  height: z.number().min(1).max(2000).optional(),
  confidence: z.number().min(0).max(100).optional(),
});

export const identifyBookRequestSchema = z
  .object({
    imageBase64: z.string().max(MAX_BASE64_CHARS, "Imagem excede o limite de 3 MB.").optional(),
    mimeType: z.string().max(60).optional(),
    ocrText: z.string().max(12_000).optional().default(""),
    ocrLines: z.array(ocrLineSchema).max(250).optional().default([]),
    isbn: z.string().max(32).optional(),
    provider: z.enum(["auto", "gemini", "local"]).optional().default("auto"),
    mode: z.enum(["cover", "page"]).optional().default("cover"),
    aiConsent: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.imageBase64) {
      const match = data.imageBase64.match(/^data:([^;]+);base64,/);
      const effectiveMime = (match?.[1] || data.mimeType || "image/jpeg").toLowerCase();
      if (!ALLOWED_IMAGE_MIME.has(effectiveMime)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Formato de imagem não suportado. Envie JPEG, PNG ou WebP.",
          path: ["imageBase64"],
        });
      }
    }
  });

export const searchBooksQuerySchema = z.object({
  q: z.string().trim().max(160).optional().default(""),
  isbn: z
    .string()
    .trim()
    .regex(/^[0-9Xx-\s]{0,20}$/, "ISBN inválido.")
    .optional(),
});

export const backupImportSchema = z.object({
  schemaVersion: z.number().int().min(1).max(5).optional(),
  app: z.string().optional(),
  data: z
    .object({
      books: z.array(z.record(z.string(), z.unknown())).max(2000),
      sessions: z.array(z.record(z.string(), z.unknown())).max(10_000).optional().default([]),
      user: z.record(z.string(), z.unknown()),
      knowledgeItems: z.array(z.record(z.string(), z.unknown())).optional(),
      knowledgeLinks: z.array(z.record(z.string(), z.unknown())).optional(),
      reviewCards: z.array(z.record(z.string(), z.unknown())).optional(),
      aiConversations: z.array(z.record(z.string(), z.unknown())).optional(),
      readingPlans: z.array(z.record(z.string(), z.unknown())).optional(),
    })
    .optional(),
  // Também aceita AppDataState direto sem wrapper
  books: z.array(z.record(z.string(), z.unknown())).max(2000).optional(),
  sessions: z.array(z.record(z.string(), z.unknown())).max(10_000).optional(),
  user: z.record(z.string(), z.unknown()).optional(),
});
