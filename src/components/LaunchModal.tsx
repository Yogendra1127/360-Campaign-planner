"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Rocket, ShieldCheck, X } from "lucide-react";
import { formatCurrency, formatEventDate, formatEventTime, formatNumber } from "@/lib/format";
import { ValidationBanner } from "@/components/ValidationBanner";
import type { CampaignRecord, ValidationIssue } from "@/types/domain";

interface LaunchModalProps {
  campaign: CampaignRecord;
  launching?: boolean;
  serverError?: string | null;
  serverIssues?: ValidationIssue[];
  onClose: () => void;
  onConfirmLaunch: () => Promise<void>;
}

export function LaunchModal({
  campaign,
  launching = false,
  serverError = null,
  serverIssues = [],
  onClose,
  onConfirmLaunch,
}: LaunchModalProps) {
  const [confirmed, setConfirmed] = useState(false);

  const approvedRecs = campaign.recommendations.filter((r) => r.approved && r.selected);
  const totalBudget = approvedRecs.reduce((sum, r) => sum + r.budget, 0);
  const totalEstRegs = approvedRecs.reduce((sum, r) => sum + r.estimatedRegistrations, 0);
  const unapprovedAssets = campaign.assets.filter((a) => a.status !== "approved");
  const allIssues =
    serverIssues.length > 0
      ? serverIssues
      : campaign.assets.flatMap((a) => a.validationIssues || []);
  const eligible = unapprovedAssets.length === 0 && allIssues.length === 0 && campaign.status === "PLAN_APPROVED";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
      <div className="card-surface max-h-[90vh] w-full max-w-2xl overflow-y-auto shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <Rocket className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Confirm Simulated Campaign Launch
              </h2>
              <p className="text-xs text-slate-500">
                {campaign.brief.eventTitle} · {formatEventDate(campaign.brief.eventDate)} at{" "}
                {formatEventTime(campaign.brief.eventTime)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {!eligible && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold">Launch Gate Active — Not Ready Yet</p>
                  {unapprovedAssets.length > 0 && (
                    <p className="mt-1">
                      Unapproved asset(s):{" "}
                      <span className="font-semibold">
                        {unapprovedAssets.map((a) => a.name).join(", ")}
                      </span>
                      . Approve every required asset before launching.
                    </p>
                  )}
                  {serverError && <p className="mt-1 font-medium text-rose-700">{serverError}</p>}
                </div>
              </div>
            </div>
          )}

          {allIssues.length > 0 && (
            <ValidationBanner
              title="Validation Issues Blocking Launch"
              issues={allIssues}
              compact
            />
          )}

          {/* Summary KPIs */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-medium text-slate-500">Approved Channels</p>
              <p className="mt-0.5 text-lg font-bold text-slate-900">{approvedRecs.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-medium text-slate-500">Total Planned Spend</p>
              <p className="mt-0.5 text-lg font-bold text-slate-900">
                {formatCurrency(totalBudget)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-medium text-slate-500">Est. Registrations</p>
              <p className="mt-0.5 text-lg font-bold text-emerald-700">
                ~{formatNumber(totalEstRegs)}
              </p>
            </div>
          </div>

          {/* Campaigns that will go live */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Campaigns Scheduled to Go Live
            </p>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {approvedRecs.map((rec) => (
                <div key={rec.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{rec.channelLabel}</p>
                    <p className="text-slate-500">{rec.targetAudience.slice(0, 75)}...</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-900">{formatCurrency(rec.budget)}</p>
                    <p className="text-slate-500">~{rec.estimatedRegistrations} regs</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Assets included */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Assets Included ({campaign.assets.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {campaign.assets.map((asset) => (
                <span
                  key={asset.id}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                    asset.status === "approved"
                      ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                      : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                  }`}
                >
                  {asset.status === "approved" ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  )}
                  {asset.name}
                </span>
              ))}
            </div>
          </div>

          {/* Explicit Confirmation Checkbox */}
          <label
            className={`flex items-start gap-3 rounded-xl border p-4 text-xs ${
              eligible
                ? "cursor-pointer border-indigo-200 bg-indigo-50/50 text-slate-800"
                : "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
            }`}
          >
            <input
              type="checkbox"
              checked={confirmed}
              disabled={!eligible || launching}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span>
              <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-indigo-600" />I explicitly confirm launching
                these {approvedRecs.length} simulated campaigns and {campaign.assets.length}{" "}
                approved assets.
              </span>
              <span className="mt-1 block text-slate-600">
                This prototype simulates ad platform activation (no real ad spend occurs) and logs
                this action permanently in the audit log.
              </span>
            </span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button
            type="button"
            disabled={!eligible || !confirmed || launching}
            onClick={onConfirmLaunch}
            className="btn-success"
          >
            <Rocket className="h-4 w-4" />
            {launching ? "Launching..." : "Confirm & Launch Campaigns"}
          </button>
        </div>
      </div>
    </div>
  );
}
