"use client";

import { useState } from "react";
import {
  Camera,
  CheckCircle2,
  Heart,
  MessageSquarePlus,
  Pin,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { BookCover } from "@/components/BookCover";
import { getBookProgressPercent } from "@/lib/gamification";
import type { Book } from "@/types/book";

interface BookDetailModalProps {
  book: Book | null;
  onClose: () => void;
  onUpdatePage: (bookId: string, newPage: number) => void;
  onSetPrimary: (bookId: string) => void;
  onToggleFavorite: (bookId: string) => void;
  onSetRating: (bookId: string, rating: number) => void;
  onAddNote: (bookId: string, text: string, kind: "note" | "quote", page?: number) => void;
  onScanPage: (book: Book) => void;
  onStartFocus: (book: Book, minutes: number) => void;
  onDeleteBook: (bookId: string) => void;
}

export function BookDetailModal({
  book,
  onClose,
  onUpdatePage,
  onSetPrimary,
  onToggleFavorite,
  onSetRating,
  onAddNote,
  onScanPage,
  onStartFocus,
  onDeleteBook,
}: BookDetailModalProps) {
  const [noteInput, setNoteInput] = useState("");
  const [noteKind, setNoteKind] = useState<"note" | "quote">("quote");
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!book) return null;

  const percent = getBookProgressPercent(book);
  const isCompleted = book.status === "completed";

  const handleSaveNote = () => {
    if (!noteInput.trim()) return;
    onAddNote(book.id, noteInput.trim(), noteKind, book.currentPage);
    setNoteInput("");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Detalhes de ${book.title}`}
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#12131d] border border-white/10 shadow-2xl">
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-[#12131d]/95 backdrop-blur border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#7c6bff]/20 border border-[#7c6bff]/40 px-2.5 py-0.5 text-[11px] font-bold text-[#bdb4ff]">
              {book.category}
            </span>
            {book.aiIdentified && (
              <span className="rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                IA
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleFavorite(book.id)}
              className={`rounded-xl p-2 transition ${
                book.isFavorite
                  ? "text-rose-400 bg-rose-500/15"
                  : "text-slate-400 hover:bg-white/5 hover:text-white"
              }`}
              aria-label="Favoritar livro"
            >
              <Heart className={`w-5 h-5 ${book.isFavorite ? "fill-rose-400" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-slate-400 hover:bg-white/5 hover:text-white"
              aria-label="Fechar detalhes"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Book Hero */}
          <div className="flex gap-4">
            <BookCover
              title={book.title}
              author={book.author}
              category={book.category}
              coverUrl={book.coverUrl}
              capturedPhotoUrl={book.capturedPhotoUrl}
              size="lg"
            />
            <div className="flex-1 min-w-0 space-y-2">
              <h2 className="text-lg font-extrabold text-white leading-snug">{book.title}</h2>
              <p className="text-sm text-slate-300">{book.author}</p>
              {book.publisher && (
                <p className="text-xs text-slate-500">
                  {book.publisher}
                  {book.isbn ? ` · ISBN ${book.isbn}` : ""}
                </p>
              )}

              {/* Star Rating */}
              <div className="flex items-center gap-1 pt-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => onSetRating(book.id, star)}
                    className="p-0.5 transition hover:scale-110"
                    aria-label={`Avaliar com ${star} estrelas`}
                  >
                    <Star
                      className={`w-4 h-4 ${
                        (book.rating ?? 0) >= star
                          ? "text-amber-400 fill-amber-400"
                          : "text-slate-600"
                      }`}
                    />
                  </button>
                ))}
              </div>

              {!book.isPrimary && !isCompleted && (
                <button
                  type="button"
                  onClick={() => onSetPrimary(book.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#22243a] hover:bg-[#2c2f4b] border border-white/10 px-3 py-1.5 text-xs font-bold text-[#bdb4ff] transition"
                >
                  <Pin className="w-3.5 h-3.5" />
                  Definir como Próxima Leitura
                </button>
              )}
            </div>
          </div>

          {book.synopsis && (
            <p className="text-xs leading-relaxed text-slate-300 rounded-2xl bg-[#181a27] border border-white/8 p-3.5">
              {book.synopsis}
            </p>
          )}

          {/* Progress Control */}
          <div className="rounded-2xl bg-[#181a27] border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Progresso da Leitura
              </span>
              <span className="text-sm font-mono font-bold text-white">
                {book.currentPage} / {book.totalPages} págs ({percent}%)
              </span>
            </div>

            <div className="h-3 w-full overflow-hidden rounded-full bg-[#0c0d14]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isCompleted ? "bg-emerald-500" : "bg-[#7c6bff]"
                }`}
                style={{ width: `${percent}%` }}
              />
            </div>

            <input
              type="range"
              min={0}
              max={book.totalPages}
              value={book.currentPage}
              onChange={(e) => onUpdatePage(book.id, Number(e.target.value))}
              className="w-full accent-[#7c6bff] cursor-pointer"
              aria-label="Ajustar página atual"
            />

            <div className="flex flex-wrap gap-2">
              {[1, 5, 10, 20].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  disabled={book.currentPage >= book.totalPages}
                  onClick={() =>
                    onUpdatePage(book.id, Math.min(book.totalPages, book.currentPage + delta))
                  }
                  className="duo-btn-indigo flex-1 min-w-[60px] rounded-xl py-2 text-xs font-extrabold text-white disabled:opacity-40"
                >
                  +{delta} pág
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onScanPage(book);
                }}
                className="duo-btn-indigo inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-sky-300"
              >
                <Camera className="w-3.5 h-3.5" />
                Foto pág.
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartFocus(book, 15);
                }}
                className="duo-btn-purple rounded-2xl py-2.5 text-xs font-extrabold text-white"
              >
                ▶ Focar neste livro
              </button>
              {!isCompleted ? (
                <button
                  type="button"
                  onClick={() => onUpdatePage(book.id, book.totalPages)}
                  className="duo-btn-emerald inline-flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-extrabold text-white"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Concluir (+150 XP)
                </button>
              ) : (
                <div className="flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 py-2.5 text-xs font-extrabold text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  Livro Concluído!
                </div>
              )}
            </div>
          </div>

          {/* Quotes & Notes */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <MessageSquarePlus className="w-4 h-4 text-[#7c6bff]" />
                Citações & Anotações ({book.notes.length})
              </h3>
              <div className="flex gap-1 rounded-xl bg-[#181a27] p-1 border border-white/8">
                {(["quote", "note"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setNoteKind(k)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      noteKind === k ? "bg-[#7c6bff] text-white" : "text-slate-400"
                    }`}
                  >
                    {k === "quote" ? "Citação" : "Nota"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSaveNote();
                }}
                placeholder={
                  noteKind === "quote"
                    ? "Digite uma frase marcante (+10 XP)..."
                    : "Anote uma reflexão rápida (+10 XP)..."
                }
                className="flex-1 rounded-xl bg-[#181a27] border border-white/10 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-[#7c6bff] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveNote}
                className="duo-btn-purple rounded-xl px-3.5 py-2 text-xs font-extrabold text-white"
                aria-label="Adicionar nota"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {book.notes.length > 0 && (
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {book.notes.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl bg-[#181a27] border border-white/8 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-[#a89cff]">
                        {n.kind === "quote" ? "“Citação”" : "📝 Nota"}
                      </span>
                      {typeof n.page === "number" && (
                        <span className="text-[10px] font-mono text-slate-400">
                          pág. {n.page}
                        </span>
                      )}
                    </div>
                    <p className="text-slate-200 leading-relaxed">{n.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Delete book */}
          <div className="pt-2 border-t border-white/10 flex justify-end">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-rose-400 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remover da estante
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-rose-300">Confirmar remoção?</span>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteBook(book.id);
                    onClose();
                  }}
                  className="rounded-lg bg-rose-500 px-3 py-1 text-xs font-bold text-white"
                >
                  Sim, remover
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg bg-white/10 px-3 py-1 text-xs text-slate-300"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
