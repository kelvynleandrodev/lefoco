import { GeminiAiProvider } from "@/lib/ai/gemini-provider";
import type { AiProvider, AiTaskKind, AiUsageMetrics } from "@/lib/ai/types";

export const GROUNDED_BOOK_GUARDRAIL = [
  "Você é o assistente educacional do LêFoco Black.",
  "REGRAS INVIOLÁVEIS:",
  "1. Nunca invente fatos, citações ou conteúdos de capítulos de livros aos quais você não teve acesso explícito.",
  "2. Se o usuário perguntar sobre um capítulo ou detalhe que não está nas anotações/contexto fornecido, declare essa limitação com transparência.",
  "3. Nunca reproduza capítulos inteiros ou trechos extensos protegidos por direitos autorais; trabalhe sempre com explicações originais, sínteses e aplicações práticas.",
  "4. Responda em português do Brasil claro, acolhedor e objetivo.",
].join("\n");

class AiService {
  private provider: AiProvider;

  constructor(provider: AiProvider) {
    this.provider = provider;
  }

  getProviderName(): string {
    return this.provider.name;
  }

  isCloudAiConfigured(): boolean {
    return this.provider.isConfigured();
  }

  private logTelemetry(
    task: AiTaskKind,
    actorId: string,
    usage: AiUsageMetrics | null,
    error?: string
  ) {
    // Log estruturado sem dados pessoais ou segredos
    console.info(
      JSON.stringify({
        event: "lefoco_ai_call",
        task,
        actor: actorId.slice(0, 12),
        provider: usage?.provider ?? this.provider.name,
        model: usage?.model ?? "none",
        inputTokens: usage?.inputTokens ?? 0,
        outputTokens: usage?.outputTokens ?? 0,
        latencyMs: usage?.latencyMs ?? 0,
        ok: !error,
        error: error ? error.slice(0, 120) : undefined,
      })
    );
  }

  async analyzeImageJson<T>(params: {
    task: AiTaskKind;
    actorId: string;
    prompt: string;
    imageBase64: string;
    mimeType: string;
  }): Promise<{ data: T; usage: AiUsageMetrics } | null> {
    if (!this.provider.isConfigured()) return null;

    try {
      const res = await this.provider.analyzeImage({
        task: params.task,
        prompt: params.prompt,
        imageBase64: params.imageBase64,
        mimeType: params.mimeType,
        jsonMode: true,
        temperature: 0.2,
      });
      this.logTelemetry(params.task, params.actorId, res.usage);
      const parsed = JSON.parse(res.text) as T;
      return { data: parsed, usage: res.usage };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "unknown_error";
      this.logTelemetry(params.task, params.actorId, null, msg);
      return null;
    }
  }

  async generateGroundedText(params: {
    task: AiTaskKind;
    actorId: string;
    prompt: string;
    extraSystemPrompt?: string;
    temperature?: number;
    maxOutputTokens?: number;
    jsonMode?: boolean;
  }): Promise<{ text: string; usage: AiUsageMetrics }> {
    const systemPrompt = params.extraSystemPrompt
      ? `${GROUNDED_BOOK_GUARDRAIL}\n\n${params.extraSystemPrompt}`
      : GROUNDED_BOOK_GUARDRAIL;

    try {
      const res = await this.provider.generateText({
        task: params.task,
        systemPrompt,
        prompt: params.prompt,
        temperature: params.temperature,
        maxOutputTokens: params.maxOutputTokens,
        jsonMode: params.jsonMode,
      });
      this.logTelemetry(params.task, params.actorId, res.usage);
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "unknown_error";
      this.logTelemetry(params.task, params.actorId, null, msg);
      throw err;
    }
  }

  async createEmbedding(text: string, actorId: string): Promise<number[]> {
    if (!this.provider.isConfigured()) return [];
    try {
      const res = await this.provider.createEmbedding(text);
      this.logTelemetry("embedding", actorId, res.usage);
      return res.vector;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "unknown_error";
      this.logTelemetry("embedding", actorId, null, msg);
      return [];
    }
  }
}

let singletonService: AiService | null = null;

export function getAiService(): AiService {
  if (!singletonService) {
    singletonService = new AiService(new GeminiAiProvider());
  }
  return singletonService;
}
