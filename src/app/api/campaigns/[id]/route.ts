import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireMarketingRole } from "@/lib/auth";
import {
  deleteCampaign,
  getCampaignById,
  updateCampaignBrief,
} from "@/lib/workflow";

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
    return NextResponse.json({ campaign });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const auth = requireMarketingRole(req);
  if (auth.response) return auth.response;

  try {
    const { id } = await ctx.params;
    const body = (await req.json()) as { brief?: unknown };
    const campaign = await updateCampaignBrief(id, body.brief ?? body, auth.user);
    return NextResponse.json({ campaign });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request, ctx: RouteContext) {
  const auth = requireMarketingRole(req);
  if (auth.response) return auth.response;

  try {
    const { id } = await ctx.params;
    await deleteCampaign(id, auth.user);
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
