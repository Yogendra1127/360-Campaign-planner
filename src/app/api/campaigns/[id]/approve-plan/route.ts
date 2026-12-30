import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireMarketingRole } from "@/lib/auth";
import { approveCampaignPlan } from "@/lib/workflow";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: Request, ctx: RouteContext) {
  const auth = requireMarketingRole(req);
  if (auth.response) return auth.response;

  try {
    const { id } = await ctx.params;
    const campaign = await approveCampaignPlan(id, auth.user);
    return NextResponse.json({ campaign });
  } catch (err) {
    return handleApiError(err);
  }
}
