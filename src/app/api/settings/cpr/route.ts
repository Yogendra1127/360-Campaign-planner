import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireMarketingRole } from "@/lib/auth";
import { CHANNELS } from "@/lib/config";
import { readDatabase } from "@/lib/store";
import { updateCprConfig } from "@/lib/workflow";
import type { ChannelCprConfig } from "@/types/domain";

export async function GET(req: Request) {
  const auth = requireMarketingRole(req);
  if (auth.response) return auth.response;

  try {
    const db = await readDatabase();
    return NextResponse.json({ cprConfig: db.cprConfig, channels: CHANNELS });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: Request) {
  const auth = requireMarketingRole(req);
  if (auth.response) return auth.response;

  try {
    const body = (await req.json()) as { cprConfig?: Partial<ChannelCprConfig> };
    if (!body?.cprConfig || typeof body.cprConfig !== "object") {
      return NextResponse.json(
        { error: "cprConfig object is required.", code: "INVALID_PAYLOAD" },
        { status: 400 }
      );
    }
    const result = await updateCprConfig(body.cprConfig, auth.user);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
