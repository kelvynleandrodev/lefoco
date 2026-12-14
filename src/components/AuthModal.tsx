"use client";

import { useState } from "react";
import { Cloud, CloudOff, Loader2, LogOut, Mail, ShieldCheck, X } from "lucide-react";
import {
  mapFirebaseAuthError,
  resetUserPassword,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
  type AuthUserProfile,
} from "@/lib/firebase/auth-client";
import { isFirebaseConfigured } from "@/lib/firebase/config";

interface AuthModalProps {
  open: boolean;
  authUser: AuthUserProfile | null;
  syncStatus: "local" | "syncing" | "synced" | "error";
  localBooksCount: number;
  onClose: () => void;
  onAuthMessage: (msg: string) => void;
}

export function AuthModal({
  open,
  authUser,
  syncStatus,
  localBooksCount,
  onClose,
  onAuthMessage,
}: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const firebaseReady = isFirebaseConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      if (mode === "reset") {
        await resetUserPassword(email);
        onAuthMessage("Link de recuperação enviado para o seu e-mail!");
        setMode("login");
      } else if (mode === "signup") {
        await signUpWithEmail(email, password, name);
        onAuthMessage("Conta criada! Seus dados agora sincronizam na nuvem.");
        onClose();
      } else {
        await signInWithEmail(email, password);
        onAuthMessage("Bem-vindo de volta! Sincronizando com o Firebase.");
        onClose();
      }
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      onAuthMessage("Conectado com Google! Sincronização na nuvem ativa.");
      onClose();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOutUser();
      onAuthMessage("Você saiu da conta. Modo local reativado.");
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Conta e Sincronização na Nuvem"
    >
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#12131d] border border-white/10 p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#7c6bff]/20 border border-[#7c6bff]/40 flex items-center justify-center text-[#b5a9ff]">
              {firebaseReady ? <Cloud className="w-5 h-5" /> : <CloudOff className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white">Conta & Nuvem Firebase</h2>
              <p className="text-xs text-slate-400">
                Sincronize livros, anotações e evolução entre dispositivos
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Fechar janela de conta"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!firebaseReady ? (
          <div className="rounded-2xl bg-[#181a28] border border-amber-400/30 p-4 space-y-3">
            <p className="text-sm font-bold text-amber-200">
              Firebase ainda não configurado neste ambiente
            </p>
            <p className="text-xs text-slate-300 leading-relaxed">
              O LêFoco continua funcionando normalmente no modo local do navegador. Para ativar o
              login gratuito e a sincronização no <strong>Firebase (plano Spark)</strong>, adicione
              as variáveis <code className="text-[#c1b8ff]">NEXT_PUBLIC_FIREBASE_*</code> na
              Vercel ou no <code className="text-[#c1b8ff]">.env.local</code> e publique as regras
              do arquivo <code className="text-[#c1b8ff]">firestore.rules</code>.
            </p>
          </div>
        ) : authUser ? (
          <div className="space-y-4">
            <div className="foco-hero-card rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {syncStatus === "syncing"
                    ? "Sincronizando..."
                    : syncStatus === "error"
                    ? "Erro temporário de sync"
                    : "Conectado na nuvem"}
                </span>
              </div>
              <p className="text-sm font-extrabold text-white">
                {authUser.displayName || "Leitor LêFoco"}
              </p>
              <p className="text-xs text-slate-300">{authUser.email}</p>
              <p className="text-[11px] text-slate-400 pt-1">
                Seus dados são isolados exclusivamente na coleção privada da sua conta.
              </p>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleSignOut}
              className="duo-btn-indigo w-full flex items-center justify-center gap-2 rounded-2xl py-3 text-sm font-bold text-rose-200"
            >
              <LogOut className="w-4 h-4" />
              Sair da conta
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {localBooksCount > 0 && (
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/25 px-3.5 py-2.5 text-xs text-emerald-200">
                Você tem <strong>{localBooksCount}</strong> livro(s) salvo(s) localmente — ao
                entrar, eles serão preservados e migrados automaticamente para sua nuvem.
              </div>
            )}

            {errorMsg && (
              <div className="rounded-2xl bg-rose-500/12 border border-rose-500/35 px-3.5 py-2.5 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            {/* Google 1-click */}
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogle}
              className="duo-btn-indigo w-full flex items-center justify-center gap-2.5 rounded-2xl py-3 text-sm font-extrabold text-white disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>G</span>}
              Continuar com Google
            </button>

            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <div className="h-px flex-1 bg-white/10" />
              <span>ou use e-mail e senha</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === "signup" && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">
                    Seu nome
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Como prefere ser chamado?"
                    className="w-full rounded-xl bg-[#0d0e15] border border-white/12 px-3 py-2.5 text-sm text-white focus:border-[#7c6bff] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">E-mail</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="w-full rounded-xl bg-[#0d0e15] border border-white/12 px-3 py-2.5 text-sm text-white focus:border-[#7c6bff] focus:outline-none"
                />
              </div>

              {mode !== "reset" && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Senha</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full rounded-xl bg-[#0d0e15] border border-white/12 px-3 py-2.5 text-sm text-white focus:border-[#7c6bff] focus:outline-none"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="duo-btn-purple w-full flex items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold text-white disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                {mode === "signup"
                  ? "Criar conta gratuita"
                  : mode === "reset"
                  ? "Enviar link de recuperação"
                  : "Entrar"}
              </button>
            </form>

            <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
              {mode === "login" ? (
                <>
                  <button
                    type="button"
                    onClick={() => setMode("signup")}
                    className="font-bold text-[#a99eff] hover:underline"
                  >
                    Criar conta nova
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("reset")}
                    className="hover:text-white"
                  >
                    Esqueci a senha
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="font-bold text-[#a99eff] hover:underline"
                >
                  ← Voltar para login
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
