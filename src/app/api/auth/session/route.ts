import { NextResponse } from "next/server";
import {
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  getSessionUser,
} from "@/lib/auth";
import { DEMO_USERS } from "@/lib/config";
import { getActiveProviderInfo } from "@/lib/generators";

export async function GET(req: Request) {
  const user = getSessionUser(req);
  return NextResponse.json({
    user,
    users: DEMO_USERS,
    provider: getActiveProviderInfo(),
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { userId?: string };
    const found = DEMO_USERS.find((u) => u.id === body.userId);
    if (!found) {
      return NextResponse.json(
        { error: "Invalid demo user selected.", code: "INVALID_USER" },
        { status: 400 }
      );
    }

    const res = NextResponse.json({
      user: found,
      users: DEMO_USERS,
      provider: getActiveProviderInfo(),
    });
    res.headers.set("Set-Cookie", buildSessionCookieHeader(found.id));
    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ user: null });
  res.headers.set("Set-Cookie", buildClearSessionCookieHeader());
  return res;
}
