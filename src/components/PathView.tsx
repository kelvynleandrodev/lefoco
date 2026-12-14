"use client";

import { useState } from "react";
import { BookOpen, Check, Crown, Flame, Gift, Lock, Sparkles, Star, X } from "lucide-react";
import { BookCover } from "@/components/BookCover";
import { TicoMascot } from "@/components/TicoMascot";
import { getTodayDateStr } from "@/lib/default-data";
import { getBookProgressPercent } from "@/lib/gamification";
import type { Book, UserState } from "@/types/book";

interface PathViewProps {
  books: Book[];
  user: UserState;
  onClaimMilestone: (payload: {
    bookId: string;
    milestoneId: number;
    rewardXp: number;
    rewardGems: number;
    reflection?: string;
  }) => void;
  onStartFocus: (book: Book, minutes: number) => void;
  onOpenScanner: () => void;
}

const MILESTONES = [
  {
    id: 1,
    title: "Primeiro Passo",
    subtitle: "Alcance 10% do livro",
    pctRequired: 10,
    rewardXp: 25,
    rewardGems: 5,
    prompt: "Qual foi sua primeira impressão sobre o livro?",
    offsetClass: "translate-x-0",
  },
  {
    id: 2,
    title: "Entrando no Ritmo",
    subtitle: "Alcance 25% do livro",
    pctRequired: 25,
    rewardXp: 35,
    rewardGems: 10,
    prompt: "Tem alguma ideia ou cena que já chamou atenção?",
    offsetClass: "-translate-x-10",
  },
  {
    id: 3,
    title: "Baú da Metade",
    subtitle: "Chegue em 50% da leitura",
    pctRequired: 50,
    rewardXp: 50,
    rewardGems: 15,
    isChest: true,
    prompt: "Metade concluída! O que mais valeu a pena até aqui?",
    offsetClass: "translate-x-0",
  },
  {
    id: 4,
    title: "Reta Final",
    subtitle: "Alcance 75% do livro",
    pctRequired: 75,
    rewardXp: 60,
    rewardGems: 15,
    prompt: "Como você acha que essa jornada vai terminar?",
    offsetClass: "translate-x-10",
  },
  {
    id: 5,
    title: "Coroa da Conclusão",
    subtitle: "Finalize 100% do livro",
    pctRequired: 100,
    rewardXp: 100,
    rewardGems: 25,
    isCrown: true,
    prompt: "Parabéns! Em 1 frase, o que esse livro deixou pra você?",
    offsetClass: "translate-x-0",
  },
];

export function PathView({
  books,
  user,
  onClaimMilestone,
  onStartFocus,
  onOpenScanner,
}: PathViewProps) {
  const selectableBooks = books.length > 0 ? books : [];
  const defaultBook =
    selectableBooks.find((b) => b.isPrimary) ??
    selectableBooks.find((b) => b.status === "reading") ??
    selectableBooks[0];

  const [selectedBookId, setSelectedBookId] = useState<string>(defaultBook?.id ?? "");
  const [activeCheckpoint, setActiveCheckpoint] = useState<(typeof MILESTONES)[number] | null>(
    null
  );
  const [reflection, setReflection] = useState("");

  const activeBook =
    selectableBooks.find((b) => b.id === selectedBookId) ?? defaultBook ?? null;

  // Build 7-day streak calendar strip
  const last7Days = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - idx));
    const dateKey = getTodayDateStr(d);
    const weekdayLabel = d
      .toLocaleDateString("pt-BR", { weekday: "narrow" })
      .toUpperCase();
    const pages = user.pagesByDay[dateKey] ?? 0;
    const isToday = idx === 6;
    return { dateKey, weekdayLabel, pages, isToday };
  });

  const pct = activeBook ? getBookProgressPercent(activeBook) : 0;
  const claimedIds = activeBook ? user.completedMilestones[activeBook.id] ?? [] : [];

  return (
    <div className="space-y-6 pb-8">
      {/* Streak Calendar Header (Agenda role) */}
      <section className="foco-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-extrabold text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-orange-400 fill-orange-400" />
              Constância da Semana
            </h2>
            <p className="text-xs text-slate-400">
              {user.streak} dia{user.streak === 1 ? "" : "s"} seguidos · {user.streakFreezes}{" "}
              congelador{user.streakFreezes === 1 ? "" : "es"}
            </p>
          </div>
          <span className="rounded-full bg-[#7c6bff]/15 border border-[#7c6bff]/30 px-3 py-1 text-xs font-bold text-[#c1b8ff]">
            {user.totalMinutesRead} min totais
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 pt-1">
          {last7Days.map((day) => {
            const active = day.pages > 0;
            return (
              <div
                key={day.dateKey}
                className={`flex flex-col items-center gap-1.5 rounded-2xl py-2 border ${
                  day.isToday
                    ? "border-[#7c6bff]/50 bg-[#7c6bff]/10"
                    : "border-white/5 bg-[#0e0f17]"
                }`}
              >
                <span className="text-[10px] font-bold text-slate-400">{day.weekdayLabel}</span>
                <div
                  className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-extrabold ${
                    active
                      ? "bg-orange-500 text-white shadow-[0_0_12px_rgba(249,115,22,0.45)]"
                      : "bg-white/5 text-slate-600"
                  }`}
                >
                  {active ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : "·"}
                </div>
                <span className="text-[10px] font-mono text-slate-400">
                  {day.pages > 0 ? `${day.pages}p` : "—"}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Book Selector */}
      {activeBook ? (
        <>
          <div className="space-y-2">
            <h1 className="font-display text-xl font-extrabold text-white">
              Trilha do Livro
            </h1>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {selectableBooks.map((book) => {
                const selected = book.id === activeBook.id;
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => setSelectedBookId(book.id)}
                    className={`shrink-0 rounded-2xl px-3.5 py-2 text-xs font-bold border transition flex items-center gap-2 ${
                      selected
                        ? "bg-[#7c6bff]/20 border-[#7c6bff] text-white"
                        : "bg-[#151722] border-white/10 text-slate-400 hover:text-white"
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span className="max-w-[140px] truncate">{book.title}</span>
                    <span className="font-mono text-[10px] opacity-80">
                      {getBookProgressPercent(book)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unit Banner (Duolingo style colored unit header!) */}
          <div className="rounded-3xl bg-gradient-to-r from-[#6f5cff] to-[#5240d4] border-b-4 border-[#3a2ba6] p-4 flex items-center justify-between gap-3 shadow-xl">
            <div className="flex items-center gap-3 min-w-0">
              <BookCover
                title={activeBook.title}
                author={activeBook.author}
                category={activeBook.category}
                coverUrl={activeBook.coverUrl}
                capturedPhotoUrl={activeBook.capturedPhotoUrl}
                size="sm"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-100/80">
                  UNIDADE ATUAL · {pct}% LIDO
                </p>
                <h2 className="text-base font-extrabold text-white truncate">
                  {activeBook.title}
                </h2>
                <p className="text-xs text-indigo-100/90">
                  Página {activeBook.currentPage} de {activeBook.totalPages}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onStartFocus(activeBook, 10)}
              className="shrink-0 rounded-2xl bg-black/25 hover:bg-black/35 px-3.5 py-2 text-xs font-extrabold text-white border border-white/15 transition"
            >
              Ler agora
            </button>
          </div>

          {/* Winding Duolingo Node Path */}
          <div className="relative py-6 flex flex-col items-center gap-10">
            {MILESTONES.map((node, index) => {
              const isClaimed = claimedIds.includes(node.id);
              const isUnlocked = pct >= node.pctRequired;
              const isNextTarget =
                !isUnlocked &&
                (index === 0 || pct >= MILESTONES[index - 1].pctRequired);

              return (
                <div
                  key={node.id}
                  className={`relative flex flex-col items-center ${node.offsetClass}`}
                >
                  {/* Floating Duolingo Tooltip above claimable or next node */}
                  {!isClaimed && isUnlocked && (
                    <div className="animate-bounce-subtle mb-2 rounded-xl bg-emerald-400 px-3 py-1 text-[11px] font-black uppercase tracking-wide text-slate-950 shadow-lg">
                      Resgatar +{node.rewardXp} XP!
                    </div>
                  )}
                  {!isClaimed && isNextTarget && (
                    <div className="mb-2 rounded-xl bg-[#1f2133] border border-[#7c6bff]/50 px-3 py-1 text-[11px] font-extrabold text-[#c7bfff]">
                      Próximo marco ({node.pctRequired}%)
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (isUnlocked && !isClaimed) {
                        setReflection("");
                        setActiveCheckpoint(node);
                      } else if (!isUnlocked) {
                        onStartFocus(activeBook, 10);
                      }
                    }}
                    className={`relative h-20 w-20 rounded-full flex items-center justify-center transition ${
                      isClaimed
                        ? "duo-node-done bg-emerald-500 text-white"
                        : isUnlocked
                        ? "duo-node-active bg-[#7c6bff] text-white"
                        : isNextTarget
                        ? "duo-node-active bg-[#2b2954] border-2 border-[#7c6bff] text-[#c7bfff]"
                        : "duo-node-locked bg-[#1b1d2a] border border-white/10 text-slate-500"
                    }`}
                    aria-label={`${node.title} - ${node.subtitle}`}
                  >
                    {isClaimed ? (
                      <Check className="w-8 h-8 stroke-[3]" />
                    ) : node.isCrown ? (
                      <Crown className="w-8 h-8" />
                    ) : node.isChest ? (
                      <Gift className="w-8 h-8" />
                    ) : isUnlocked ? (
                      <Star className="w-8 h-8 fill-white" />
                    ) : (
                      <Lock className="w-7 h-7" />
                    )}
                  </button>

                  <div className="mt-2.5 text-center">
                    <p
                      className={`text-xs font-extrabold ${
                        isClaimed
                          ? "text-emerald-300"
                          : isUnlocked
                          ? "text-white"
                          : "text-slate-400"
                      }`}
                    >
                      {node.title}
                    </p>
                    <p className="text-[11px] text-slate-500">{node.subtitle}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="foco-hero-card rounded-3xl p-6 text-center space-y-4">
          <TicoMascot mood="encouraging" size={64} className="mx-auto" />
          <p className="text-sm font-bold text-white">
            Adicione um livro com a IA para desbloquear sua trilha gamificada!
          </p>
          <button
            type="button"
            onClick={onOpenScanner}
            className="duo-btn-purple rounded-2xl px-5 py-3 text-sm font-extrabold text-white"
          >
            Escanear Livro Agora
          </button>
        </div>
      )}

      {/* Milestone Claim Modal */}
      {activeCheckpoint && activeBook && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#131521] border border-white/10 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-extrabold text-emerald-300">
                <Sparkles className="w-3.5 h-3.5" />
                Marco Desbloqueado!
              </span>
              <button
                type="button"
                onClick={() => setActiveCheckpoint(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <TicoMascot mood="celebrating" accessory={user.mascotAccessory} size={62} />
              <div>
                <h3 className="text-lg font-extrabold text-white">
                  {activeCheckpoint.title}
                </h3>
                <p className="text-xs text-slate-300">
                  Recompensa: +{activeCheckpoint.rewardXp} XP e +{activeCheckpoint.rewardGems} gemas
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-300">
                {activeCheckpoint.prompt} (opcional)
              </label>
              <textarea
                rows={2}
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                placeholder="Salve um pensamento rápido no seu livro..."
                className="w-full rounded-2xl bg-[#0d0e15] border border-white/12 p-3 text-xs text-white placeholder:text-slate-500 focus:border-[#7c6bff] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                onClaimMilestone({
                  bookId: activeBook.id,
                  milestoneId: activeCheckpoint.id,
                  rewardXp: activeCheckpoint.rewardXp,
                  rewardGems: activeCheckpoint.rewardGems,
                  reflection: reflection.trim() || undefined,
                });
                setActiveCheckpoint(null);
              }}
              className="duo-btn-emerald w-full rounded-2xl py-3.5 text-sm font-extrabold text-white"
            >
              Resgatar +{activeCheckpoint.rewardXp} XP & +{activeCheckpoint.rewardGems} 💎
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
