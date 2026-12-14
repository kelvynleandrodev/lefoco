"use client";

import { useState } from "react";
import { Camera, CheckCircle2, Heart, Plus, Search, Sparkles, X } from "lucide-react";
import { BookCover } from "@/components/BookCover";
import { getBookProgressPercent } from "@/lib/gamification";
import type { Book, BookCategory, BookStatus } from "@/types/book";

interface LibraryViewProps {
  books: Book[];
  onOpenBook: (book: Book) => void;
  onOpenScanner: () => void;
  onAddManualBook: (payload: {
    title: string;
    author: string;
    totalPages: number;
    category: BookCategory;
    status: BookStatus;
  }) => void;
}

const CATEGORIES: BookCategory[] = [
  "Produtividade",
  "Tecnologia",
  "Ficção",
  "Fantasia",
  "Psicologia",
  "Biografia",
  "Negócios",
  "Ciências",
  "Filosofia",
  "Outro",
];

export function LibraryView({
  books,
  onOpenBook,
  onOpenScanner,
  onAddManualBook,
}: LibraryViewProps) {
  const [filter, setFilter] = useState<"all" | "reading" | "want_to_read" | "completed" | "fav">(
    "all"
  );
  const [search, setSearch] = useState("");
  const [manualOpen, setManualOpen] = useState(false);

  const [mTitle, setMTitle] = useState("");
  const [mAuthor, setMAuthor] = useState("");
  const [mPages, setMPages] = useState(240);
  const [mCat, setMCat] = useState<BookCategory>("Produtividade");
  const [mStatus, setMStatus] = useState<BookStatus>("reading");

  const filtered = books.filter((b) => {
    if (filter === "reading" && b.status !== "reading") return false;
    if (filter === "want_to_read" && b.status !== "want_to_read") return false;
    if (filter === "completed" && b.status !== "completed") return false;
    if (filter === "fav" && !b.isFavorite) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        (b.isbn ?? "").includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5 pb-8">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Minha Estante</h1>
          <p className="text-xs text-slate-400">
            {books.length} livro{books.length === 1 ? "" : "s"} salvos ·{" "}
            {books.filter((b) => b.status === "completed").length} concluído(s)
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="duo-btn-indigo rounded-xl px-3 py-2 text-xs font-bold text-slate-200 flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Manual
          </button>
          <button
            type="button"
            onClick={onOpenScanner}
            className="duo-btn-purple rounded-xl px-3.5 py-2 text-xs font-extrabold text-white flex items-center gap-1.5"
          >
            <Camera className="w-3.5 h-3.5" />
            Foto IA
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por título, autor ou ISBN..."
          className="w-full rounded-2xl bg-[#14151f] border border-white/10 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#7c6bff] focus:outline-none"
        />
      </div>

      {/* Filters */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: "all", label: `Todos (${books.length})` },
            { id: "reading", label: "Lendo" },
            { id: "want_to_read", label: "Quero ler" },
            { id: "completed", label: "Concluídos" },
            { id: "fav", label: "Favoritos" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold border transition ${
              filter === tab.id
                ? "bg-[#7c6bff] border-[#7c6bff] text-white"
                : "bg-[#151722] border-white/10 text-slate-400 hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Shelf Grid */}
      {filtered.length === 0 ? (
        <div className="foco-card rounded-3xl p-8 text-center space-y-3">
          <p className="text-sm font-bold text-white">Nenhum livro encontrado aqui</p>
          <p className="text-xs text-slate-400">
            Tire uma foto de qualquer capa para a IA catalogar na hora.
          </p>
          <button
            type="button"
            onClick={onOpenScanner}
            className="duo-btn-purple inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-extrabold text-white"
          >
            <Camera className="w-4 h-4" />
            Escanear Livro
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filtered.map((book) => {
            const pct = getBookProgressPercent(book);
            const completed = book.status === "completed";
            return (
              <button
                key={book.id}
                type="button"
                onClick={() => onOpenBook(book)}
                className="foco-card hover:bg-[#1a1c29] rounded-2xl p-3.5 flex gap-3.5 text-left transition group"
              >
                <BookCover
                  title={book.title}
                  author={book.author}
                  category={book.category}
                  coverUrl={book.coverUrl}
                  capturedPhotoUrl={book.capturedPhotoUrl}
                  size="md"
                />

                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-1.5">
                      <h3 className="text-sm font-extrabold text-white leading-snug line-clamp-2 group-hover:text-[#b7acff] transition">
                        {book.title}
                      </h3>
                      {book.isFavorite && (
                        <Heart className="w-3.5 h-3.5 shrink-0 text-rose-400 fill-rose-400 mt-0.5" />
                      )}
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">{book.author}</p>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                        {book.category}
                      </span>
                      {book.aiIdentified && (
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-[#7c6bff]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#bdb3ff]">
                          <Sparkles className="w-2.5 h-2.5" />
                          IA
                        </span>
                      )}
                      {completed && (
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          Lido
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                      <span>
                        {book.currentPage}/{book.totalPages}p
                      </span>
                      <span className={completed ? "text-emerald-400 font-bold" : "text-white"}>
                        {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0a0b10]">
                      <div
                        className={`h-full rounded-full ${
                          completed ? "bg-emerald-500" : "bg-[#7c6bff]"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Manual Add Modal */}
      {manualOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#12131d] border border-white/10 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-white">Adicionar Livro Manualmente</h2>
              <button
                type="button"
                onClick={() => setManualOpen(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">Título</label>
                <input
                  type="text"
                  value={mTitle}
                  onChange={(e) => setMTitle(e.target.value)}
                  placeholder="Ex: O Homem Mais Rico da Babilônia"
                  className="w-full rounded-xl bg-[#0c0d14] border border-white/12 px-3 py-2.5 text-sm text-white focus:border-[#7c6bff] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">Autor</label>
                <input
                  type="text"
                  value={mAuthor}
                  onChange={(e) => setMAuthor(e.target.value)}
                  placeholder="Ex: George S. Clason"
                  className="w-full rounded-xl bg-[#0c0d14] border border-white/12 px-3 py-2.5 text-sm text-white focus:border-[#7c6bff] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">Páginas</label>
                  <input
                    type="number"
                    min={1}
                    value={mPages}
                    onChange={(e) => setMPages(Math.max(1, Number(e.target.value) || 100))}
                    className="w-full rounded-xl bg-[#0c0d14] border border-white/12 px-3 py-2.5 text-sm font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">Categoria</label>
                  <select
                    value={mCat}
                    onChange={(e) => setMCat(e.target.value as BookCategory)}
                    className="w-full rounded-xl bg-[#0c0d14] border border-white/12 px-2.5 py-2.5 text-xs font-semibold text-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                {(
                  [
                    { id: "reading", label: "Lendo agora" },
                    { id: "want_to_read", label: "Quero ler" },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setMStatus(s.id)}
                    className={`flex-1 rounded-xl py-2 text-xs font-bold border ${
                      mStatus === s.id
                        ? "bg-[#7c6bff]/20 border-[#7c6bff] text-white"
                        : "bg-[#0c0d14] border-white/10 text-slate-400"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={!mTitle.trim()}
              onClick={() => {
                onAddManualBook({
                  title: mTitle.trim(),
                  author: mAuthor.trim() || "Autor desconhecido",
                  totalPages: mPages,
                  category: mCat,
                  status: mStatus,
                });
                setMTitle("");
                setMAuthor("");
                setManualOpen(false);
              }}
              className="duo-btn-purple w-full rounded-2xl py-3 text-sm font-extrabold text-white disabled:opacity-50"
            >
              Salvar Livro (+25 XP)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
