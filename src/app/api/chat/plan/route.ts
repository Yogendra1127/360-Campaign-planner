import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { recordAudit } from "@/lib/audit";
import { requireMarketingRole } from "@/lib/auth";
import { getTextGenerator } from "@/lib/generators";
import { mutateDatabase } from "@/lib/store";

export async function POST(req: Request) {
  const auth = requireMarketingRole(req);
  if (auth.response) return auth.response;

  try {
    const body = (await req.json()) as { message?: string };
    const message = (body?.message ?? "").trim();
    if (!message || message.length < 4) {
      return NextResponse.json(
        { error: "Please enter a brief event description.", code: "INVALID_MESSAGE" },
        { status: 400 }
      );
    }

    const generator = getTextGenerator();
    const parsed = await generator.parseChatRequest(message);

    await mutateDatabase((db) => {
      recordAudit(db, {
        user: auth.user,
        action: "CHAT_PLAN_PARSED",
        entityType: "chat",
        entityId: "chat-planner",
        details: `Parsed plain-language planning request via ${generator.displayName}: "${message.slice(0, 120)}"`,
        metadata: {
          provider: generator.providerName,
          missingFields: parsed.missingFields,
        },
      });
    });

    return NextResponse.json({ parsed });
  } catch (err) {
    return handleApiError(err);
  }
}
