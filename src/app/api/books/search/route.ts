import { NextRequest, NextResponse } from "next/server";
import { searchCatalogBooks } from "@/lib/catalog-lookup";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? "";
  const isbn = searchParams.get("isbn") ?? undefined;

  if (!query.trim() && !isbn?.trim()) {
    return NextResponse.json({ results: [] });
  }

  const results = await searchCatalogBooks({ query, isbn });
  return NextResponse.json({ results });
}
