export type SkillKey =
  | "conhecimento"
  | "disciplina"
  | "criatividade"
  | "comunicacao"
  | "lideranca"
  | "pensamentoCritico";

export type IntellectualSkills = Record<SkillKey, number>;

export interface PrivacyPreferences {
  aiProcessingConsent: boolean;
  aiConsentUpdatedAt?: string;
  retainAiHistoryDays: number; // 0 = manter até exclusão manual
}

export interface LearningGoal {
  id: string;
  title: string;
  focusArea?: string;
  targetDate?: string;
  createdAt: string;
}

// Módulo 2 — Memória Inteligente (schema preparado na Fase 1)
export type KnowledgeKind =
  | "concept"
  | "idea"
  | "note"
  | "quote"
  | "reflection"
  | "learning"
  | "question";

export interface KnowledgeItem {
  id: string;
  userId?: string;
  bookId?: string;
  bookTitle?: string;
  chapterRef?: string;
  page?: number;
  kind: KnowledgeKind;
  title: string;
  content: string;
  tags: string[];
  embedding?: number[];
  source: "manual" | "ai_mentor" | "scanner";
  approved: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeLink {
  id: string;
  sourceId: string;
  targetId: string;
  relationLabel: string;
  reason: string;
  status: "suggested" | "approved" | "rejected";
  createdAt: string;
}

// Módulo 3 — Revisão Inteligente (repetição espaçada SM-2 / FSRS)
export type ReviewCardType = "flashcard" | "mcq" | "open";

export interface ReviewCard {
  id: string;
  knowledgeId?: string;
  bookId?: string;
  bookTitle?: string;
  topic: string;
  cardType: ReviewCardType;
  question: string;
  answer: string;
  options?: string[];
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  nextReviewAt: string;
  lastReviewedAt?: string;
  createdAt: string;
}

export interface ReviewAttempt {
  id: string;
  cardId: string;
  quality: 1 | 2 | 3 | 4; // 1=Errei, 2=Difícil, 3=Bom, 4=Fácil
  userAnswer?: string;
  aiFeedback?: string;
  reviewedAt: string;
}

// Módulo 1 — LêFoco AI (Mentor)
export interface AiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  bookId?: string;
  bookTitle?: string;
  citedKnowledgeIds?: string[];
  savedAsKnowledgeId?: string;
  createdAt: string;
}

export interface AiConversation {
  id: string;
  title: string;
  bookId?: string;
  bookTitle?: string;
  messages: AiMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface AiUsageLog {
  id: string;
  task: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  success: boolean;
  errorCode?: string;
  createdAt: string;
}

// Módulo 8 — Planejador Adaptativo
export interface ReadingPlan {
  id: string;
  title: string;
  targetBooksCount: number;
  deadlineDate: string;
  dailyPagesCapacity: number;
  dailyMinutesCapacity: number;
  priorities: string[];
  bookIds: string[];
  createdAt: string;
  updatedAt: string;
}

// Backup completo exportável / importável
export interface FullUserBackup {
  schemaVersion: 2;
  exportedAt: string;
  app: "lefoco-black";
  data: {
    books: unknown[];
    sessions: unknown[];
    user: unknown;
    knowledgeItems?: KnowledgeItem[];
    knowledgeLinks?: KnowledgeLink[];
    reviewCards?: ReviewCard[];
    aiConversations?: AiConversation[];
    readingPlans?: ReadingPlan[];
  };
}
