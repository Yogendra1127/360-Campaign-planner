import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireMarketingRole } from "@/lib/auth";
import { validateCampaignForLaunch } from "@/lib/validation";
import { getCampaignById } from "@/lib/workflow";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(req: Request, ctx: RouteContext) {
  const auth = requireMarketingRole(req);
  if (auth.response) return auth.response;

  try {
    const { id } = await ctx.params;
    const campaign = await getCampaignById(id);
    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
    }
    const report = validateCampaignForLaunch(campaign);
    return NextResponse.json(report);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request, ctx: RouteContext) {
  return GET(req, ctx);
}
