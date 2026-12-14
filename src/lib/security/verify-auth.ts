import { createRemoteJWKSet, jwtVerify } from "jose";
import type { NextRequest } from "next/server";

const FIREBASE_JWKS_URL = new URL(
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
);

const firebaseJwks = createRemoteJWKSet(FIREBASE_JWKS_URL);

export interface VerifiedActor {
  uid: string;
  email?: string;
  authenticated: boolean;
  mode: "firebase" | "local-fallback";
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "local";
}

export function isServerFirebaseAuthEnabled(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim());
}

/**
 * Verifica criptograficamente o Firebase ID Token (RS256 via JWKS oficial do Google).
 * - Quando Firebase está configurado no ambiente, exige Bearer token válido em rotas protegidas.
 * - Enquanto o ambiente ainda não tiver Firebase configurado, retorna ator local com rate-limit por IP.
 */
export async function verifyRequestAuth(
  request: NextRequest,
  options?: { requireAuthWhenEnabled?: boolean }
): Promise<{ ok: true; actor: VerifiedActor } | { ok: false; status: number; error: string }> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

  if (!projectId) {
    return {
      ok: true,
      actor: {
        uid: `local:${getClientIp(request)}`,
        authenticated: false,
        mode: "local-fallback",
      },
    };
  }

  if (!token) {
    if (options?.requireAuthWhenEnabled) {
      return {
        ok: false,
        status: 401,
        error: "Autenticação obrigatória para usar a IA na nuvem. Faça login na sua conta.",
      };
    }
    return {
      ok: true,
      actor: {
        uid: `anon:${getClientIp(request)}`,
        authenticated: false,
        mode: "local-fallback",
      },
    };
  }

  try {
    const { payload } = await jwtVerify(token, firebaseJwks, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    });

    if (!payload.sub || typeof payload.sub !== "string") {
      return { ok: false, status: 401, error: "Token de sessão inválido." };
    }

    return {
      ok: true,
      actor: {
        uid: payload.sub,
        email: typeof payload.email === "string" ? payload.email : undefined,
        authenticated: true,
        mode: "firebase",
      },
    };
  } catch {
    return {
      ok: false,
      status: 401,
      error: "Sessão expirada ou token inválido. Entre novamente para continuar.",
    };
  }
}
