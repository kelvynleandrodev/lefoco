import type {
  AiEmbeddingResponse,
  AiProvider,
  AiTextRequest,
  AiTextResponse,
  AiVisionRequest,
} from "@/lib/ai/types";

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
const DEFAULT_EMBEDDING_MODEL = "text-embedding-004";

interface GeminiApiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
  };
  error?: {
    message?: string;
    code?: number;
  };
}

export class GeminiAiProvider implements AiProvider {
  readonly name = "gemini";

  private getApiKey(): string | undefined {
    return process.env.GEMINI_API_KEY?.trim() || undefined;
  }

  private getModel(): string {
    return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  async generateText(req: AiTextRequest): Promise<AiTextResponse> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY não configurada no servidor.");
    }

    const model = this.getModel();
    const started = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);

    try {
      const body: Record<string, unknown> = {
        contents: [{ role: "user", parts: [{ text: req.prompt }] }],
        generationConfig: {
          temperature: req.temperature ?? 0.3,
          maxOutputTokens: req.maxOutputTokens ?? 1024,
          ...(req.jsonMode ? { responseMimeType: "application/json" } : {}),
        },
      };

      if (req.systemPrompt) {
        body.systemInstruction = { parts: [{ text: req.systemPrompt }] };
      }

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify(body),
        }
      );

      const data = (await res.json()) as GeminiApiResponse;
      if (!res.ok) {
        throw new Error(data.error?.message || `Gemini HTTP ${res.status}`);
      }

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      return {
        text,
        usage: {
          inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
          outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
          latencyMs: Date.now() - started,
          provider: this.name,
          model,
        },
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  async analyzeImage(req: AiVisionRequest): Promise<AiTextResponse> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY não configurada no servidor.");
    }

    const model = this.getModel();
    const started = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 16_000);

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: req.prompt },
                  {
                    inlineData: {
                      mimeType: req.mimeType,
                      data: req.imageBase64,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: req.temperature ?? 0.2,
              maxOutputTokens: req.maxOutputTokens ?? 700,
              ...(req.jsonMode ? { responseMimeType: "application/json" } : {}),
            },
          }),
        }
      );

      const data = (await res.json()) as GeminiApiResponse;
      if (!res.ok) {
        throw new Error(data.error?.message || `Gemini Vision HTTP ${res.status}`);
      }

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      return {
        text,
        usage: {
          inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
          outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
          latencyMs: Date.now() - started,
          provider: this.name,
          model,
        },
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  async createEmbedding(text: string): Promise<AiEmbeddingResponse> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY não configurada no servidor.");
    }

    const started = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_EMBEDDING_MODEL}:embedContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            model: `models/${DEFAULT_EMBEDDING_MODEL}`,
            content: { parts: [{ text: text.slice(0, 4000) }] },
            outputDimensionality: 256,
          }),
        }
      );

      if (!res.ok) {
        throw new Error(`Gemini Embedding HTTP ${res.status}`);
      }

      const data = (await res.json()) as { embedding?: { values?: number[] } };
      return {
        vector: data.embedding?.values ?? [],
        usage: {
          inputTokens: Math.ceil(text.length / 4),
          outputTokens: 0,
          latencyMs: Date.now() - started,
          provider: this.name,
          model: DEFAULT_EMBEDDING_MODEL,
        },
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}
