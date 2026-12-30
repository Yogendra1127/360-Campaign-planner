import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireMarketingRole } from "@/lib/auth";
import { editAssetContent } from "@/lib/workflow";
import type { AssetContent } from "@/types/domain";

interface RouteContext {
  params: Promise<{ id: string; assetId: string }>;
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const auth = requireMarketingRole(req);
  if (auth.response) return auth.response;

  try {
    const { id, assetId } = await ctx.params;
    const body = (await req.json()) as { content?: AssetContent };
    if (!body?.content || typeof body.content !== "object") {
      return NextResponse.json(
        { error: "Asset content payload is required.", code: "INVALID_PAYLOAD" },
        { status: 400 }
      );
    }
    const result = await editAssetContent(id, assetId, body.content, auth.user);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
