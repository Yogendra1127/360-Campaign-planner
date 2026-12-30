import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireMarketingRole } from "@/lib/auth";
import { readDatabase } from "@/lib/store";
import { createCampaignFromBrief } from "@/lib/workflow";

export async function GET(req: Request) {
  const auth = requireMarketingRole(req);
  if (auth.response) return auth.response;

  try {
    const db = await readDatabase();
    return NextResponse.json({
      campaigns: db.campaigns,
      cprConfig: db.cprConfig,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  const auth = requireMarketingRole(req);
  if (auth.response) return auth.response;

  try {
    const body = (await req.json()) as { brief?: unknown } | Record<string, unknown>;
    const briefInput = body && "brief" in body ? body.brief : body;
    const campaign = await createCampaignFromBrief(briefInput, auth.user);
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
