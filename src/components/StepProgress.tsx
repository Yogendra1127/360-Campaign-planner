"use client";

import { Check } from "lucide-react";
import type { CampaignStatus } from "@/types/domain";

export type PlannerStep = "brief" | "plan" | "assets" | "launch";

interface StepProgressProps {
  currentStep: PlannerStep;
  status: CampaignStatus | "NEW";
  allAssetsApproved: boolean;
  onSelectStep: (step: PlannerStep) => void;
}

export function StepProgress({
  currentStep,
  status,
  allAssetsApproved,
  onSelectStep,
}: StepProgressProps) {
  const steps: Array<{
    key: PlannerStep;
    label: string;
    subtitle: string;
    unlocked: boolean;
    completed: boolean;
  }> = [
    {
      key: "brief",
      label: "1. Event Brief",
      subtitle: "Event details & budget",
      unlocked: true,
      completed: status !== "NEW" && status !== "DRAFT_BRIEF",
    },
    {
      key: "plan",
      label: "2. Channel Plan",
      subtitle: "Review & approve mix",
      unlocked: status !== "NEW",
      completed: status === "PLAN_APPROVED" || status === "LAUNCHED",
    },
    {
      key: "assets",
      label: "3. Assets & Checks",
      subtitle: "Edit, validate & approve",
      unlocked: status === "PLAN_APPROVED" || status === "LAUNCHED",
      completed: status === "LAUNCHED" || (status === "PLAN_APPROVED" && allAssetsApproved),
    },
    {
      key: "launch",
      label: "4. Launch",
      subtitle: status === "LAUNCHED" ? "Live (simulated)" : "Confirm & go live",
      unlocked: status === "PLAN_APPROVED" || status === "LAUNCHED",
      completed: status === "LAUNCHED",
    },
  ];

  return (
    <div className="card-surface p-2 sm:p-2.5">
      <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-4">
        {steps.map((step) => {
          const isCurrent = currentStep === step.key;
          return (
            <button
              key={step.key}
              type="button"
              disabled={!step.unlocked}
              onClick={() => onSelectStep(step.key)}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                isCurrent
                  ? "bg-indigo-50 ring-1 ring-indigo-200"
                  : step.unlocked
                  ? "hover:bg-slate-50"
                  : "cursor-not-allowed opacity-50"
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  step.completed
                    ? "bg-emerald-600 text-white"
                    : isCurrent
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {step.completed ? <Check className="h-4 w-4" /> : step.label[0]}
              </span>
              <span className="min-w-0">
                <span
                  className={`block truncate text-xs font-semibold sm:text-sm ${
                    isCurrent ? "text-indigo-950" : "text-slate-900"
                  }`}
                >
                  {step.label}
                </span>
                <span className="block truncate text-[11px] text-slate-500">
                  {step.subtitle}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
