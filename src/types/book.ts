import type {
  AiConversation,
  IntellectualSkills,
  KnowledgeItem,
  KnowledgeLink,
  LearningGoal,
  PrivacyPreferences,
  ReadingPlan,
  ReviewCard,
} from "@/types/domain";

export type BookCategory =
  | "Ficção"
  | "Produtividade"
  | "Tecnologia"
  | "Psicologia"
  | "Biografia"
  | "Fantasia"
  | "Negócios"
  | "Ciências"
  | "Filosofia"
  | "Outro";

export type BookStatus = "reading" | "want_to_read" | "completed";

export type MascotAccessory = "default" | "headphones" | "wizard" | "crown";

export type MascotMood =
  | "encouraging"
  | "happy"
  | "celebrating"
  | "gentle"
  | "scanning"
  | "thinking";

export interface BookNote {
  id: string;
  text: string;
  page?: number;
  createdAt: string;
  kind: "note" | "quote" | "ai_reflection";
}

export interface Book {
  id: string;
  title: string;
  subtitle?: string;
  author: string;
  isbn?: string;
  publisher?: string;
  totalPages: number;
  currentPage: number;
  status: BookStatus;
  category: BookCategory;
  coverUrl?: string;
  capturedPhotoUrl?: string;
  mediaId?: string;
  synopsis?: string;
  aiTip?: string;
  aiIdentified?: boolean;
  aiEngine?: "gemini" | "openai" | "ocr-local" | "manual" | "catalog";
  aiConfidence?: number;
  rating?: number;
  isFavorite?: boolean;
  isPrimary?: boolean;
  notes: BookNote[];
  addedAt: string;
  lastReadAt?: string;
  completedAt?: string;
  xpEarned: number;
}

export interface DailyQuest {
  id: string;
  title: string;
  description: string;
  target: number;
  progress: number;
  rewardXp: number;
  rewardGems: number;
  claimed: boolean;
  icon: "pages" | "scan" | "focus" | "note";
}

export interface ReadingSession {
  id: string;
  bookId: string;
  bookTitle: string;
  pagesRead: number;
  minutes: number;
  xpEarned: number;
  date: string;
  timestamp: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  thresholds: [number, number, number];
  icon: "scan" | "flame" | "pages" | "books" | "focus" | "gentle";
  color: string;
}

export interface UserState {
  schemaVersion?: number;
  xp: number;
  weeklyXp: number;
  gems: number;
  streak: number;
  bestStreak: number;
  streakFreezes: number;
  lastActiveDate: string;
  dailyPagesGoal: number;
  pagesReadToday: number;
  dailyCommittedDate?: string;
  lowEnergyMode: boolean;
  soundEnabled: boolean;
  doubleXpUntil?: string;
  mascotAccessory: MascotAccessory;
  unlockedAccessories: MascotAccessory[];
  aiProvider: "auto" | "gemini" | "local";
  privacy: PrivacyPreferences;
  learningGoals: LearningGoal[];
  skills: IntellectualSkills;
  pagesByDay: Record<string, number>;
  xpByDay: Record<string, number>;
  questsDate: string;
  quests: DailyQuest[];
  totalScans: number;
  totalFocusSessions: number;
  totalMinutesRead: number;
  completedMilestones: Record<string, number[]>;
}

export interface AppDataState {
  books: Book[];
  sessions: ReadingSession[];
  user: UserState;
  knowledgeItems?: KnowledgeItem[];
  knowledgeLinks?: KnowledgeLink[];
  reviewCards?: ReviewCard[];
  aiConversations?: AiConversation[];
  readingPlans?: ReadingPlan[];
}

export interface IdentifiedBookCandidate {
  title: string;
  subtitle?: string;
  author: string;
  isbn?: string;
  publisher?: string;
  totalPages: number;
  category: BookCategory;
  coverUrl?: string;
  synopsis?: string;
  aiTip?: string;
  confidence: number;
  engine: "gemini" | "openai" | "ocr-local" | "catalog";
  detectedPageNumber?: number;
  rawExtractedText?: string;
  alternatives?: Array<{
    title: string;
    author: string;
    isbn?: string;
    totalPages: number;
    category: BookCategory;
    coverUrl?: string;
    publisher?: string;
    synopsis?: string;
  }>;
}
