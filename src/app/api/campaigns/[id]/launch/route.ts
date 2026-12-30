import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireMarketingRole } from "@/lib/auth";
import { launchCampaign } from "@/lib/workflow";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: Request, ctx: RouteContext) {
  const auth = requireMarketingRole(req);
  if (auth.response) return auth.response;

  try {
    const { id } = await ctx.params;
    const body = (await req.json().catch(() => ({}))) as { confirmed?: boolean };
    const result = await launchCampaign(id, body.confirmed === true, auth.user);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
