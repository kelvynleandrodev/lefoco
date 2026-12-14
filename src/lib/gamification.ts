import { ACHIEVEMENTS_CATALOG, createDailyQuests, getTodayDateStr, getYesterdayDateStr } from "@/lib/default-data";
import type { AppDataState, Book, DailyQuest, UserState } from "@/types/book";

export interface LevelInfo {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
}

const LEVEL_TITLES = [
  "Curioso das Páginas",
  "Explorador de Capítulos",
  "Caçador de Histórias",
  "Guardião da Chama",
  "Mestre do Foco",
  "Arquiteto Literário",
  "Lenda da Estante",
];

export function getLevelInfo(xp: number): LevelInfo {
  // Progressive curve: Level 1 = 0..99, Level 2 = 100..249, etc.
  let level = 1;
  let threshold = 0;
  let step = 100;
  while (xp >= threshold + step && level < 50) {
    threshold += step;
    level += 1;
    step = 100 + (level - 1) * 45;
  }
  const currentLevelXp = xp - threshold;
  const progressPercent = Math.min(100, Math.round((currentLevelXp / step) * 100));
  const titleIndex = Math.min(LEVEL_TITLES.length - 1, Math.floor((level - 1) / 2));
  return {
    level,
    title: LEVEL_TITLES[titleIndex],
    currentLevelXp,
    nextLevelXp: step,
    progressPercent,
  };
}

export interface LeagueInfo {
  name: string;
  color: string;
  badgeBg: string;
  minWeeklyXp: number;
}

export const LEAGUES: LeagueInfo[] = [
  { name: "Liga Bronze", color: "#CD7F32", badgeBg: "rgba(205,127,50,0.16)", minWeeklyXp: 0 },
  { name: "Liga Prata", color: "#CBD5E1", badgeBg: "rgba(203,213,225,0.15)", minWeeklyXp: 150 },
  { name: "Liga Ouro", color: "#F59E0B", badgeBg: "rgba(245,158,11,0.16)", minWeeklyXp: 350 },
  { name: "Liga Safira", color: "#38BDF8", badgeBg: "rgba(56,189,248,0.16)", minWeeklyXp: 650 },
  { name: "Liga Diamante", color: "#A78BFA", badgeBg: "rgba(167,139,250,0.18)", minWeeklyXp: 1000 },
];

export function getUserLeague(weeklyXp: number): LeagueInfo {
  let current = LEAGUES[0];
  for (const league of LEAGUES) {
    if (weeklyXp >= league.minWeeklyXp) current = league;
  }
  return current;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  avatarEmoji: string;
  weeklyXp: number;
  streak: number;
  isUser?: boolean;
  bookHint: string;
}

export function buildWeeklyLeaderboard(user: UserState): LeaderboardEntry[] {
  const userRow: LeaderboardEntry = {
    id: "user-self",
    name: "Você",
    avatarEmoji:
      user.mascotAccessory === "crown"
        ? "👑"
        : user.mascotAccessory === "wizard"
        ? "🧙"
        : "⚡",
    weeklyXp: user.weeklyXp,
    streak: user.streak,
    isUser: true,
    bookHint: `Nível ${getLevelInfo(user.xp).level}`,
  };

  return [userRow];
}

export function normalizeDailyRollover(state: AppDataState): {
  nextState: AppDataState;
  recoveryToast?: string;
} {
  const today = getTodayDateStr();
  const yesterday = getYesterdayDateStr();
  const user = state.user;

  if (user.questsDate === today && user.lastActiveDate === today) {
    return { nextState: state };
  }

  let nextStreak = user.streak;
  let nextFreezes = user.streakFreezes;
  let recoveryToast: string | undefined;

  if (user.lastActiveDate && user.lastActiveDate !== today && user.lastActiveDate !== yesterday) {
    if (user.streakFreezes > 0 && user.streak > 0) {
      nextFreezes -= 1;
      recoveryToast = "Congelador usado: sua chama foi protegida ontem. Sem culpa!";
    } else if (user.streak > 0) {
      nextStreak = 0;
      recoveryToast = "Novo dia, recomeço leve: sua jornada continua hoje. Sem culpa.";
    }
  }

  const resetQuests =
    user.questsDate !== today ? createDailyQuests() : user.quests;

  return {
    nextState: {
      ...state,
      user: {
        ...user,
        streak: nextStreak,
        streakFreezes: nextFreezes,
        pagesReadToday: user.questsDate !== today ? 0 : user.pagesReadToday,
        questsDate: today,
        quests: resetQuests,
      },
    },
    recoveryToast,
  };
}

export function isDoubleXpActive(user: UserState): boolean {
  if (!user.doubleXpUntil) return false;
  return new Date(user.doubleXpUntil).getTime() > Date.now();
}

export function getEffectiveDailyGoal(user: UserState): number {
  return user.lowEnergyMode ? Math.max(5, Math.round(user.dailyPagesGoal * 0.25)) : user.dailyPagesGoal;
}

export function updateQuestProgress(
  quests: DailyQuest[],
  kind: DailyQuest["icon"],
  amount: number,
  absoluteValue?: number
): DailyQuest[] {
  return quests.map((q) => {
    if (q.icon !== kind) return q;
    const nextProgress =
      typeof absoluteValue === "number"
        ? Math.min(q.target, Math.max(q.progress, absoluteValue))
        : Math.min(q.target, q.progress + amount);
    return { ...q, progress: nextProgress };
  });
}

export function getBookProgressPercent(book: Book): number {
  if (!book.totalPages || book.totalPages <= 0) return 0;
  return Math.min(100, Math.round((book.currentPage / book.totalPages) * 100));
}

export function computeAchievements(state: AppDataState) {
  const completedBooks = state.books.filter((b) => b.status === "completed").length;
  const totalPages = state.books.reduce((sum, b) => sum + b.currentPage, 0);
  const activeDays = Object.values(state.user.pagesByDay).filter((v) => v > 0).length;

  return ACHIEVEMENTS_CATALOG.map((def) => {
    let metric = 0;
    if (def.id === "paparazzi") metric = state.user.totalScans;
    if (def.id === "streak") metric = state.user.bestStreak;
    if (def.id === "pages") metric = totalPages;
    if (def.id === "books") metric = completedBooks;
    if (def.id === "focus") metric = state.user.totalFocusSessions;
    if (def.id === "gentle") metric = activeDays;

    let tier = 0;
    for (const t of def.thresholds) {
      if (metric >= t) tier += 1;
    }

    const nextThreshold = def.thresholds[Math.min(2, tier)];
    return {
      ...def,
      tier,
      maxTier: 3,
      progress: metric,
      nextThreshold,
    };
  });
}

export function applyActivityToday(user: UserState, pagesDelta: number, xpEarned: number): UserState {
  const today = getTodayDateStr();
  const yesterday = getYesterdayDateStr();

  let nextStreak = user.streak;
  if (user.lastActiveDate !== today) {
    if (user.lastActiveDate === yesterday || user.streak === 0) {
      nextStreak = user.streak + 1;
    } else {
      nextStreak = Math.max(1, user.streak);
    }
  } else if (nextStreak === 0) {
    nextStreak = 1;
  }

  const pagesReadToday = user.pagesReadToday + Math.max(0, pagesDelta);

  return {
    ...user,
    xp: user.xp + xpEarned,
    weeklyXp: user.weeklyXp + xpEarned,
    streak: nextStreak,
    bestStreak: Math.max(user.bestStreak, nextStreak),
    lastActiveDate: today,
    pagesReadToday,
    pagesByDay: {
      ...user.pagesByDay,
      [today]: (user.pagesByDay[today] ?? 0) + Math.max(0, pagesDelta),
    },
    xpByDay: {
      ...user.xpByDay,
      [today]: (user.xpByDay[today] ?? 0) + xpEarned,
    },
  };
}
