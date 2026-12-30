import { NextResponse } from "next/server";
import { WorkflowError } from "@/lib/workflow";

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof WorkflowError) {
    return NextResponse.json(
      {
        error: err.message,
        code: err.code,
        ...(err.details ?? {}),
      },
      { status: err.status }
    );
  }
  console.error("[EDMO 360 API Error]", err);
  return NextResponse.json(
    {
      error: "An unexpected server error occurred.",
      code: "INTERNAL_ERROR",
    },
    { status: 500 }
  );
}
