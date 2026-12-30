import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireMarketingRole } from "@/lib/auth";
import { readDatabase } from "@/lib/store";

export async function GET(req: Request) {
  const auth = requireMarketingRole(req);
  if (auth.response) return auth.response;

  try {
    const db = await readDatabase();
    return NextResponse.json({ launches: db.launches });
  } catch (err) {
    return handleApiError(err);
  }
}
