import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireMarketingRole } from "@/lib/auth";
import { regenerateRecommendations, updateRecommendations } from "@/lib/workflow";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const auth = requireMarketingRole(req);
  if (auth.response) return auth.response;

  try {
    const { id } = await ctx.params;
    const body = (await req.json()) as {
      updates?: Array<{ id: string; budget?: number; selected?: boolean }>;
    };
    if (!Array.isArray(body.updates)) {
      return NextResponse.json(
        { error: "updates array is required.", code: "INVALID_PAYLOAD" },
        { status: 400 }
      );
    }
    const campaign = await updateRecommendations(id, body.updates, auth.user);
    return NextResponse.json({ campaign });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request, ctx: RouteContext) {
  const auth = requireMarketingRole(req);
  if (auth.response) return auth.response;

  try {
    const { id } = await ctx.params;
    const campaign = await regenerateRecommendations(id, auth.user);
    return NextResponse.json({ campaign });
  } catch (err) {
    return handleApiError(err);
  }
}
