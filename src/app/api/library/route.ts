import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { createInitialAppState } from "@/lib/default-data";
import type { AppDataState } from "@/types/book";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "library.json");

export async function GET() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw) as AppDataState;
    return NextResponse.json({ state: parsed, persisted: true });
  } catch {
    return NextResponse.json({
      state: createInitialAppState(),
      persisted: false,
    });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json()) as { state?: AppDataState };
    if (!body?.state) {
      return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
    }
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(body.state, null, 2), "utf-8");
    return NextResponse.json({ ok: true, persisted: true });
  } catch {
    // Gracefully succeed when running on read-only serverless filesystem (client localStorage still persists)
    return NextResponse.json({ ok: true, persisted: false });
  }
}
