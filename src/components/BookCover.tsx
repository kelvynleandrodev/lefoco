"use client";

import { useState } from "react";
import Image from "next/image";
import { BookOpen } from "lucide-react";
import type { BookCategory } from "@/types/book";

const CATEGORY_GRADIENTS: Record<BookCategory, string> = {
  Produtividade: "from-indigo-600 via-violet-700 to-slate-900",
  Tecnologia: "from-sky-600 via-blue-800 to-slate-950",
  Ficção: "from-emerald-600 via-teal-800 to-slate-950",
  Fantasia: "from-amber-600 via-orange-800 to-slate-950",
  Psicologia: "from-purple-600 via-fuchsia-800 to-slate-950",
  Biografia: "from-rose-600 via-red-800 to-slate-950",
  Negócios: "from-teal-600 via-emerald-800 to-slate-950",
  Ciências: "from-cyan-600 via-indigo-800 to-slate-950",
  Filosofia: "from-violet-600 via-slate-800 to-zinc-950",
  Outro: "from-slate-600 via-slate-800 to-zinc-950",
};

interface BookCoverProps {
  title: string;
  author?: string;
  category: BookCategory;
  coverUrl?: string;
  capturedPhotoUrl?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function BookCover({
  title,
  author,
  category,
  coverUrl,
  capturedPhotoUrl,
  className = "",
  size = "md",
}: BookCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = capturedPhotoUrl || coverUrl;
  const grad = CATEGORY_GRADIENTS[category] ?? CATEGORY_GRADIENTS.Outro;

  const sizeClass =
    size === "sm"
      ? "w-11 h-16 rounded-lg"
      : size === "lg"
      ? "w-28 h-40 rounded-2xl"
      : "w-16 h-24 rounded-xl";

  if (src && !imgFailed) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden border border-white/10 shadow-lg bg-[#181924] ${sizeClass} ${className}`}
      >
        <Image
          src={src}
          alt={`Capa do livro ${title}`}
          fill
          unoptimized
          className="object-cover"
          onError={() => setImgFailed(true)}
        />
        {/* Subtle left spine highlight */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-r from-black/35 to-transparent" />
      </div>
    );
  }

  return (
    <div
      className={`relative shrink-0 overflow-hidden border border-white/10 bg-gradient-to-br ${grad} p-1.5 flex flex-col justify-between shadow-lg ${sizeClass} ${className}`}
    >
      <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-black/30" />
      <BookOpen className="w-3.5 h-3.5 text-white/60 ml-1" />
      <div className="px-1 pb-0.5">
        <p className="text-[9px] font-extrabold leading-tight text-white line-clamp-3">
          {title}
        </p>
        {author && size !== "sm" && (
          <p className="mt-0.5 text-[7px] text-white/75 line-clamp-1">{author}</p>
        )}
      </div>
    </div>
  );
}
