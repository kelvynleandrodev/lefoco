"use client";

import { useRef, useState } from "react";
import {
  Cloud,
  Download,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { UserState } from "@/types/book";

export interface SystemInfraStatus {
  firebaseConfigured: boolean;
  geminiConfigured: boolean;
  aiProvider: string;
  aiHourlyLimit: number;
}

interface SettingsModalProps {
  open: boolean;
  user: UserState;
  systemStatus: SystemInfraStatus | null;
  authEmail?: string | null;
  onClose: () => void;
  onSaveSettings: (patch: Partial<UserState>) => void;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => void;
  onResetAllData: () => void;
  onOpenAuth: () => void;
}

export function SettingsModal({
  open,
  user,
  systemStatus,
  authEmail,
  onClose,
  onSaveSettings,
  onExportBackup,
  onImportBackup,
  onResetAllData,
  onOpenAuth,
}: SettingsModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [goal, setGoal] = useState(user.dailyPagesGoal);
  const [provider, setProvider] = useState<UserState["aiProvider"]>(user.aiProvider);
  const [sound, setSound] = useState(user.soundEnabled);
  const [aiConsent, setAiConsent] = useState(user.privacy.aiProcessingConsent);
  const [retainDays, setRetainDays] = useState(user.privacy.retainAiHistoryDays);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open) return null;

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onImportBackup(text);
    e.target.value = "";
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Configurações, IA e Privacidade"
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#12131d] border border-white/10 p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-white">Configurações & Privacidade</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Fechar configurações"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cloud & AI Infrastructure Status */}
        <div className="rounded-2xl bg-[#181a27] border border-white/8 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Infraestrutura Conectada
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
              className="text-xs font-bold text-[#a99eff] hover:underline"
            >
              {authEmail ? "Gerenciar conta" : "Conectar nuvem"}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-[#0e0f17] border border-white/8 p-2.5 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-white">
                <Cloud className="w-3.5 h-3.5 text-sky-400" />
                Firebase
              </div>
              <p className="text-[11px] text-slate-400">
                {authEmail
                  ? `Logado (${authEmail.split("@")[0]})`
                  : systemStatus?.firebaseConfigured
                  ? "Pronto para login"
                  : "Modo local"}
              </p>
            </div>

            <div className="rounded-xl bg-[#0e0f17] border border-white/8 p-2.5 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-white">
                <Sparkles className="w-3.5 h-3.5 text-[#a99eff]" />
                Gemini (Servidor)
              </div>
              <p className="text-[11px] text-slate-400">
                {systemStatus?.geminiConfigured
                  ? `Ativo (${systemStatus.aiHourlyLimit}/h)`
                  : "OCR local (sem chave)"}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <Lock className="w-3 h-3 shrink-0" />
            Nenhuma chave de API fica salva no seu navegador — credenciais de IA rodam apenas no
            servidor.
          </p>
        </div>

        {/* Daily Goal */}
        <div className="rounded-2xl bg-[#181a27] border border-white/8 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-white">Meta diária de leitura</span>
            <span className="font-mono text-sm font-bold text-[#a89cff]">{goal} páginas/dia</span>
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
            No modo &ldquo;Pouca energia hoje?&rdquo;, a meta cai para{" "}
            {Math.max(5, Math.round(goal * 0.25))} páginas.
          </p>
        </div>

        {/* AI Engine & Privacy Consent */}
        <div className="rounded-2xl bg-[#181a27] border border-white/8 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span className="text-sm font-bold text-white">I.A. & Consentimento de Privacidade</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "auto", label: "Automático" },
                { id: "gemini", label: "Gemini" },
                { id: "local", label: "Só Local" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setProvider(opt.id)}
                className={`rounded-xl px-2.5 py-2 text-xs font-bold border transition ${
                  provider === opt.id
                    ? "bg-[#7c6bff]/20 border-[#7c6bff] text-white"
                    : "bg-[#10111a] border-white/10 text-slate-400"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAiConsent((c) => !c)}
            className="w-full rounded-xl bg-[#0e0f17] border border-white/10 px-3 py-2.5 flex items-center justify-between gap-3 text-left"
          >
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-white">
                Autorizar processamento via Gemini
              </p>
              <p className="text-[11px] text-slate-400">
                Envia apenas fotos/textos que você acionar. Nunca usado para treinamento sem sua
                permissão.
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                aiConsent ? "bg-emerald-500/20 text-emerald-300" : "bg-white/10 text-slate-400"
              }`}
            >
              {aiConsent ? "Sim" : "Não"}
            </span>
          </button>

          <div className="flex items-center justify-between gap-2 pt-1">
            <label className="text-xs font-semibold text-slate-300">
              Retenção do histórico de IA
            </label>
            <select
              value={retainDays}
              onChange={(e) => setRetainDays(Number(e.target.value))}
              className="rounded-xl bg-[#0e0f17] border border-white/12 px-2.5 py-1.5 text-xs font-semibold text-white"
            >
              <option value={0}>Manter até excluir</option>
              <option value={90}>90 dias</option>
              <option value={30}>30 dias</option>
            </select>
          </div>
        </div>

        {/* Sound FX */}
        <button
          type="button"
          onClick={() => setSound((s) => !s)}
          className="w-full rounded-2xl bg-[#181a27] border border-white/8 px-4 py-3 flex items-center justify-between"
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

        {/* Data Portability (Export & Import JSON) */}
        <div className="rounded-2xl bg-[#181a27] border border-white/8 p-4 space-y-2.5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
            Seus Dados (Portabilidade)
          </p>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onExportBackup}
              className="duo-btn-indigo flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold text-slate-200"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar JSON
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="duo-btn-indigo flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold text-slate-200"
            >
              <Upload className="w-3.5 h-3.5" />
              Importar JSON
            </button>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between gap-3 pt-1">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-rose-300 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Excluir todos os dados
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetAllData();
                  setConfirmReset(false);
                  onClose();
                }}
                className="rounded-xl bg-rose-500 px-3 py-1.5 text-xs font-extrabold text-white"
              >
                Confirmar exclusão
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Cancelar
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              onSaveSettings({
                dailyPagesGoal: goal,
                aiProvider: provider,
                soundEnabled: sound,
                privacy: {
                  aiProcessingConsent: aiConsent,
                  aiConsentUpdatedAt: new Date().toISOString(),
                  retainAiHistoryDays: retainDays,
                },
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
