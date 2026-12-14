"use client";

import { useEffect, useState } from "react";
import {
  BatteryLow,
  BookPlus,
  Camera,
  Check,
  Dices,
  Handshake,
  Music,
  Play,
  Sparkles,
  Trophy,
} from "lucide-react";
import { BookCover } from "@/components/BookCover";
import { TicoMascot } from "@/components/TicoMascot";
import { getTodayDateStr } from "@/lib/default-data";
import {
  getBookProgressPercent,
  getEffectiveDailyGoal,
  getLevelInfo,
  getUserLeague,
  isDoubleXpActive,
} from "@/lib/gamification";
import type { Book, DailyQuest, UserState } from "@/types/book";

interface TodayViewProps {
  books: Book[];
  user: UserState;
  ambientOn: boolean;
  onToggleLowEnergy: () => void;
  onToggleAmbient: () => void;
  onStartFocus: (book: Book, minutes: number) => void;
  onDecideForMe: () => void;
  onCommitToday: () => void;
  onClaimQuest: (questId: string) => void;
  onQuickAddPages: (bookId: string, delta: number) => void;
  onOpenScanner: (mode: "cover" | "page", targetBook?: Book) => void;
  onOpenBook: (book: Book) => void;
}

function CircularProgress({
  current,
  target,
  color = "#7C6BFF",
  label,
}: {
  current: number;
  target: number;
  color?: string;
  label: string;
}) {
  const ratio = target > 0 ? Math.min(1, current / target) : 0;
  const radius = 20;
  const circ = 2 * Math.PI * radius;
  const offset = circ - circ * ratio;
  return (
    <div className="relative h-12 w-12 shrink-0 flex items-center justify-center">
      <svg className="-rotate-90 h-12 w-12" viewBox="0 0 48 48">
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="4"
        />
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <span className="absolute text-[11px] font-bold text-white font-mono">{label}</span>
    </div>
  );
}

export function TodayView({
  books,
  user,
  ambientOn,
  onToggleLowEnergy,
  onToggleAmbient,
  onStartFocus,
  onDecideForMe,
  onCommitToday,
  onClaimQuest,
  onQuickAddPages,
  onOpenScanner,
  onOpenBook,
}: TodayViewProps) {
  const [dateLine, setDateLine] = useState("Hoje · Foco na leitura");

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const weekday = now.toLocaleDateString("pt-BR", { weekday: "long" });
      const dayMonth = now.toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
      const hm = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      const capWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);
      setDateLine(`${capWeekday}, ${dayMonth} · ${hm}`);
    };
    updateClock();
    const id = setInterval(updateClock, 30000);
    return () => clearInterval(id);
  }, []);

  const activeBooks = books.filter((b) => b.status === "reading");
  const primaryBook =
    activeBooks.find((b) => b.isPrimary) ??
    activeBooks[0] ??
    books.find((b) => b.status === "want_to_read") ??
    books[0];

  const todayStr = getTodayDateStr();
  const committedToday = user.dailyCommittedDate === todayStr;
  const effectiveGoal = getEffectiveDailyGoal(user);
  const pagesRemaining = Math.max(0, effectiveGoal - user.pagesReadToday);
  const levelInfo = getLevelInfo(user.xp);
  const league = getUserLeague(user.weeklyXp);
  const doubleXp = isDoubleXpActive(user);

  const questsCompletedCount = user.quests.filter((q) => q.progress >= q.target || q.claimed).length;

  const speechBubble = user.lowEnergyMode
    ? "Zero culpa! 5 minutinhos hoje já mantêm sua chama."
    : pagesRemaining === 0
    ? "Meta batida! Quer dar só mais uma espiadinha?"
    : "Bora? É só a primeira página.";

  return (
    <div className="space-y-5 pb-6">
      {/* Greeting & Low-energy pill (exact Foco layout) */}
      <div className="space-y-2.5">
        <p className="text-xs font-medium text-slate-400">{dateLine}</p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            O que eu leio agora?
          </h1>
          {doubleXp && (
            <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-3 py-1 text-[11px] font-extrabold text-amber-300">
              ⚡ 2x XP Ativo
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleLowEnergy}
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
            user.lowEnergyMode
              ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-300"
              : "bg-[#151722] border-white/10 text-slate-300 hover:border-white/25"
          }`}
        >
          <BatteryLow className="w-4 h-4" />
          {user.lowEnergyMode
            ? `Modo pouca energia ativo (meta: ${effectiveGoal} págs)`
            : "Pouca energia hoje?"}
        </button>
      </div>

      {/* HERO CARD: PRÓXIMA LEITURA (Foco Hero + Mascot + Duolingo 3D CTAs) */}
      {primaryBook ? (
        <section className="foco-hero-card relative rounded-3xl p-5 space-y-4 overflow-hidden">
          {/* Top label + Mascot with Speech Bubble */}
          <div className="flex items-start justify-between gap-3">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300/90">
              PRÓXIMA LEITURA
            </span>

            <div className="flex items-center gap-2 -mt-1">
              <div className="max-w-[190px] rounded-2xl rounded-br-sm bg-[#0b0d14]/90 border border-white/10 px-3 py-1.5 text-[11px] font-bold text-white shadow-lg">
                {speechBubble}
              </div>
              <TicoMascot
                mood={
                  user.lowEnergyMode
                    ? "gentle"
                    : pagesRemaining === 0
                    ? "celebrating"
                    : "encouraging"
                }
                accessory={user.mascotAccessory}
                size={58}
                className="shrink-0"
              />
            </div>
          </div>

          {/* Book Info */}
          <div
            onClick={() => onOpenBook(primaryBook)}
            className="flex items-center gap-3.5 cursor-pointer group"
          >
            <BookCover
              title={primaryBook.title}
              author={primaryBook.author}
              category={primaryBook.category}
              coverUrl={primaryBook.coverUrl}
              capturedPhotoUrl={primaryBook.capturedPhotoUrl}
              size="md"
            />
            <div className="flex-1 min-w-0 space-y-1">
              <h2 className="text-lg font-extrabold text-white leading-tight truncate group-hover:text-[#b5a9ff] transition">
                {primaryBook.title}
              </h2>
              <p className="text-xs font-medium text-slate-300 truncate">
                {primaryBook.author} · {primaryBook.category}
              </p>
              <div className="flex items-center gap-2 pt-1">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/40">
                  <div
                    className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                    style={{ width: `${getBookProgressPercent(primaryBook)}%` }}
                  />
                </div>
                <span className="text-[11px] font-mono font-bold text-emerald-300">
                  {primaryBook.currentPage}/{primaryBook.totalPages}p
                </span>
              </div>
            </div>
          </div>

          {/* Gentle micro-tip */}
          <p className="text-xs text-slate-300/90 leading-relaxed">
            {primaryBook.aiTip ||
              `Dica: abra o livro e leia só 5 a 10 páginas · faltam ${Math.max(
                0,
                primaryBook.totalPages - primaryBook.currentPage
              )} págs.`}
          </p>

          {/* Primary 3D Duolingo-style CTAs matching Foco layout */}
          <div className="grid grid-cols-12 gap-2.5">
            <button
              type="button"
              onClick={() => onStartFocus(primaryBook, user.lowEnergyMode ? 10 : 15)}
              className="duo-btn-purple col-span-8 flex items-center justify-center gap-2 rounded-2xl py-3.5 px-4 text-sm font-extrabold text-white"
            >
              <Play className="w-4 h-4 fill-white" />
              Começar leitura
            </button>
            <button
              type="button"
              onClick={() => onStartFocus(primaryBook, 5)}
              className="duo-btn-indigo col-span-4 flex items-center justify-center rounded-2xl py-3.5 px-2 text-sm font-bold text-slate-100"
            >
              Só 5 min
            </button>
          </div>

          {/* Quick Micro-Actions */}
          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold text-slate-300">
            <button
              type="button"
              onClick={onToggleAmbient}
              className={`inline-flex items-center gap-1.5 transition hover:text-white ${
                ambientOn ? "text-emerald-300" : ""
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              {ambientOn ? "Som: Ligado" : "Música"}
            </button>
            <button
              type="button"
              onClick={onDecideForMe}
              className="inline-flex items-center gap-1.5 transition hover:text-white"
            >
              <Dices className="w-3.5 h-3.5" />
              Decide por mim
            </button>
            <button
              type="button"
              onClick={() => onOpenScanner("page", primaryBook)}
              className="inline-flex items-center gap-1.5 text-[#b5a9ff] transition hover:text-white"
            >
              <Camera className="w-3.5 h-3.5" />
              Foto da página
            </button>
          </div>
        </section>
      ) : (
        <section className="foco-hero-card rounded-3xl p-6 text-center space-y-4">
          <TicoMascot mood="encouraging" accessory={user.mascotAccessory} size={68} className="mx-auto" />
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold text-white">Sua estante está pronta!</h2>
            <p className="text-xs text-slate-300">
              Tire uma foto de qualquer livro para a IA cadastrar em segundos.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenScanner("cover")}
            className="duo-btn-purple inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-extrabold text-white"
          >
            <BookPlus className="w-4 h-4" />
            Escanear Primeiro Livro
          </button>
        </section>
      )}

      {/* 2 SUMMARY STAT CARDS (matching Foco's two middle cards) */}
      <div className="grid grid-cols-2 gap-3">
        <div className="foco-card rounded-2xl p-3.5 flex items-center gap-3">
          <CircularProgress
            current={user.pagesReadToday}
            target={effectiveGoal}
            color={pagesRemaining === 0 ? "#10B981" : "#7C6BFF"}
            label={`${user.pagesReadToday}/${effectiveGoal}`}
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">Meta do dia</p>
            <p className="text-xs text-slate-400 truncate">
              {pagesRemaining === 0
                ? "Concluída hoje!"
                : `${pagesRemaining} págs restantes`}
            </p>
          </div>
        </div>

        <div className="foco-card rounded-2xl p-3.5 flex items-center gap-3">
          <div className="h-12 w-12 shrink-0 rounded-full bg-[#7c6bff]/15 border border-[#7c6bff]/30 flex items-center justify-center text-[#a99eff]">
            <Trophy className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">Nível {levelInfo.level}</p>
            <p className="text-xs text-slate-400 truncate">{league.name}</p>
          </div>
        </div>
      </div>

      {/* DAILY COMMITMENT + MISSÕES DO DIA */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-extrabold text-white">Missões do dia</h2>
          <span className="text-xs font-semibold text-slate-400">
            {questsCompletedCount} de {user.quests.length} feitas
          </span>
        </div>

        {/* Foco Commitment Card */}
        <button
          type="button"
          onClick={onCommitToday}
          className={`w-full text-left rounded-2xl p-4 flex items-center gap-3.5 transition ${
            committedToday
              ? "bg-emerald-500/12 border border-emerald-400/35"
              : "foco-commit-card hover:brightness-110"
          }`}
        >
          <div className="h-10 w-10 shrink-0 rounded-xl bg-black/25 flex items-center justify-center text-xl">
            {committedToday ? <Check className="w-5 h-5 text-emerald-400" /> : <Handshake className="w-5 h-5 text-amber-300" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold text-white">
              {committedToday
                ? "Combinado fechado por hoje!"
                : `Eu me comprometo com ${effectiveGoal} págs hoje`}
            </p>
            <p className="text-xs text-slate-300/85">
              {committedToday
                ? "Uma página de cada vez, sem culpa."
                : "Um toque para combinar com você mesmo (+15 XP)."}
            </p>
          </div>
        </button>

        {/* Duolingo Quests List */}
        <div className="space-y-2.5">
          {user.quests.map((q: DailyQuest) => {
            const target =
              q.id === "quest-pages" && user.lowEnergyMode ? Math.min(q.target, 5) : q.target;
            const done = q.progress >= target;
            const pct = Math.min(100, Math.round((q.progress / target) * 100));

            return (
              <div
                key={q.id}
                className="foco-card rounded-2xl p-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-white truncate">{q.title}</p>
                    <span className="text-[11px] font-mono font-bold text-slate-400">
                      {Math.min(q.progress, target)}/{target}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 truncate">{q.description}</p>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#0b0c12]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        done ? "bg-emerald-500" : "bg-[#7c6bff]"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {q.claimed ? (
                  <span className="shrink-0 rounded-xl bg-emerald-500/15 border border-emerald-400/25 px-3 py-1.5 text-[11px] font-extrabold text-emerald-300">
                    Resgatado
                  </span>
                ) : done ? (
                  <button
                    type="button"
                    onClick={() => onClaimQuest(q.id)}
                    className="duo-btn-amber shrink-0 rounded-xl px-3 py-2 text-xs font-extrabold text-black"
                  >
                    +{q.rewardXp} XP
                  </button>
                ) : (
                  <span className="shrink-0 rounded-xl bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-slate-400">
                    +{q.rewardXp} XP
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ACTIVE READING QUEUE (Foco list cards with right completion ring) */}
      {activeBooks.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold text-white">Lendo agora</h2>
            <button
              type="button"
              onClick={() => onOpenScanner("cover")}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#a99eff] hover:text-white transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Escanear novo
            </button>
          </div>

          <div className="space-y-2.5">
            {activeBooks.map((book) => {
              const pct = getBookProgressPercent(book);
              return (
                <div
                  key={book.id}
                  className="foco-card rounded-2xl p-3.5 flex items-center gap-3.5 hover:bg-[#191b28] transition"
                >
                  <button
                    type="button"
                    onClick={() => onOpenBook(book)}
                    className="flex flex-1 min-w-0 items-center gap-3 text-left"
                  >
                    <BookCover
                      title={book.title}
                      author={book.author}
                      category={book.category}
                      coverUrl={book.coverUrl}
                      capturedPhotoUrl={book.capturedPhotoUrl}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-white truncate">{book.title}</p>
                      <p className="text-xs text-slate-400 truncate">
                        {book.currentPage}/{book.totalPages} págs · {book.category}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onQuickAddPages(book.id, 5)}
                    className="duo-btn-indigo shrink-0 rounded-xl px-2.5 py-1.5 text-xs font-extrabold text-[#c4bcff]"
                    title="Registrar +5 páginas"
                  >
                    +5 pág
                  </button>

                  <CircularProgress
                    current={book.currentPage}
                    target={book.totalPages}
                    color="#10B981"
                    label={`${pct}%`}
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
