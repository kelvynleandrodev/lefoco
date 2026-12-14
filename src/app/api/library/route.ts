import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { createInitialAppState, migrateAppState } from "@/lib/default-data";
import { backupImportSchema } from "@/lib/security/schemas";
import type { AppDataState } from "@/types/book";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "library.json");

function isLocalFilePersistenceAllowed(): boolean {
  return process.env.NODE_ENV !== "production" && !process.env.VERCEL;
}

export async function GET() {
  if (!isLocalFilePersistenceAllowed()) {
    return NextResponse.json({
      state: createInitialAppState(),
      persisted: false,
      storage: "firestore-or-localstorage",
    });
  }

  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<AppDataState>;
    return NextResponse.json({ state: migrateAppState(parsed), persisted: true });
  } catch {
    return NextResponse.json({
      state: createInitialAppState(),
      persisted: false,
    });
  }
}

export async function PUT(request: NextRequest) {
  if (!isLocalFilePersistenceAllowed()) {
    return NextResponse.json({
      ok: true,
      persisted: false,
      storage: "firestore-or-localstorage",
    });
  }

  try {
    const body = (await request.json()) as { state?: unknown };
    const validated = backupImportSchema.safeParse(body?.state);
    if (!validated.success) {
      return NextResponse.json({ error: "Estado inválido." }, { status: 400 });
    }
    const clean = migrateAppState(body.state as Partial<AppDataState>);
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(clean, null, 2), "utf-8");
    return NextResponse.json({ ok: true, persisted: true });
  } catch {
    return NextResponse.json({ ok: true, persisted: false });
  }
}
