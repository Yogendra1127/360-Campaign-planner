import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireMarketingRole } from "@/lib/auth";
import { readDatabase } from "@/lib/store";

export async function GET(req: Request) {
  const auth = requireMarketingRole(req);
  if (auth.response) return auth.response;

  try {
    const db = await readDatabase();
    const url = new URL(req.url);
    const action = url.searchParams.get("action");
    const campaignId = url.searchParams.get("campaignId");
    const query = url.searchParams.get("q")?.trim().toLowerCase();

    let events = db.auditLog;
    if (action && action !== "ALL") {
      events = events.filter((e) => e.action === action);
    }
    if (campaignId && campaignId !== "ALL") {
      events = events.filter((e) => e.campaignId === campaignId);
    }
    if (query) {
      events = events.filter(
        (e) =>
          e.details.toLowerCase().includes(query) ||
          e.user.name.toLowerCase().includes(query) ||
          e.user.email.toLowerCase().includes(query) ||
          e.action.toLowerCase().includes(query) ||
          (e.campaignTitle || "").toLowerCase().includes(query)
      );
    }

    return NextResponse.json({ events, total: events.length });
  } catch (err) {
    return handleApiError(err);
  }
}
