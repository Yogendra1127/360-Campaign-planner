"use client";

import { Calendar, CheckCircle2, Radio, Rocket } from "lucide-react";
import { CHANNEL_MAP } from "@/lib/config";
import { formatCurrency, formatEventDate, formatEventTime, formatNumber, formatTimestamp } from "@/lib/format";
import type { LaunchRecord } from "@/types/domain";

interface LiveCampaignsViewProps {
  launches: LaunchRecord[];
  onOpenCampaign: (campaignId: string) => void;
}

export function LiveCampaignsView({ launches, onOpenCampaign }: LiveCampaignsViewProps) {
  if (launches.length === 0) {
    return (
      <div className="card-surface flex flex-col items-center justify-center px-6 py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <Rocket className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-slate-900">
          No Campaigns Launched Yet
        </h3>
        <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
          Once a campaign plan is approved, every required asset passes server-side validation,
          and you confirm launch, your simulated live campaigns will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Live Campaigns (Simulated)
          </h2>
          <p className="text-xs text-slate-500">
            Persistent record of launched campaigns, activated channels, and simulated platform IDs.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
          <Radio className="h-3.5 w-3.5 animate-pulse" />
          {launches.length} Active Launch{launches.length === 1 ? "" : "es"}
        </span>
      </div>

      {launches.map((launch) => (
        <div key={launch.id} className="card-surface overflow-hidden">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200 bg-emerald-50/40 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  <CheckCircle2 className="h-3 w-3" />
                  LIVE
                </span>
                <h3 className="text-base font-semibold text-slate-900">{launch.eventTitle}</h3>
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span>{launch.program}</span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  {formatEventDate(launch.eventDate)} · {formatEventTime(launch.eventTime)}
                </span>
                <span>
                  Launched by {launch.launchedBy.name} · {formatTimestamp(launch.launchedAt)}
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => onOpenCampaign(launch.campaignId)}
              className="btn-secondary !py-1.5 !text-xs shrink-0"
            >
              Inspect Campaign
            </button>
          </div>

          <div className="p-5 sm:px-6">
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] text-slate-500">Total Budget</p>
                <p className="text-base font-bold text-slate-900">
                  {formatCurrency(launch.totalBudget)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] text-slate-500">Est. Registrations</p>
                <p className="text-base font-bold text-emerald-700">
                  ~{formatNumber(launch.totalEstimatedRegistrations)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] text-slate-500">Registration Goal</p>
                <p className="text-base font-bold text-slate-900">
                  {formatNumber(launch.registrationGoal)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] text-slate-500">Approved Assets</p>
                <p className="text-base font-bold text-slate-900">{launch.assetCount}</p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Channel</th>
                    <th className="px-4 py-2.5">Simulated Platform ID</th>
                    <th className="px-4 py-2.5">Budget</th>
                    <th className="px-4 py-2.5">Est. Registrations</th>
                    <th className="px-4 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {launch.channels.map((ch) => (
                    <tr key={ch.recommendationId}>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: CHANNEL_MAP[ch.channel].color }}
                          />
                          {ch.channelLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                        {ch.simulatedPlatformId}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {formatCurrency(ch.budget)}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        ~{formatNumber(ch.estimatedRegistrations)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                          ● LIVE
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
