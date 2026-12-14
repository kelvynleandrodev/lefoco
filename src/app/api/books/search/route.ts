import { NextRequest, NextResponse } from "next/server";
import { searchCatalogBooks } from "@/lib/catalog-lookup";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { searchBooksQuerySchema } from "@/lib/security/schemas";
import { getClientIp } from "@/lib/security/verify-auth";

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`search:${ip}`, 90, 60 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Muitas buscas seguidas. Aguarde um instante." },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = searchBooksQuerySchema.safeParse({
    q: searchParams.get("q") ?? "",
    isbn: searchParams.get("isbn") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Parâmetros inválidos." },
      { status: 400 }
    );
  }

  const { q, isbn } = parsed.data;
  if (!q.trim() && !isbn?.trim()) {
    return NextResponse.json({ results: [] });
  }

  const results = await searchCatalogBooks({ query: q, isbn });
  return NextResponse.json({ results });
}
