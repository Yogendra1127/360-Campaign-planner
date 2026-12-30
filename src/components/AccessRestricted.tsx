"use client";

import { ArrowRight, Lock, ShieldCheck, UserCheck } from "lucide-react";
import type { DemoUser } from "@/types/domain";

interface AccessRestrictedProps {
  currentUser: DemoUser;
  demoUsers: DemoUser[];
  onSwitchUser: (userId: string) => void;
  switching?: boolean;
}

export function AccessRestricted({
  currentUser,
  demoUsers,
  onSwitchUser,
  switching,
}: AccessRestrictedProps) {
  const marketingUser = demoUsers.find((u) => u.role === "MARKETING");

  return (
    <div className="mx-auto mt-10 max-w-2xl px-4">
      <div className="card-surface overflow-hidden">
        <div className="bg-slate-900 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500/20 text-rose-300 ring-1 ring-rose-400/30">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold">Campaign Planner Access Restricted</h1>
              <p className="text-xs text-slate-300">
                Connected University · Role-Based Access Control (UI & API Enforced)
              </p>
            </div>
          </div>
        </div>

        <div className="p-6">
          <p className="text-sm leading-relaxed text-slate-700">
            You are signed in as{" "}
            <span className="font-semibold text-slate-900">{currentUser.name}</span> (
            <span className="font-mono text-xs text-slate-600">{currentUser.email}</span>) with
            the{" "}
            <span className="inline-flex items-center rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
              Admissions Advisor
            </span>{" "}
            role.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-rose-900">
                <Lock className="h-4 w-4 text-rose-600" />
                Blocked for Admissions Advisor
              </div>
              <ul className="mt-2 space-y-1 text-xs text-rose-800">
                <li>• Create or edit event briefs</li>
                <li>• Generate & approve campaign plans</li>
                <li>• Edit, regenerate, or launch campaigns</li>
                <li>• View marketing audit logs & CPR settings</li>
              </ul>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Server Enforcement Active
              </div>
              <p className="mt-2 text-xs leading-relaxed text-emerald-800">
                All planner API endpoints return{" "}
                <code className="rounded bg-emerald-100 px-1 py-0.5 font-mono font-semibold">
                  HTTP 403 Forbidden
                </code>{" "}
                for Admissions Advisors — even if invoked directly outside the browser UI.
              </p>
            </div>
          </div>

          {marketingUser && (
            <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                  <UserCheck className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Evaluating as Marketing?
                  </p>
                  <p className="text-xs text-slate-500">
                    Switch to {marketingUser.name} ({marketingUser.email}) to access the planner.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn-primary shrink-0"
                disabled={switching}
                onClick={() => onSwitchUser(marketingUser.id)}
              >
                Switch to Marketing
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
