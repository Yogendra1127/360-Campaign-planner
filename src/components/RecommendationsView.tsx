"use client";

import { useState } from "react";
import {
  CheckCircle2,
  RefreshCw,
  SlidersHorizontal,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { CHANNEL_MAP, calculateEstimatedRegistrations } from "@/lib/config";
import { formatCurrency, formatNumber } from "@/lib/format";
import type { CampaignRecord, ChannelCprConfig } from "@/types/domain";

interface RecommendationsViewProps {
  campaign: CampaignRecord;
  cprConfig: ChannelCprConfig;
  busy?: boolean;
  onUpdateRecommendations: (
    updates: Array<{ id: string; budget?: number; selected?: boolean }>
  ) => Promise<void>;
  onRegenerateRecommendations: () => Promise<void>;
  onApprovePlan: () => Promise<void>;
  onOpenCprSettings: () => void;
  onGoToAssets: () => void;
}

export function RecommendationsView({
  campaign,
  cprConfig,
  busy = false,
  onUpdateRecommendations,
  onRegenerateRecommendations,
  onApprovePlan,
  onOpenCprSettings,
  onGoToAssets,
}: RecommendationsViewProps) {
  const [budgetDrafts, setBudgetDrafts] = useState<Record<string, string>>({});
  const isLaunched = campaign.status === "LAUNCHED";
  const isPlanApproved = campaign.status === "PLAN_APPROVED" || isLaunched;

  const selectedRecs = campaign.recommendations.filter((r) => r.selected);
  const totalSelectedBudget = selectedRecs.reduce((sum, r) => {
    const draft = budgetDrafts[r.id];
    const value = draft !== undefined ? Number(draft) : r.budget;
    return sum + (Number.isFinite(value) && value >= 0 ? value : r.budget);
  }, 0);

  const totalEstimatedRegs = selectedRecs.reduce((sum, r) => {
    const draft = budgetDrafts[r.id];
    const budget = draft !== undefined ? Number(draft) : r.budget;
    const cpr = cprConfig[r.channel] ?? r.cprAtCalculation;
    return sum + calculateEstimatedRegistrations(Number.isFinite(budget) ? budget : r.budget, cpr);
  }, 0);

  const goal = campaign.brief.registrationGoal;
  const goalPct = goal > 0 ? Math.min(160, Math.round((totalEstimatedRegs / goal) * 100)) : 0;
  const gap = totalEstimatedRegs - goal;
  const budgetDiff = totalSelectedBudget - campaign.brief.paidCampaignBudget;

  async function handleBudgetBlur(id: string, fallbackBudget: number) {
    const raw = budgetDrafts[id];
    if (raw === undefined) return;
    const parsed = Number(raw);
    setBudgetDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (!Number.isFinite(parsed) || parsed < 0 || Math.round(parsed) === fallbackBudget) {
      return;
    }
    await onUpdateRecommendations([{ id, budget: Math.round(parsed) }]);
  }

  return (
    <div className="space-y-5">
      {/* Goal Comparison KPI Header */}
      <div className="card-surface p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Channel Recommendations ({campaign.recommendations.length})
              </h2>
              {isPlanApproved && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Plan Approved
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Select channels and adjust budgets. Formula:{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                Est. Registrations = Channel Budget ÷ Channel CPR
              </code>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenCprSettings}
              className="btn-secondary !py-1.5 !text-xs"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600" />
              Configure Channel CPR
            </button>
            {!isLaunched && (
              <button
                type="button"
                disabled={busy}
                onClick={onRegenerateRecommendations}
                className="btn-secondary !py-1.5 !text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate Mix
              </button>
            )}
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Selected Channels</span>
              <Users className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-1.5 text-2xl font-bold text-slate-900">
              {selectedRecs.length}{" "}
              <span className="text-sm font-normal text-slate-500">
                / {campaign.recommendations.length}
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Only approved channels generate ad copy assets
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Selected Budget vs. Brief</span>
              <TrendingUp className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-1.5 text-2xl font-bold text-slate-900">
              {formatCurrency(totalSelectedBudget)}
              <span className="ml-1.5 text-sm font-normal text-slate-500">
                / {formatCurrency(campaign.brief.paidCampaignBudget)}
              </span>
            </p>
            <p
              className={`mt-1 text-xs font-medium ${
                budgetDiff > 0 ? "text-amber-700" : "text-emerald-700"
              }`}
            >
              {budgetDiff === 0
                ? "Matches target paid budget exactly"
                : budgetDiff > 0
                ? `${formatCurrency(budgetDiff)} over brief budget`
                : `${formatCurrency(Math.abs(budgetDiff))} remaining unallocated`}
            </p>
          </div>

          <div
            className={`rounded-xl border p-4 ${
              gap >= 0
                ? "border-emerald-200 bg-emerald-50/60"
                : "border-amber-200 bg-amber-50/60"
            }`}
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>Est. Registrations vs. Goal</span>
              <Target
                className={`h-4 w-4 ${gap >= 0 ? "text-emerald-600" : "text-amber-600"}`}
              />
            </div>
            <p className="mt-1.5 text-2xl font-bold text-slate-900">
              {formatNumber(totalEstimatedRegs)}
              <span className="ml-1.5 text-sm font-normal text-slate-600">
                / {formatNumber(goal)} goal
              </span>
            </p>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/80">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  gap >= 0 ? "bg-emerald-500" : "bg-amber-500"
                }`}
                style={{ width: `${Math.min(100, goalPct)}%` }}
              />
            </div>
            <p
              className={`mt-1.5 text-xs font-semibold ${
                gap >= 0 ? "text-emerald-800" : "text-amber-800"
              }`}
            >
              {gap >= 0
                ? `+${formatNumber(gap)} above goal (${goalPct}% attainment)`
                : `${formatNumber(Math.abs(gap))} short of goal (${goalPct}% attainment)`}
            </p>
          </div>
        </div>
      </div>

      {/* Channel Cards Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {campaign.recommendations.map((rec) => {
          const meta = CHANNEL_MAP[rec.channel];
          const liveCpr = cprConfig[rec.channel] ?? rec.cprAtCalculation;
          const displayBudget =
            budgetDrafts[rec.id] !== undefined ? budgetDrafts[rec.id] : String(rec.budget);
          const numericBudget = Number(displayBudget);
          const liveEst = calculateEstimatedRegistrations(
            Number.isFinite(numericBudget) ? numericBudget : rec.budget,
            liveCpr
          );

          return (
            <div
              key={rec.id}
              className={`card-surface flex flex-col justify-between p-5 transition ${
                rec.selected
                  ? "border-indigo-300 bg-white ring-1 ring-indigo-100"
                  : "border-slate-200 bg-slate-50/50 opacity-90"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={rec.selected}
                      disabled={busy || isLaunched}
                      onChange={(e) =>
                        onUpdateRecommendations([{ id: rec.id, selected: e.target.checked }])
                      }
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      aria-label={`Select ${rec.channelLabel}`}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: meta.color }}
                        />
                        <h3 className="text-sm font-semibold text-slate-900">
                          {rec.channelLabel}
                        </h3>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {meta.category}
                        </span>
                      </div>
                      <p className="mt-2 text-xs font-medium text-slate-500">Target Audience</p>
                      <p className="text-xs leading-relaxed text-slate-700">{rec.targetAudience}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Why Recommended
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{rec.rationale}</p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 items-end gap-3 border-t border-slate-100 pt-4">
                <div className="col-span-1">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Channel Budget ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    disabled={busy || isLaunched}
                    className="input-field !py-1.5 !text-sm font-semibold"
                    value={displayBudget}
                    onChange={(e) =>
                      setBudgetDrafts((prev) => ({ ...prev, [rec.id]: e.target.value }))
                    }
                    onBlur={() => handleBudgetBlur(rec.id, rec.budget)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.currentTarget.blur();
                      }
                    }}
                  />
                </div>

                <div className="rounded-lg bg-slate-50 px-2.5 py-2 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Channel CPR
                  </p>
                  <p className="text-sm font-bold text-slate-800">{formatCurrency(liveCpr)}</p>
                </div>

                <div className="rounded-lg bg-indigo-50 px-2.5 py-2 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-500">
                    Est. Regs
                  </p>
                  <p className="text-sm font-bold text-indigo-900">{formatNumber(liveEst)}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Action Footer */}
      <div className="card-surface flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center sm:px-6">
        <div className="text-xs text-slate-600">
          <span className="font-semibold text-slate-900">
            {selectedRecs.length} channel(s) selected
          </span>{" "}
          · {formatCurrency(totalSelectedBudget)} budget · ~{formatNumber(totalEstimatedRegs)}{" "}
          estimated registrations. Approving generates ad copy for selected channels plus 1 landing
          page & 1 registration form.
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isPlanApproved && (
            <button type="button" onClick={onGoToAssets} className="btn-secondary">
              Go to Assets
            </button>
          )}
          {!isLaunched && (
            <button
              type="button"
              disabled={busy || selectedRecs.length === 0}
              onClick={onApprovePlan}
              className="btn-success"
            >
              <CheckCircle2 className="h-4 w-4" />
              {busy
                ? "Approving Plan..."
                : isPlanApproved
                ? "Re-Approve Plan & Sync Assets"
                : "Approve Campaign Plan"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
