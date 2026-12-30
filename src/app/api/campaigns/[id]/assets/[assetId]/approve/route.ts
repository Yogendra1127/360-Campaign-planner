import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireMarketingRole } from "@/lib/auth";
import { approveAsset } from "@/lib/workflow";

interface RouteContext {
  params: Promise<{ id: string; assetId: string }>;
}

export async function POST(req: Request, ctx: RouteContext) {
  const auth = requireMarketingRole(req);
  if (auth.response) return auth.response;

  try {
    const { id, assetId } = await ctx.params;
    const result = await approveAsset(id, assetId, auth.user);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
