import { NextResponse } from "next/server";
import { getAiService } from "@/lib/ai/service";
import { getAiHourlyLimit } from "@/lib/security/rate-limit";
import { isServerFirebaseAuthEnabled } from "@/lib/security/verify-auth";

export async function GET() {
  const ai = getAiService();
  return NextResponse.json({
    ok: true,
    version: "2.0.0-phase1",
    firebaseConfigured: isServerFirebaseAuthEnabled(),
    geminiConfigured: ai.isCloudAiConfigured(),
    aiProvider: ai.getProviderName(),
    aiHourlyLimit: getAiHourlyLimit(),
  });
}
