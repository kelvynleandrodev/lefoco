"use client";

import { useEffect, useState } from "react";
import { Check, Headphones, Pause, Play, Sparkles, Volume2, X } from "lucide-react";
import { BookCover } from "@/components/BookCover";
import { TicoMascot } from "@/components/TicoMascot";
import { ambientAudio, type AmbientPreset } from "@/lib/sound-fx";
import type { Book } from "@/types/book";

interface FocusSessionModalProps {
  open: boolean;
  book: Book | null;
  initialMinutes: number;
  lowEnergyMode: boolean;
  onClose: () => void;
  onCompleteSession: (payload: {
    bookId: string;
    pagesRead: number;
    minutes: number;
    noteText?: string;
  }) => void;
}

const AMBIENT_OPTIONS: Array<{ id: AmbientPreset; label: string }> = [
  { id: "off", label: "Silêncio" },
  { id: "rain", label: "Chuva" },
  { id: "lofi", label: "Lo-fi" },
  { id: "fireplace", label: "Lareira" },
];

export function FocusSessionModal({
  open,
  book,
  initialMinutes,
  lowEnergyMode,
  onClose,
  onCompleteSession,
}: FocusSessionModalProps) {
  const [targetMinutes, setTargetMinutes] = useState(initialMinutes);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [running, setRunning] = useState(true);
  const [finishing, setFinishing] = useState(false);
  const [pagesDelta, setPagesDelta] = useState(lowEnergyMode ? 5 : 10);
  const [noteText, setNoteText] = useState("");
  const [ambient, setAmbient] = useState<AmbientPreset>("off");

  useEffect(() => {
    if (!open || !running || finishing) return;
    const id = setInterval(() => {
      setSecondsElapsed((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [open, running, finishing]);

  useEffect(() => {
    return () => {
      ambientAudio.stop();
    };
  }, []);

  const handleAmbientChange = (preset: AmbientPreset) => {
    setAmbient(preset);
    if (preset === "off") ambientAudio.stop();
    else ambientAudio.start(preset);
  };

  if (!open || !book) return null;

  const totalSeconds = targetMinutes * 60;
  const remaining = Math.max(0, totalSeconds - secondsElapsed);
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const elapsedMins = Math.max(1, Math.round(secondsElapsed / 60));
  const progress = Math.min(100, Math.round((secondsElapsed / Math.max(1, totalSeconds)) * 100));

  const remainingPagesInBook = Math.max(0, book.totalPages - book.currentPage);
  const clampedPages = Math.min(remainingPagesInBook, Math.max(1, pagesDelta));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sessão de leitura em foco"
    >
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#11131d] border border-white/10 p-6 space-y-5 shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/25 px-3 py-1 text-xs font-bold text-emerald-300">
            <Sparkles className="w-3.5 h-3.5" />
            {initialMinutes <= 5 ? "Micro-passo · Só 5 min" : "Modo Foco de Leitura"}
          </span>
          <button
            type="button"
            onClick={() => {
              ambientAudio.stop();
              onClose();
            }}
            className="rounded-xl p-2 text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Fechar sessão"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Book + Mascot */}
        <div className="foco-hero-card rounded-2xl p-4 flex items-center gap-3.5">
          <BookCover
            title={book.title}
            author={book.author}
            category={book.category}
            coverUrl={book.coverUrl}
            capturedPhotoUrl={book.capturedPhotoUrl}
            size="sm"
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-white truncate">{book.title}</p>
            <p className="text-xs text-slate-400">
              Página {book.currentPage} de {book.totalPages}
            </p>
          </div>
          <TicoMascot mood={running ? "happy" : "gentle"} size={50} />
        </div>

        {!finishing ? (
          <>
            {/* Timer Circle */}
            <div className="py-2 flex flex-col items-center">
              <div className="relative flex h-44 w-44 items-center justify-center rounded-full bg-[#181a28] border border-white/10">
                <svg className="absolute inset-0 -rotate-90" viewBox="0 0 120 120">
                  <circle
                    cx="60"
                    cy="60"
                    r="54"
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="6"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="54"
                    fill="none"
                    stroke="#7C6BFF"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={339.29}
                    strokeDashoffset={339.29 - (339.29 * progress) / 100}
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="text-center">
                  <p className="font-mono text-4xl font-extrabold tracking-tight text-white">
                    {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {running ? "Lendo no seu ritmo..." : "Pausado, sem culpa"}
                  </p>
                </div>
              </div>

              {/* Quick Duration Pills */}
              <div className="mt-4 flex gap-2">
                {[5, 10, 15, 25].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTargetMinutes(m)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold border transition ${
                      targetMinutes === m
                        ? "bg-[#7c6bff]/20 border-[#7c6bff] text-white"
                        : "bg-[#191b29] border-white/10 text-slate-400 hover:text-white"
                    }`}
                  >
                    {m} min
                  </button>
                ))}
              </div>
            </div>

            {/* Ambient Sound Selector */}
            <div className="rounded-2xl bg-[#171926] border border-white/8 p-3 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                <Headphones className="w-4 h-4 text-[#7c6bff]" />
                Som
              </span>
              <div className="flex gap-1.5">
                {AMBIENT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleAmbientChange(opt.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      ambient === opt.id
                        ? "bg-[#7c6bff] text-white"
                        : "bg-[#222436] text-slate-400 hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Timer Controls */}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="duo-btn-indigo flex-1 flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold text-white"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {running ? "Pausar" : "Continuar"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setFinishing(true);
                }}
                className="duo-btn-purple flex-1 flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold text-white"
              >
                <Check className="w-4 h-4" />
                Concluir Sessão
              </button>
            </div>
          </>
        ) : (
          /* Finish & Log Pages */
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#171926] border border-white/10 p-4 space-y-3">
              <p className="text-sm font-bold text-white">Quantas páginas você leu agora?</p>
              <div className="flex items-center gap-2">
                {[2, 5, 10, 15, 20].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPagesDelta(p)}
                    className={`flex-1 rounded-xl py-2 text-xs font-extrabold border transition ${
                      pagesDelta === p
                        ? "bg-[#7c6bff] border-[#7c6bff] text-white"
                        : "bg-[#0e0f17] border-white/10 text-slate-300"
                    }`}
                  >
                    +{p}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 pt-1">
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, remainingPagesInBook)}
                  value={clampedPages}
                  onChange={(e) => setPagesDelta(Math.max(1, Number(e.target.value) || 1))}
                  className="w-24 rounded-xl bg-[#0e0f17] border border-white/15 px-3 py-2 font-mono text-base font-bold text-white focus:border-[#7c6bff] focus:outline-none"
                />
                <span className="text-xs text-slate-400">
                  Ir para página{" "}
                  <strong className="text-white">
                    {Math.min(book.totalPages, book.currentPage + clampedPages)}
                  </strong>{" "}
                  ({elapsedMins} min · +{20 + clampedPages * 3} XP)
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1.5">
                Anotação rápida ou frase marcante (opcional)
              </label>
              <textarea
                rows={2}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Ex: A parte sobre começar pequeno faz muito sentido..."
                className="w-full rounded-2xl bg-[#171926] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#7c6bff] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                ambientAudio.stop();
                onCompleteSession({
                  bookId: book.id,
                  pagesRead: clampedPages,
                  minutes: elapsedMins,
                  noteText: noteText.trim() || undefined,
                });
                onClose();
              }}
              className="duo-btn-emerald w-full flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold text-white"
            >
              <Volume2 className="w-4 h-4" />
              Registrar e Ganhar +{20 + clampedPages * 3} XP!
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
