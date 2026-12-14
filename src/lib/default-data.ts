import type { AchievementDef, AppDataState, DailyQuest, UserState } from "@/types/book";

export function getTodayDateStr(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getYesterdayDateStr(date = new Date()): string {
  const d = new Date(date);
  d.setDate(d.getDate() - 1);
  return getTodayDateStr(d);
}

export function createDailyQuests(): DailyQuest[] {
  return [
    {
      id: "quest-pages",
      title: "Ritmo constante",
      description: "Leia 15 páginas hoje (ou 5 no modo leve)",
      target: 15,
      progress: 0,
      rewardXp: 35,
      rewardGems: 10,
      claimed: false,
      icon: "pages",
    },
    {
      id: "quest-scan",
      title: "Olho da IA",
      description: "Escaneie a capa ou página de 1 livro",
      target: 1,
      progress: 0,
      rewardXp: 40,
      rewardGems: 15,
      claimed: false,
      icon: "scan",
    },
    {
      id: "quest-focus",
      title: "Só o primeiro passo",
      description: "Complete 1 sessão no timer de leitura",
      target: 1,
      progress: 0,
      rewardXp: 30,
      rewardGems: 10,
      claimed: false,
      icon: "focus",
    },
  ];
}

export const ACHIEVEMENTS_CATALOG: AchievementDef[] = [
  {
    id: "paparazzi",
    title: "Paparazzi Literário",
    description: "Livros identificados pela câmera + IA",
    thresholds: [1, 5, 15],
    icon: "scan",
    color: "#7C6BFF",
  },
  {
    id: "streak",
    title: "Chama Acesa",
    description: "Maior sequência de dias lendo sem quebrar",
    thresholds: [3, 7, 30],
    icon: "flame",
    color: "#F97316",
  },
  {
    id: "pages",
    title: "Devorador de Páginas",
    description: "Total de páginas registradas no app",
    thresholds: [50, 300, 1000],
    icon: "pages",
    color: "#10B981",
  },
  {
    id: "books",
    title: "Colecionador de Finais",
    description: "Livros concluídos até a última página",
    thresholds: [1, 3, 10],
    icon: "books",
    color: "#F59E0B",
  },
  {
    id: "focus",
    title: "Modo Foco Total",
    description: "Sessões cronometradas de leitura",
    thresholds: [2, 10, 25],
    icon: "focus",
    color: "#38BDF8",
  },
  {
    id: "gentle",
    title: "Gentileza Consigo",
    description: "Dias ativos cuidando do ritmo sem culpa",
    thresholds: [1, 5, 14],
    icon: "gentle",
    color: "#A78BFA",
  },
];

export function createInitialUserState(today = getTodayDateStr()): UserState {
  return {
    xp: 0,
    weeklyXp: 0,
    gems: 0,
    streak: 0,
    bestStreak: 0,
    streakFreezes: 0,
    lastActiveDate: "",
    dailyPagesGoal: 20,
    pagesReadToday: 0,
    lowEnergyMode: false,
    soundEnabled: true,
    mascotAccessory: "default",
    unlockedAccessories: ["default"],
    aiProvider: "auto",
    pagesByDay: {},
    xpByDay: {},
    questsDate: today,
    quests: createDailyQuests(),
    totalScans: 0,
    totalFocusSessions: 0,
    totalMinutesRead: 0,
    completedMilestones: {},
  };
}

export function createInitialAppState(): AppDataState {
  const today = getTodayDateStr();
  return {
    books: [],
    sessions: [],
    user: createInitialUserState(today),
  };
}
