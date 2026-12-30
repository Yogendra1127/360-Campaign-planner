"use client";

import { useMemo, useState } from "react";
import { RefreshCw, Search, ShieldCheck } from "lucide-react";
import { formatTimestamp } from "@/lib/format";
import type { AuditEvent } from "@/types/domain";

interface AuditLogViewProps {
  events: AuditEvent[];
  loading?: boolean;
  onRefresh: () => void;
}

const ACTION_BADGE_MAP: Record<string, string> = {
  PLAN_APPROVED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  ASSET_APPROVED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  CAMPAIGN_LAUNCHED: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  ASSET_APPROVAL_BLOCKED: "bg-rose-50 text-rose-700 ring-rose-200",
  CAMPAIGN_LAUNCH_BLOCKED: "bg-rose-50 text-rose-700 ring-rose-200",
  ASSET_EDITED: "bg-amber-50 text-amber-800 ring-amber-200",
  ASSET_REGENERATED: "bg-sky-50 text-sky-800 ring-sky-200",
  RECOMMENDATION_UPDATED: "bg-slate-100 text-slate-700 ring-slate-200",
};

export function AuditLogView({ events, loading = false, onRefresh }: AuditLogViewProps) {
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");

  const actionTypes = useMemo(() => {
    const set = new Set(events.map((e) => e.action));
    return ["ALL", ...Array.from(set).sort()];
  }, [events]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((e) => {
      if (actionFilter !== "ALL" && e.action !== actionFilter) return false;
      if (!q) return true;
      return (
        e.details.toLowerCase().includes(q) ||
        e.user.name.toLowerCase().includes(q) ||
        e.user.email.toLowerCase().includes(q) ||
        e.action.toLowerCase().includes(q) ||
        (e.campaignTitle || "").toLowerCase().includes(q)
      );
    });
  }, [events, search, actionFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
            Persistent Audit Log
          </h2>
          <p className="text-xs text-slate-500">
            Every approval, edit, regeneration, blocked gate, and simulated launch recorded with
            user, timestamp, and action.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="btn-secondary !py-1.5 !text-xs shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Log
        </button>
      </div>

      <div className="card-surface p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              className="input-field !pl-9 !text-xs"
              placeholder="Search by user, email, campaign title, or action details..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="input-field sm:w-56 !text-xs"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
          >
            {actionTypes.map((a) => (
              <option key={a} value={a}>
                {a === "ALL" ? "All Actions" : a.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                    No matching audit events found.
                  </td>
                </tr>
              ) : (
                filtered.map((evt) => (
                  <tr key={evt.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-slate-600">
                      {formatTimestamp(evt.timestamp)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-semibold text-slate-900">{evt.user.name}</p>
                      <p className="text-[11px] text-slate-500">{evt.user.email}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ring-1 ${
                          ACTION_BADGE_MAP[evt.action] ||
                          "bg-slate-100 text-slate-700 ring-slate-200"
                        }`}
                      >
                        {evt.action.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <p className="leading-relaxed">{evt.details}</p>
                      {evt.campaignTitle && (
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Campaign: {evt.campaignTitle}
                        </p>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
