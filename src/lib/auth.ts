import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { DEMO_USERS } from "@/lib/config";
import type { DemoUser } from "@/types/domain";

export const SESSION_COOKIE_NAME = "edmo360_session";

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    "edmo-360-connected-university-dev-session-secret-do-not-use-in-prod"
  );
}

function sign(payload: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
}

export function createSessionToken(userId: string): string {
  const user = DEMO_USERS.find((u) => u.id === userId);
  if (!user) {
    throw new Error(`Unknown demo user ID: ${userId}`);
  }
  const issuedAt = Date.now();
  const payload = Buffer.from(JSON.stringify({ uid: user.id, iat: issuedAt }), "utf8").toString(
    "base64url"
  );
  const sig = sign(payload);
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): DemoUser | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payload, providedSig] = parts;
  const expectedSig = sign(payload);

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      uid?: string;
      iat?: number;
    };
    if (!parsed.uid) return null;
    // Expire demo sessions after 7 days
    if (parsed.iat && Date.now() - parsed.iat > 7 * 24 * 60 * 60 * 1000) {
      return null;
    }
    return DEMO_USERS.find((u) => u.id === parsed.uid) ?? null;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

export function getSessionUser(req: Request): DemoUser | null {
  const cookies = parseCookieHeader(req.headers.get("cookie"));
  return verifySessionToken(cookies[SESSION_COOKIE_NAME]);
}

export function buildSessionCookieHeader(userId: string): string {
  const token = createSessionToken(userId);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(
    token
  )}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}${secure}`;
}

export function buildClearSessionCookieHeader(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function requireAuth(
  req: Request
): { user: DemoUser; response?: never } | { user?: never; response: NextResponse } {
  const user = getSessionUser(req);
  if (!user) {
    return {
      response: NextResponse.json(
        {
          error: "Authentication required. Please sign in with a Connected University demo account.",
          code: "UNAUTHORIZED",
        },
        { status: 401 }
      ),
    };
  }
  return { user };
}

export function requireMarketingRole(
  req: Request
): { user: DemoUser; response?: never } | { user?: never; response: NextResponse } {
  const auth = requireAuth(req);
  if (auth.response) return auth;

  if (auth.user.role !== "MARKETING") {
    return {
      response: NextResponse.json(
        {
          error: `Access denied. Your role (${auth.user.role}) does not have permission to access the EDMO 360 Campaign Planner.`,
          code: "FORBIDDEN",
          role: auth.user.role,
        },
        { status: 403 }
      ),
    };
  }
  return { user: auth.user };
}
