import assert from "node:assert/strict";
import test from "node:test";
import { checkRateLimit } from "../src/lib/security/rate-limit.ts";
import {
  backupImportSchema,
  identifyBookRequestSchema,
  searchBooksQuerySchema,
} from "../src/lib/security/schemas.ts";
import { createInitialAppState, migrateAppState } from "../src/lib/default-data.ts";

test("identifyBookRequestSchema rejeita MIME não suportado e aceita JPEG válido", () => {
  const bad = identifyBookRequestSchema.safeParse({
    imageBase64: "data:application/pdf;base64,JVBERi0xLjQ=",
    mode: "cover",
  });
  assert.equal(bad.success, false);

  const ok = identifyBookRequestSchema.safeParse({
    imageBase64: "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
    mode: "cover",
    aiConsent: true,
  });
  assert.equal(ok.success, true);
});

test("searchBooksQuerySchema rejeita ISBN malformado e aceita ISBN-13", () => {
  assert.equal(searchBooksQuerySchema.safeParse({ isbn: "DROP TABLE;" }).success, false);
  assert.equal(searchBooksQuerySchema.safeParse({ isbn: "9788550807560" }).success, true);
});

test("checkRateLimit bloqueia após exceder limite na janela", () => {
  const key = `test-bucket-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  const third = checkRateLimit(key, 2, 60_000);
  assert.equal(third.allowed, false);
  assert.equal(third.remaining, 0);
});

test("migrateAppState remove userApiKey legado e inicializa privacidade e habilidades", () => {
  const legacy = {
    books: [],
    sessions: [],
    user: {
      xp: 120,
      userApiKey: "AIza-secret-should-be-stripped",
      aiProvider: "openai",
    },
  };
  const migrated = migrateAppState(legacy as unknown as Parameters<typeof migrateAppState>[0]);
  assert.equal(migrated.user.xp, 120);
  assert.equal(migrated.user.aiProvider, "auto");
  assert.equal("userApiKey" in migrated.user, false);
  assert.equal(migrated.user.privacy.aiProcessingConsent, false);
  assert.equal(migrated.user.skills.conhecimento, 0);
  assert.equal(Array.isArray(migrated.knowledgeItems), true);
  assert.equal(Array.isArray(migrated.reviewCards), true);
});

test("backupImportSchema valida exportação completa gerada pelo estado inicial", () => {
  const fresh = createInitialAppState();
  const payload = {
    schemaVersion: 2,
    app: "lefoco-black",
    data: fresh,
  };
  assert.equal(backupImportSchema.safeParse(payload).success, true);
});
