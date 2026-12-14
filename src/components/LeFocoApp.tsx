"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Camera,
  Compass,
  Flame,
  Gem,
  MapPin,
  Settings,
  Sparkles,
  Star,
  Target,
  Trophy,
} from "lucide-react";
import { BookDetailModal } from "@/components/BookDetailModal";
import { FocusSessionModal } from "@/components/FocusSessionModal";
import { LibraryView } from "@/components/LibraryView";
import { PathView } from "@/components/PathView";
import { PodiumView } from "@/components/PodiumView";
import { ScannerModal } from "@/components/ScannerModal";
import { SettingsModal } from "@/components/SettingsModal";
import { TicoMascot } from "@/components/TicoMascot";
import { TodayView } from "@/components/TodayView";
import { createInitialAppState, getTodayDateStr } from "@/lib/default-data";
import {
  applyActivityToday,
  buildWeeklyLeaderboard,
  getLevelInfo,
  getUserLeague,
  isDoubleXpActive,
  normalizeDailyRollover,
  updateQuestProgress,
} from "@/lib/gamification";
import {
  ambientAudio,
  playBookFinishSound,
  playClickSound,
  playQuestSound,
  playScanSound,
  playXpSound,
} from "@/lib/sound-fx";
import type {
  AppDataState,
  Book,
  BookCategory,
  BookStatus,
  MascotAccessory,
  UserState,
} from "@/types/book";

type NavTab = "hoje" | "trilha" | "estante" | "podio";

const STORAGE_KEY = "lefoco_state_v2";
const LEGACY_STORAGE_KEY = "lefoco_state_v1";

function triggerConfetti(intense = false) {
  import("canvas-confetti")
    .then(({ default: confetti }) => {
      confetti({
        particleCount: intense ? 110 : 55,
        spread: intense ? 85 : 60,
        origin: { y: 0.72 },
        colors: ["#7C6BFF", "#10B981", "#F59E0B", "#38BDF8"],
      });
    })
    .catch(() => {});
}

export function LeFocoApp() {
  const [state, setState] = useState<AppDataState>(() => createInitialAppState());
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>("hoje");
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Modals
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerMode, setScannerMode] = useState<"cover" | "page">("cover");
  const [scannerTargetBook, setScannerTargetBook] = useState<Book | null>(null);

  const [focusModalOpen, setFocusModalOpen] = useState(false);
  const [focusBook, setFocusBook] = useState<Book | null>(null);
  const [focusMinutes, setFocusMinutes] = useState(15);

  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ambientOn, setAmbientOn] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4200);
  }, []);

  // Load initial state from localStorage or /api/library
  useEffect(() => {
    let active = true;
    const init = async () => {
      let loaded: AppDataState | null = null;
      try {
        localStorage.removeItem(LEGACY_STORAGE_KEY);
        const localRaw = localStorage.getItem(STORAGE_KEY);
        if (localRaw) {
          loaded = JSON.parse(localRaw) as AppDataState;
        }
      } catch {
        // ignore
      }

      if (!loaded) {
        try {
          const res = await fetch("/api/library");
          if (res.ok) {
            const data = (await res.json()) as { state?: AppDataState; persisted?: boolean };
            if (data.state && data.persisted) {
              loaded = data.state;
            }
          }
        } catch {
          // ignore
        }
      }

      if (!active) return;
      const base = loaded ?? createInitialAppState();
      const { nextState, recoveryToast } = normalizeDailyRollover(base);
      setState(nextState);
      setHydrated(true);
      if (recoveryToast) {
        showToast(recoveryToast);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [showToast]);

  // Persist state on change
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota error
    }
    const timer = setTimeout(() => {
      fetch("/api/library", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state }),
      }).catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
  }, [state, hydrated]);

  const xpMultiplier = (user: UserState) => (isDoubleXpActive(user) ? 2 : 1);

  const handleOpenScanner = (mode: "cover" | "page" = "cover", targetBook?: Book) => {
    playClickSound(state.user.soundEnabled);
    setScannerMode(mode);
    setScannerTargetBook(targetBook ?? null);
    setScannerOpen(true);
  };

  const handleSaveScannedBook = (payload: {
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
    synopsis?: string;
    aiTip?: string;
    aiEngine: "gemini" | "openai" | "ocr-local" | "manual" | "catalog";
    aiConfidence: number;
  }) => {
    const now = new Date().toISOString();
    const newId = `book-${Date.now()}`;
    const reward = 50 * xpMultiplier(state.user);

    const newBook: Book = {
      id: newId,
      title: payload.title,
      subtitle: payload.subtitle,
      author: payload.author,
      isbn: payload.isbn,
      publisher: payload.publisher,
      totalPages: payload.totalPages,
      currentPage: payload.currentPage,
      status: payload.status,
      category: payload.category,
      coverUrl: payload.coverUrl,
      capturedPhotoUrl: payload.capturedPhotoUrl,
      synopsis: payload.synopsis,
      aiTip: payload.aiTip,
      aiIdentified: payload.aiEngine !== "manual",
      aiEngine: payload.aiEngine,
      aiConfidence: payload.aiConfidence,
      isPrimary: payload.status === "reading",
      notes: [],
      addedAt: now,
      xpEarned: reward,
    };

    setState((prev) => {
      const demoted =
        payload.status === "reading"
          ? prev.books.map((b) => ({ ...b, isPrimary: false }))
          : prev.books;
      const updatedUser = applyActivityToday(prev.user, payload.currentPage, reward);
      updatedUser.gems += 10;
      updatedUser.totalScans += 1;
      updatedUser.quests = updateQuestProgress(updatedUser.quests, "scan", 1);
      if (payload.currentPage > 0) {
        updatedUser.quests = updateQuestProgress(
          updatedUser.quests,
          "pages",
          payload.currentPage
        );
      }

      return {
        ...prev,
        books: [newBook, ...demoted],
        user: updatedUser,
      };
    });

    playScanSound(state.user.soundEnabled);
    triggerConfetti(false);
    showToast(`+${reward} XP e +10 💎! "${payload.title}" salvo pela IA na estante.`);
  };

  const handleAddManualBook = (payload: {
    title: string;
    author: string;
    totalPages: number;
    category: BookCategory;
    status: BookStatus;
  }) => {
    const now = new Date().toISOString();
    const reward = 25 * xpMultiplier(state.user);
    const newBook: Book = {
      id: `book-${Date.now()}`,
      title: payload.title,
      author: payload.author,
      totalPages: payload.totalPages,
      currentPage: 0,
      status: payload.status,
      category: payload.category,
      isPrimary: payload.status === "reading" && !state.books.some((b) => b.isPrimary),
      notes: [],
      addedAt: now,
      xpEarned: reward,
      aiIdentified: false,
      aiEngine: "manual",
    };
    setState((prev) => ({
      ...prev,
      books: [newBook, ...prev.books],
      user: applyActivityToday(prev.user, 0, reward),
    }));
    playXpSound(state.user.soundEnabled);
    showToast(`+${reward} XP! "${payload.title}" adicionado à estante.`);
  };

  const handleUpdateBookPage = (bookId: string, newPage: number, fromScan = false) => {
    const target = state.books.find((b) => b.id === bookId);
    if (!target) return;

    const clamped = Math.min(target.totalPages, Math.max(0, newPage));
    const delta = Math.max(0, clamped - target.currentPage);
    const justCompleted = target.status !== "completed" && clamped >= target.totalPages;
    const baseXp = (delta * 3 + (fromScan ? 15 : 5) + (justCompleted ? 150 : 0)) * xpMultiplier(state.user);
    const now = new Date().toISOString();

    setState((prev) => {
      const updatedBooks = prev.books.map((b) => {
        if (b.id !== bookId) return b;
        return {
          ...b,
          currentPage: clamped,
          status: clamped >= b.totalPages ? ("completed" as const) : ("reading" as const),
          lastReadAt: now,
          completedAt: clamped >= b.totalPages ? now : b.completedAt,
          xpEarned: b.xpEarned + baseXp,
        };
      });

      const updatedUser = applyActivityToday(prev.user, delta, baseXp);
      if (justCompleted) updatedUser.gems += 25;
      if (fromScan) {
        updatedUser.totalScans += 1;
        updatedUser.quests = updateQuestProgress(updatedUser.quests, "scan", 1);
      }
      if (delta > 0) {
        updatedUser.quests = updateQuestProgress(updatedUser.quests, "pages", delta);
      }

      return {
        ...prev,
        books: updatedBooks,
        user: updatedUser,
      };
    });

    if (justCompleted) {
      playBookFinishSound(state.user.soundEnabled);
      triggerConfetti(true);
      showToast(`🏆 Livro concluído! +${baseXp} XP e +25 💎 de recompensa!`);
    } else {
      playXpSound(state.user.soundEnabled);
      if (delta > 0) {
        showToast(`+${baseXp} XP! +${delta} pág${delta === 1 ? "" : "s"} registradas.`);
      }
    }
  };

  const handleCompleteFocusSession = (payload: {
    bookId: string;
    pagesRead: number;
    minutes: number;
    noteText?: string;
  }) => {
    const target = state.books.find((b) => b.id === payload.bookId);
    if (!target) return;

    const nextPage = Math.min(target.totalPages, target.currentPage + payload.pagesRead);
    const actualDelta = Math.max(0, nextPage - target.currentPage);
    const justCompleted = target.status !== "completed" && nextPage >= target.totalPages;
    const reward = (20 + actualDelta * 3 + (justCompleted ? 150 : 0)) * xpMultiplier(state.user);
    const now = new Date().toISOString();
    const today = getTodayDateStr();

    setState((prev) => {
      const updatedBooks = prev.books.map((b) => {
        if (b.id !== payload.bookId) return b;
        const notes = payload.noteText
          ? [
              {
                id: `note-${Date.now()}`,
                text: payload.noteText,
                page: nextPage,
                createdAt: now,
                kind: "note" as const,
              },
              ...b.notes,
            ]
          : b.notes;

        return {
          ...b,
          currentPage: nextPage,
          status: nextPage >= b.totalPages ? ("completed" as const) : ("reading" as const),
          lastReadAt: now,
          completedAt: nextPage >= b.totalPages ? now : b.completedAt,
          xpEarned: b.xpEarned + reward,
          notes,
        };
      });

      const updatedUser = applyActivityToday(prev.user, actualDelta, reward);
      updatedUser.totalFocusSessions += 1;
      updatedUser.totalMinutesRead += payload.minutes;
      if (justCompleted) updatedUser.gems += 25;
      updatedUser.quests = updateQuestProgress(updatedUser.quests, "focus", 1);
      if (actualDelta > 0) {
        updatedUser.quests = updateQuestProgress(updatedUser.quests, "pages", actualDelta);
      }

      return {
        ...prev,
        books: updatedBooks,
        sessions: [
          {
            id: `sess-${Date.now()}`,
            bookId: payload.bookId,
            bookTitle: target.title,
            pagesRead: actualDelta,
            minutes: payload.minutes,
            xpEarned: reward,
            date: today,
            timestamp: now,
          },
          ...prev.sessions,
        ],
        user: updatedUser,
      };
    });

    if (justCompleted) {
      playBookFinishSound(state.user.soundEnabled);
      triggerConfetti(true);
      showToast(`🏆 Você zerou "${target.title}"! +${reward} XP!`);
    } else {
      playQuestSound(state.user.soundEnabled);
      triggerConfetti(false);
      showToast(`Sessão concluída! +${reward} XP · ${actualDelta} págs lidas.`);
    }
  };

  const handleToggleLowEnergy = () => {
    playClickSound(state.user.soundEnabled);
    const nextLow = !state.user.lowEnergyMode;
    setState((prev) => ({
      ...prev,
      user: { ...prev.user, lowEnergyMode: nextLow },
    }));
    showToast(
      nextLow
        ? "Modo pouca energia ativado: meta reduzida sem culpa!"
        : "Modo padrão restaurado. Você dita o ritmo!"
    );
  };

  const handleToggleAmbient = () => {
    if (ambientOn) {
      ambientAudio.stop();
      setAmbientOn(false);
      showToast("Som ambiente pausado.");
    } else {
      ambientAudio.start("rain");
      setAmbientOn(true);
      showToast("Chuva suave ativada para ajudar na leitura.");
    }
  };

  const handleDecideForMe = () => {
    playClickSound(state.user.soundEnabled);
    const candidates = state.books.filter((b) => b.status !== "completed");
    if (candidates.length === 0) {
      handleOpenScanner("cover");
      return;
    }
    const others = candidates.filter((b) => !b.isPrimary);
    const pick =
      others.length > 0
        ? others[Math.floor(Math.random() * others.length)]
        : candidates[0];

    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) => ({
        ...b,
        isPrimary: b.id === pick.id,
        status: b.id === pick.id && b.status === "want_to_read" ? "reading" : b.status,
      })),
    }));
    showToast(`Tico escolheu "${pick.title}" pra você agora!`);
  };

  const handleCommitToday = () => {
    const today = getTodayDateStr();
    if (state.user.dailyCommittedDate === today) return;
    const reward = 15 * xpMultiplier(state.user);
    setState((prev) => {
      const updatedUser = applyActivityToday(prev.user, 0, reward);
      updatedUser.dailyCommittedDate = today;
      return { ...prev, user: updatedUser };
    });
    playXpSound(state.user.soundEnabled);
    showToast(`Combinado fechado! +${reward} XP · Uma página de cada vez.`);
  };

  const handleClaimQuest = (questId: string) => {
    const quest = state.user.quests.find((q) => q.id === questId);
    if (!quest || quest.claimed) return;
    const rewardXp = quest.rewardXp * xpMultiplier(state.user);
    setState((prev) => {
      const updatedUser = applyActivityToday(prev.user, 0, rewardXp);
      updatedUser.gems += quest.rewardGems;
      updatedUser.quests = prev.user.quests.map((q) =>
        q.id === questId ? { ...q, claimed: true } : q
      );
      return { ...prev, user: updatedUser };
    });
    playQuestSound(state.user.soundEnabled);
    triggerConfetti(false);
    showToast(`Missão resgatada! +${rewardXp} XP e +${quest.rewardGems} 💎!`);
  };

  const handleClaimMilestone = (payload: {
    bookId: string;
    milestoneId: number;
    rewardXp: number;
    rewardGems: number;
    reflection?: string;
  }) => {
    const now = new Date().toISOString();
    const rewardXp = payload.rewardXp * xpMultiplier(state.user);
    setState((prev) => {
      const existing = prev.user.completedMilestones[payload.bookId] ?? [];
      if (existing.includes(payload.milestoneId)) return prev;

      const updatedBooks = payload.reflection
        ? prev.books.map((b) =>
            b.id === payload.bookId
              ? {
                  ...b,
                  notes: [
                    {
                      id: `note-${Date.now()}`,
                      text: payload.reflection!,
                      page: b.currentPage,
                      createdAt: now,
                      kind: "ai_reflection" as const,
                    },
                    ...b.notes,
                  ],
                }
              : b
          )
        : prev.books;

      const updatedUser = applyActivityToday(prev.user, 0, rewardXp);
      updatedUser.gems += payload.rewardGems;
      updatedUser.completedMilestones = {
        ...prev.user.completedMilestones,
        [payload.bookId]: [...existing, payload.milestoneId],
      };

      return { ...prev, books: updatedBooks, user: updatedUser };
    });

    playQuestSound(state.user.soundEnabled);
    triggerConfetti(false);
    showToast(`Marco da trilha concluído! +${rewardXp} XP e +${payload.rewardGems} 💎!`);
  };

  const handleBuyFreeze = () => {
    if (state.user.gems < 25) return;
    setState((prev) => ({
      ...prev,
      user: {
        ...prev.user,
        gems: prev.user.gems - 25,
        streakFreezes: prev.user.streakFreezes + 1,
      },
    }));
    playXpSound(state.user.soundEnabled);
    showToast("Congelador de Ofensiva adicionado ao inventário!");
  };

  const handleBuyDoubleXp = () => {
    if (state.user.gems < 20) return;
    const until = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    setState((prev) => ({
      ...prev,
      user: {
        ...prev.user,
        gems: prev.user.gems - 20,
        doubleXpUntil: until,
      },
    }));
    playQuestSound(state.user.soundEnabled);
    showToast("Poção 2x XP ativada pelos próximos 15 minutos!");
  };

  const handleBuyOrEquipAccessory = (accessory: MascotAccessory, cost: number) => {
    const unlocked = state.user.unlockedAccessories.includes(accessory);
    if (!unlocked && state.user.gems < cost) return;
    setState((prev) => ({
      ...prev,
      user: {
        ...prev.user,
        gems: unlocked ? prev.user.gems : prev.user.gems - cost,
        unlockedAccessories: unlocked
          ? prev.user.unlockedAccessories
          : [...prev.user.unlockedAccessories, accessory],
        mascotAccessory: accessory,
      },
    }));
    playXpSound(state.user.soundEnabled);
    showToast(unlocked ? "Visual do Tico atualizado!" : "Novo visual desbloqueado e equipado!");
  };

  const selectedBook = state.books.find((b) => b.id === selectedBookId) ?? null;
  const levelInfo = getLevelInfo(state.user.xp);
  const league = getUserLeague(state.user.weeklyXp);
  const top3 = buildWeeklyLeaderboard(state.user).slice(0, 3);

  const navItems: Array<{ id: NavTab; label: string; icon: typeof Target }> = [
    { id: "hoje", label: "Hoje", icon: Target },
    { id: "trilha", label: "Trilha", icon: MapPin },
    { id: "estante", label: "Estante", icon: BookOpen },
    { id: "podio", label: "Pódio", icon: Trophy },
  ];

  return (
    <div className="min-h-screen bg-[#0a0b10] text-[#f3f4f8] flex flex-col">
      {/* Top App Bar (Foco Header!) */}
      <header className="sticky top-0 z-30 border-b border-white/6 bg-[#0a0b10]/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setActiveTab("hoje")}
            className="flex items-center gap-2.5"
          >
            <div className="h-8 w-8 rounded-xl bg-[#7c6bff] flex items-center justify-center shadow-[0_0_16px_rgba(124,107,255,0.45)]">
              <Compass className="w-4 h-4 text-white stroke-[2.5]" />
            </div>
            <span className="font-display text-lg font-black tracking-tight text-white">
              LêFoco
            </span>
          </button>

          {/* Gamified Pills (Flame, Gems, Gold Star XP, Gear) */}
          <div className="flex items-center gap-2">
            <div
              className="inline-flex items-center gap-1 rounded-full bg-[#171824] border border-white/10 px-2.5 py-1 text-xs font-extrabold text-orange-300"
              title="Ofensiva de dias seguidos"
            >
              <Flame className="w-3.5 h-3.5 text-orange-400 fill-orange-400" />
              <span>{state.user.streak}</span>
            </div>

            <div
              className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#171824] border border-sky-400/20 px-2.5 py-1 text-xs font-extrabold text-sky-300"
              title="Gemas para a Loja"
            >
              <Gem className="w-3.5 h-3.5 text-sky-400" />
              <span>{state.user.gems}</span>
            </div>

            <div
              className="inline-flex items-center gap-1 rounded-full bg-[#2e2410] border border-amber-500/45 px-2.5 py-1 text-xs font-extrabold text-amber-300"
              title="Pontos de Experiência (XP)"
            >
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span>{state.user.xp}</span>
            </div>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="rounded-xl p-2 text-slate-400 hover:bg-white/5 hover:text-white transition"
              aria-label="Configurações"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Layout */}
      <div className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-24 lg:pb-10 grid grid-cols-1 lg:grid-cols-12 gap-7">
        {/* Desktop Left Navigation Rail */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col gap-2 sticky top-20 self-start">
          <div className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playClickSound(state.user.soundEnabled);
                    setActiveTab(item.id);
                  }}
                  className={`w-full flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-extrabold transition border ${
                    active
                      ? "bg-[#201e3c] border-[#7c6bff]/50 text-[#c8c0ff]"
                      : "bg-transparent border-transparent text-slate-400 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleOpenScanner("cover")}
            className="duo-btn-purple mt-3 w-full flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-extrabold text-white shadow-lg"
          >
            <Camera className="w-5 h-5" />
            Escanear Livro (IA)
          </button>
        </aside>

        {/* Center App Content */}
        <main className="lg:col-span-6 w-full max-w-lg mx-auto lg:max-w-none">
          {activeTab === "hoje" && (
            <TodayView
              books={state.books}
              user={state.user}
              ambientOn={ambientOn}
              onToggleLowEnergy={handleToggleLowEnergy}
              onToggleAmbient={handleToggleAmbient}
              onStartFocus={(book, minutes) => {
                setFocusBook(book);
                setFocusMinutes(minutes);
                setFocusModalOpen(true);
              }}
              onDecideForMe={handleDecideForMe}
              onCommitToday={handleCommitToday}
              onClaimQuest={handleClaimQuest}
              onQuickAddPages={(bookId, delta) => {
                const b = state.books.find((item) => item.id === bookId);
                if (b) handleUpdateBookPage(bookId, b.currentPage + delta);
              }}
              onOpenScanner={(mode, target) => handleOpenScanner(mode, target)}
              onOpenBook={(book) => setSelectedBookId(book.id)}
            />
          )}

          {activeTab === "trilha" && (
            <PathView
              books={state.books}
              user={state.user}
              onClaimMilestone={handleClaimMilestone}
              onStartFocus={(book, minutes) => {
                setFocusBook(book);
                setFocusMinutes(minutes);
                setFocusModalOpen(true);
              }}
              onOpenScanner={() => handleOpenScanner("cover")}
            />
          )}

          {activeTab === "estante" && (
            <LibraryView
              books={state.books}
              onOpenBook={(book) => setSelectedBookId(book.id)}
              onOpenScanner={() => handleOpenScanner("cover")}
              onAddManualBook={handleAddManualBook}
            />
          )}

          {activeTab === "podio" && (
            <PodiumView
              state={state}
              onBuyFreeze={handleBuyFreeze}
              onBuyDoubleXp={handleBuyDoubleXp}
              onBuyOrEquipAccessory={handleBuyOrEquipAccessory}
            />
          )}
        </main>

        {/* Desktop Right Companion Sidebar */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col gap-4 sticky top-20 self-start">
          <div className="foco-card rounded-3xl p-4 space-y-3">
            <div className="flex items-center gap-3">
              <TicoMascot
                mood="happy"
                accessory={state.user.mascotAccessory}
                size={52}
              />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Nível {levelInfo.level}
                </p>
                <p className="text-sm font-extrabold text-white">{levelInfo.title}</p>
              </div>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#0a0b10]">
              <div
                className="h-full rounded-full bg-[#7c6bff]"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400">
              {levelInfo.currentLevelXp}/{levelInfo.nextLevelXp} XP · {state.user.gems} gemas 💎
            </p>
          </div>

          <div className="foco-card rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                {league.name}
              </span>
              <button
                type="button"
                onClick={() => setActiveTab("podio")}
                className="text-xs font-bold text-[#a99eff] hover:underline"
              >
                Ver Pódio
              </button>
            </div>
            <div className="space-y-2">
              {top3.map((entry, idx) => (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between rounded-xl px-2.5 py-2 text-xs ${
                    entry.isUser ? "bg-[#7c6bff]/20 text-white font-bold" : "bg-[#0e0f17] text-slate-300"
                  }`}
                >
                  <span className="truncate">
                    {idx + 1}. {entry.avatarEmoji} {entry.name}
                  </span>
                  <span className="font-mono text-amber-300">{entry.weeklyXp}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="foco-hero-card rounded-3xl p-4 space-y-2">
            <p className="text-xs font-extrabold text-emerald-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              IA de Livros Pronta
            </p>
            <p className="text-xs text-slate-300 leading-relaxed">
              Fotografe a capa ou código ISBN de um livro e salve direto na sua estante.
            </p>
          </div>
        </aside>
      </div>

      {/* Zero-Guilt Toast Pill (exact Foco toast style!) */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-md rounded-2xl bg-[#f3f4f8] text-[#111827] px-4 py-3 text-xs sm:text-sm font-bold shadow-2xl border border-white/60 text-center"
        >
          {toast}
        </div>
      )}

      {/* Mobile Bottom 5-Slot Navigation Bar (exact Foco bar + elevated + Camera FAB!) */}
      <nav
        aria-label="Navegação principal"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-white/8 bg-[#10111a]/95 backdrop-blur-lg px-2 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto max-w-md h-16 grid grid-cols-5 items-center">
          {navItems.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playClickSound(state.user.soundEnabled);
                  setActiveTab(item.id);
                }}
                className="flex flex-col items-center justify-center gap-1"
              >
                <div
                  className={`flex flex-col items-center justify-center rounded-2xl px-3.5 py-1 transition ${
                    active ? "bg-[#221f42] text-[#a99eff]" : "text-slate-400"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-[10px] font-bold mt-0.5">{item.label}</span>
                </div>
              </button>
            );
          })}

          {/* Elevated Center + / Camera FAB */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => handleOpenScanner("cover")}
              className="-mt-6 h-14 w-14 rounded-2xl bg-[#7c6bff] border-b-4 border-[#5342cc] text-white flex items-center justify-center shadow-[0_8px_24px_rgba(124,107,255,0.55)] active:translate-y-0.5 transition"
              aria-label="Tirar foto do livro com IA"
              title="Escanear livro com foto"
            >
              <Camera className="w-6 h-6" />
            </button>
          </div>

          {navItems.slice(2).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playClickSound(state.user.soundEnabled);
                  setActiveTab(item.id);
                }}
                className="flex flex-col items-center justify-center gap-1"
              >
                <div
                  className={`flex flex-col items-center justify-center rounded-2xl px-3.5 py-1 transition ${
                    active ? "bg-[#221f42] text-[#a99eff]" : "text-slate-400"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-[10px] font-bold mt-0.5">{item.label}</span>
                </div>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      {scannerOpen && (
        <ScannerModal
          key={`${scannerMode}-${scannerTargetBook?.id ?? "new"}`}
          open={scannerOpen}
          mode={scannerMode}
          targetBook={scannerTargetBook}
          existingBooks={state.books}
          aiProvider={state.user.aiProvider}
          userApiKey={state.user.userApiKey}
          onClose={() => setScannerOpen(false)}
          onSaveBook={handleSaveScannedBook}
          onUpdatePageFromScan={(bookId, newPage) => handleUpdateBookPage(bookId, newPage, true)}
          onOpenBook={(book) => setSelectedBookId(book.id)}
        />
      )}

      {focusModalOpen && (
        <FocusSessionModal
          key={`${focusBook?.id ?? "none"}-${focusMinutes}`}
          open={focusModalOpen}
          book={focusBook}
          initialMinutes={focusMinutes}
          lowEnergyMode={state.user.lowEnergyMode}
          onClose={() => setFocusModalOpen(false)}
          onCompleteSession={handleCompleteFocusSession}
        />
      )}

      <BookDetailModal
        book={selectedBook}
        onClose={() => setSelectedBookId(null)}
        onUpdatePage={(bookId, page) => handleUpdateBookPage(bookId, page)}
        onSetPrimary={(bookId) => {
          setState((prev) => ({
            ...prev,
            books: prev.books.map((b) => ({
              ...b,
              isPrimary: b.id === bookId,
              status: b.id === bookId && b.status === "completed" ? "reading" : b.status,
            })),
          }));
          showToast("Definido como sua Próxima Leitura!");
        }}
        onToggleFavorite={(bookId) => {
          setState((prev) => ({
            ...prev,
            books: prev.books.map((b) =>
              b.id === bookId ? { ...b, isFavorite: !b.isFavorite } : b
            ),
          }));
        }}
        onSetRating={(bookId, rating) => {
          setState((prev) => ({
            ...prev,
            books: prev.books.map((b) => (b.id === bookId ? { ...b, rating } : b)),
          }));
          playClickSound(state.user.soundEnabled);
        }}
        onAddNote={(bookId, text, kind, page) => {
          const reward = 10 * xpMultiplier(state.user);
          const now = new Date().toISOString();
          setState((prev) => ({
            ...prev,
            books: prev.books.map((b) =>
              b.id === bookId
                ? {
                    ...b,
                    notes: [
                      { id: `note-${Date.now()}`, text, kind, page, createdAt: now },
                      ...b.notes,
                    ],
                  }
                : b
            ),
            user: applyActivityToday(prev.user, 0, reward),
          }));
          playXpSound(state.user.soundEnabled);
          showToast(`+${reward} XP! Anotação salva no livro.`);
        }}
        onScanPage={(book) => handleOpenScanner("page", book)}
        onStartFocus={(book, minutes) => {
          setFocusBook(book);
          setFocusMinutes(minutes);
          setFocusModalOpen(true);
        }}
        onDeleteBook={(bookId) => {
          setState((prev) => ({
            ...prev,
            books: prev.books.filter((b) => b.id !== bookId),
          }));
          showToast("Livro removido da estante.");
        }}
      />

      <SettingsModal
        open={settingsOpen}
        user={state.user}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={(patch) => {
          setState((prev) => ({
            ...prev,
            user: { ...prev.user, ...patch },
          }));
          showToast("Preferências salvas!");
        }}
        onResetDemo={() => {
          const fresh = createInitialAppState();
          setState(fresh);
          localStorage.removeItem(STORAGE_KEY);
          localStorage.removeItem(LEGACY_STORAGE_KEY);
          showToast("Todos os dados foram zerados!");
        }}
      />
    </div>
  );
}
