"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { SystemInfraStatus } from "@/components/SettingsModal";
import { createInitialAppState, migrateAppState } from "@/lib/default-data";
import { subscribeAuthState, type AuthUserProfile } from "@/lib/firebase/auth-client";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import {
  deleteAllUserCloudData,
  loadUserStateFromCloud,
  saveUserStateToCloud,
} from "@/lib/firebase/firestore-repository";
import { normalizeDailyRollover } from "@/lib/gamification";
import { buildUserBackupJson, parseUserBackupJson } from "@/lib/storage/backup";
import type { AppDataState } from "@/types/book";

const STORAGE_KEY = "lefoco_state_v2";
const LEGACY_STORAGE_KEY = "lefoco_state_v1";

export type SyncStatus = "local" | "syncing" | "synced" | "error";

interface AppStateContextValue {
  state: AppDataState;
  setState: React.Dispatch<React.SetStateAction<AppDataState>>;
  hydrated: boolean;
  authUser: AuthUserProfile | null;
  authReady: boolean;
  syncStatus: SyncStatus;
  systemStatus: SystemInfraStatus | null;
  toast: string | null;
  showToast: (msg: string) => void;
  exportBackup: () => void;
  importBackup: (rawJson: string) => void;
  resetAllData: () => Promise<void>;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppDataState>(() => createInitialAppState());
  const [hydrated, setHydrated] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");
  const [systemStatus, setSystemStatus] = useState<SystemInfraStatus | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stateRef = useRef<AppDataState>(state);
  const skipNextCloudSaveRef = useRef(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4200);
  }, []);

  // 1. Consulta status de infraestrutura no servidor (sem vazar segredos)
  useEffect(() => {
    fetch("/api/system/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SystemInfraStatus | null) => {
        if (data) setSystemStatus(data);
      })
      .catch(() => {});
  }, []);

  // 2. Carrega estado inicial local com migração segura
  useEffect(() => {
    let active = true;
    const loadLocal = async () => {
      let loaded: AppDataState | null = null;
      try {
        localStorage.removeItem(LEGACY_STORAGE_KEY);
        const localRaw = localStorage.getItem(STORAGE_KEY);
        if (localRaw) {
          loaded = migrateAppState(JSON.parse(localRaw) as Partial<AppDataState>);
        }
      } catch {
        // ignore storage read error
      }

      if (!loaded) {
        try {
          const res = await fetch("/api/library");
          if (res.ok) {
            const data = (await res.json()) as {
              state?: Partial<AppDataState>;
              persisted?: boolean;
            };
            if (data.state && data.persisted) {
              loaded = migrateAppState(data.state);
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
      if (recoveryToast) showToast(recoveryToast);
    };

    loadLocal();
    return () => {
      active = false;
    };
  }, [showToast]);

  // 3. Escuta sessão Firebase Auth e sincroniza/migra com Firestore
  useEffect(() => {
    if (!isFirebaseConfigured()) {
      const timer = setTimeout(() => {
        setAuthReady(true);
        setSyncStatus("local");
      }, 0);
      return () => clearTimeout(timer);
    }

    const unsubscribe = subscribeAuthState(async (profile) => {
      setAuthUser(profile);
      setAuthReady(true);

      if (!profile) {
        setSyncStatus("local");
        return;
      }

      setSyncStatus("syncing");
      try {
        const cloudState = await loadUserStateFromCloud(profile.uid);
        if (cloudState) {
          const { nextState, recoveryToast } = normalizeDailyRollover(cloudState);
          skipNextCloudSaveRef.current = true;
          setState(nextState);
          setSyncStatus("synced");
          if (recoveryToast) showToast(recoveryToast);
        } else {
          // Primeira vez na nuvem: migra dados locais existentes sem perder nada
          const currentLocal = stateRef.current;
          await saveUserStateToCloud(profile.uid, currentLocal);
          setSyncStatus("synced");
          if (currentLocal.books.length > 0) {
            showToast(
              `${currentLocal.books.length} livro(s) migrados com segurança para sua nuvem Firebase!`
            );
          }
        }
      } catch {
        setSyncStatus("error");
        showToast("Não foi possível sincronizar com o Firestore agora. Dados mantidos localmente.");
      }
    });

    return () => unsubscribe();
  }, [showToast]);

  // 4. Persiste automaticamente no localStorage + Firestore (quando autenticado)
  useEffect(() => {
    if (!hydrated) return;

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota error
    }

    const localTimer = setTimeout(() => {
      fetch("/api/library", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state }),
      }).catch(() => {});
    }, 450);

    if (!authUser) {
      return () => clearTimeout(localTimer);
    }

    if (skipNextCloudSaveRef.current) {
      skipNextCloudSaveRef.current = false;
      return () => clearTimeout(localTimer);
    }

    const cloudTimer = setTimeout(async () => {
      setSyncStatus("syncing");
      try {
        await saveUserStateToCloud(authUser.uid, state);
        setSyncStatus("synced");
      } catch {
        setSyncStatus("error");
      }
    }, 800);

    return () => {
      clearTimeout(localTimer);
      clearTimeout(cloudTimer);
    };
  }, [state, hydrated, authUser]);

  const exportBackup = useCallback(() => {
    const json = buildUserBackupJson(stateRef.current);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lefoco-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup completo exportado em JSON!");
  }, [showToast]);

  const importBackup = useCallback(
    (rawJson: string) => {
      const result = parseUserBackupJson(rawJson);
      if (!result.ok) {
        showToast(result.error);
        return;
      }
      setState(result.state);
      showToast(
        `Backup importado com sucesso (${result.state.books.length} livro(s) restaurados)!`
      );
    },
    [showToast]
  );

  const resetAllData = useCallback(async () => {
    const fresh = createInitialAppState();
    setState(fresh);
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // ignore
    }
    if (authUser) {
      try {
        await deleteAllUserCloudData(authUser.uid);
      } catch {
        // ignore
      }
    }
    showToast("Todos os seus dados locais e da nuvem foram excluídos.");
  }, [authUser, showToast]);

  return (
    <AppStateContext.Provider
      value={{
        state,
        setState,
        hydrated,
        authUser,
        authReady,
        syncStatus,
        systemStatus,
        toast,
        showToast,
        exportBackup,
        importBackup,
        resetAllData,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState deve ser usado dentro de AppStateProvider.");
  }
  return ctx;
}
