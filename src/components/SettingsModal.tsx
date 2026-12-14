"use client";

import { useState } from "react";
import { KeyRound, RotateCcw, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import type { UserState } from "@/types/book";

interface SettingsModalProps {
  open: boolean;
  user: UserState;
  onClose: () => void;
  onSaveSettings: (patch: Partial<UserState>) => void;
  onResetDemo: () => void;
}

export function SettingsModal({
  open,
  user,
  onClose,
  onSaveSettings,
  onResetDemo,
}: SettingsModalProps) {
  const [goal, setGoal] = useState(user.dailyPagesGoal);
  const [provider, setProvider] = useState(user.aiProvider);
  const [apiKey, setApiKey] = useState(user.userApiKey ?? "");
  const [sound, setSound] = useState(user.soundEnabled);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Configurações e IA"
    >
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#12131d] border border-white/10 p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-white">Configurações & I.A.</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Fechar configurações"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Daily Goal */}
        <div className="rounded-2xl bg-[#181a27] border border-white/8 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-white">Meta diária de leitura</span>
            <span className="font-mono text-sm font-bold text-[#a89cff]">
              {goal} páginas/dia
            </span>
          </div>
          <input
            type="range"
            min={5}
            max={60}
            step={5}
            value={goal}
            onChange={(e) => setGoal(Number(e.target.value))}
            className="w-full accent-[#7c6bff]"
          />
          <p className="text-[11px] text-slate-400">
            No modo &ldquo;Pouca energia hoje?&rdquo;, essa meta cai automaticamente para{" "}
            {Math.max(5, Math.round(goal * 0.25))} páginas.
          </p>
        </div>

        {/* AI Vision Settings */}
        <div className="rounded-2xl bg-[#181a27] border border-white/8 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#7c6bff]" />
            <span className="text-sm font-bold text-white">Motor de Reconhecimento por Foto</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: "auto", label: "Automático (IA + OCR)" },
                { id: "gemini", label: "Google Gemini" },
                { id: "openai", label: "OpenAI Vision" },
                { id: "local", label: "OCR Local (Sem chave)" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setProvider(opt.id)}
                className={`rounded-xl px-3 py-2 text-xs font-bold border text-left transition ${
                  provider === opt.id
                    ? "bg-[#7c6bff]/20 border-[#7c6bff] text-white"
                    : "bg-[#10111a] border-white/10 text-slate-400"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5 pt-1">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              Chave de API opcional (Gemini ou OpenAI)
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Cole sua chave AIza... ou sk-... (opcional)"
              className="w-full rounded-xl bg-[#0d0e15] border border-white/12 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#7c6bff] focus:outline-none"
            />
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Sem chave? O LêFoco usa leitura local de código de barras ISBN + OCR na capa +
              catálogo de livros gratuitamente!
            </p>
          </div>
        </div>

        {/* Sound FX */}
        <button
          type="button"
          onClick={() => setSound((s) => !s)}
          className="w-full rounded-2xl bg-[#181a27] border border-white/8 px-4 py-3.5 flex items-center justify-between"
        >
          <span className="flex items-center gap-2.5 text-sm font-bold text-white">
            {sound ? (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-500" />
            )}
            Efeitos sonoros gamificados
          </span>
          <span
            className={`rounded-full px-3 py-0.5 text-xs font-extrabold ${
              sound ? "bg-emerald-500/20 text-emerald-300" : "bg-white/10 text-slate-400"
            }`}
          >
            {sound ? "Ativado" : "Desativado"}
          </span>
        </button>

        {/* Actions */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              onResetDemo();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-rose-300 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Zerar todos os dados
          </button>

          <button
            type="button"
            onClick={() => {
              onSaveSettings({
                dailyPagesGoal: goal,
                aiProvider: provider,
                userApiKey: apiKey.trim() || undefined,
                soundEnabled: sound,
              });
              onClose();
            }}
            className="duo-btn-purple rounded-2xl px-6 py-3 text-sm font-extrabold text-white"
          >
            Salvar
          </button>
        </div>
      </div>
    </div>
  );
}
