import { migrateAppState } from "@/lib/default-data";
import { backupImportSchema } from "@/lib/security/schemas";
import type { AppDataState } from "@/types/book";
import type { FullUserBackup } from "@/types/domain";

export function buildUserBackupJson(state: AppDataState): string {
  const clean = migrateAppState(state);
  const payload: FullUserBackup = {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    app: "lefoco-black",
    data: {
      books: clean.books,
      sessions: clean.sessions,
      user: clean.user,
      knowledgeItems: clean.knowledgeItems ?? [],
      knowledgeLinks: clean.knowledgeLinks ?? [],
      reviewCards: clean.reviewCards ?? [],
      aiConversations: clean.aiConversations ?? [],
      readingPlans: clean.readingPlans ?? [],
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function parseUserBackupJson(
  rawJson: string
): { ok: true; state: AppDataState } | { ok: false; error: string } {
  try {
    const parsedJson = JSON.parse(rawJson) as unknown;
    const validated = backupImportSchema.safeParse(parsedJson);
    if (!validated.success) {
      return {
        ok: false,
        error: "Arquivo de backup inválido ou incompatível com o LêFoco Black.",
      };
    }

    const source = (validated.data.data ?? validated.data) as Partial<AppDataState>;
    if (!source.user || !Array.isArray(source.books)) {
      return {
        ok: false,
        error: "O backup precisa conter os dados de perfil e estante.",
      };
    }

    return { ok: true, state: migrateAppState(source) };
  } catch {
    return {
      ok: false,
      error: "Não foi possível ler o JSON. Verifique se o arquivo não está corrompido.",
    };
  }
}
