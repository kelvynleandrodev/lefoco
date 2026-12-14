export type AiTaskKind =
  | "book_identify"
  | "page_identify"
  | "mentor_chat"
  | "knowledge_extract"
  | "flashcard_generate"
  | "answer_evaluate"
  | "connection_suggest"
  | "book_recommend"
  | "embedding";

export interface AiUsageMetrics {
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  provider: string;
  model: string;
}

export interface AiTextRequest {
  task: AiTaskKind;
  systemPrompt?: string;
  prompt: string;
  temperature?: number;
  maxOutputTokens?: number;
  jsonMode?: boolean;
}

export interface AiVisionRequest {
  task: AiTaskKind;
  prompt: string;
  imageBase64: string;
  mimeType: string;
  temperature?: number;
  maxOutputTokens?: number;
  jsonMode?: boolean;
}

export interface AiTextResponse {
  text: string;
  usage: AiUsageMetrics;
}

export interface AiEmbeddingResponse {
  vector: number[];
  usage: AiUsageMetrics;
}

export interface AiProvider {
  readonly name: string;
  isConfigured(): boolean;
  generateText(req: AiTextRequest): Promise<AiTextResponse>;
  analyzeImage(req: AiVisionRequest): Promise<AiTextResponse>;
  createEmbedding(text: string): Promise<AiEmbeddingResponse>;
}
