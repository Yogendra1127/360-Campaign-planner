"use client";

import { AlertCircle, ShieldAlert } from "lucide-react";
import type { ValidationIssue } from "@/types/domain";

interface ValidationBannerProps {
  title?: string;
  issues: ValidationIssue[];
  compact?: boolean;
}

export function ValidationBanner({
  title = "Approval Blocked — Compliance & Validation Issues Found",
  issues,
  compact = false,
}: ValidationBannerProps) {
  if (!issues || issues.length === 0) return null;

  return (
    <div
      role="alert"
      className={`rounded-xl border border-rose-200 bg-rose-50/90 text-rose-950 ${
        compact ? "p-3.5" : "p-4"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-rose-900">
            {title} ({issues.length})
          </p>
          <p className="mt-0.5 text-xs text-rose-700">
            Enforced server-side. Fix every item below before approving or launching.
          </p>
          <ul className="mt-3 space-y-2">
            {issues.map((issue) => (
              <li
                key={issue.id}
                className="rounded-lg border border-rose-200/80 bg-white/85 p-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 font-semibold text-rose-800">
                    <AlertCircle className="h-3 w-3" />
                    {issue.assetName}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                    Field: {issue.field}
                  </span>
                  <span className="font-mono text-[10px] text-rose-600">{issue.rule}</span>
                </div>
                <p className="mt-1.5 font-medium text-rose-900">{issue.message}</p>
                {issue.offendingValue && (
                  <p className="mt-1 truncate rounded bg-rose-50 px-2 py-1 font-mono text-[11px] text-rose-800">
                    “{issue.offendingValue}”
                  </p>
                )}
                <p className="mt-1 text-slate-600">
                  <span className="font-semibold text-slate-700">Fix:</span> {issue.suggestion}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
