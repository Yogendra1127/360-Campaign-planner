"use client";

import { useEffect, useState } from "react";
import { Calendar, Clock, DollarSign, Sparkles, Target, Users } from "lucide-react";
import { EVENT_TYPES, INSTITUTION_NAME, PROGRAMS } from "@/lib/config";
import { ValidationBanner } from "@/components/ValidationBanner";
import type { EventBrief, ValidationIssue } from "@/types/domain";

interface EventBriefFormProps {
  initialBrief?: Partial<EventBrief> | null;
  mode: "create" | "edit";
  disabled?: boolean;
  submitting?: boolean;
  serverIssues?: ValidationIssue[];
  onSubmit: (brief: EventBrief) => Promise<void> | void;
  onOpenChat?: () => void;
}

function getDefaultDate(): string {
  const d = new Date(Date.now() + 21 * 86400000);
  return d.toISOString().slice(0, 10);
}

export function EventBriefForm({
  initialBrief,
  mode,
  disabled = false,
  submitting = false,
  serverIssues = [],
  onSubmit,
  onOpenChat,
}: EventBriefFormProps) {
  const [eventType, setEventType] = useState(initialBrief?.eventType || "Webinar");
  const [program, setProgram] = useState(initialBrief?.program || "Online MBA");
  const [eventTitle, setEventTitle] = useState(initialBrief?.eventTitle || "");
  const [eventDate, setEventDate] = useState(initialBrief?.eventDate || getDefaultDate());
  const [eventTime, setEventTime] = useState(initialBrief?.eventTime || "18:30");
  const [targetAudience, setTargetAudience] = useState(
    initialBrief?.targetAudience ||
      "Working professionals seeking career advancement and flexible graduate study"
  );
  const [registrationGoal, setRegistrationGoal] = useState(
    String(initialBrief?.registrationGoal ?? 120)
  );
  const [paidCampaignBudget, setPaidCampaignBudget] = useState(
    String(initialBrief?.paidCampaignBudget ?? 4000)
  );
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialBrief) {
      if (initialBrief.eventType !== undefined) setEventType(initialBrief.eventType);
      if (initialBrief.program !== undefined) setProgram(initialBrief.program);
      if (initialBrief.eventTitle !== undefined) setEventTitle(initialBrief.eventTitle);
      if (initialBrief.eventDate !== undefined) setEventDate(initialBrief.eventDate);
      if (initialBrief.eventTime !== undefined) setEventTime(initialBrief.eventTime);
      if (initialBrief.targetAudience !== undefined)
        setTargetAudience(initialBrief.targetAudience);
      if (initialBrief.registrationGoal !== undefined)
        setRegistrationGoal(String(initialBrief.registrationGoal));
      if (initialBrief.paidCampaignBudget !== undefined)
        setPaidCampaignBudget(String(initialBrief.paidCampaignBudget));
      setClientErrors({});
    }
  }, [initialBrief]);

  function applySamplePreset() {
    setEventType("Webinar");
    setProgram("Online MBA");
    setEventTitle("Online MBA Career Outcomes & Curriculum Webinar");
    setEventDate(getDefaultDate());
    setEventTime("19:00");
    setTargetAudience("Mid-career managers and professionals exploring a flexible MBA");
    setRegistrationGoal("140");
    setPaidCampaignBudget("4000");
    setClientErrors({});
  }

  function validateClient(): EventBrief | null {
    const errs: Record<string, string> = {};
    if (!eventType.trim()) errs.eventType = "Event type is required.";
    if (!program.trim()) errs.program = "Program is required.";
    if (eventTitle.trim().length < 5)
      errs.eventTitle = "Event title must be at least 5 characters.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate))
      errs.eventDate = "Please pick a valid date (YYYY-MM-DD).";
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(eventTime))
      errs.eventTime = "Please pick a valid time.";
    if (targetAudience.trim().length < 5)
      errs.targetAudience = "Describe your target audience (at least 5 characters).";

    const goalNum = Number(registrationGoal);
    if (!Number.isInteger(goalNum) || goalNum < 10 || goalNum > 50000) {
      errs.registrationGoal = "Enter a whole number between 10 and 50,000.";
    }

    const budgetNum = Number(paidCampaignBudget);
    if (!Number.isFinite(budgetNum) || budgetNum < 0 || budgetNum > 1000000) {
      errs.paidCampaignBudget = "Enter a budget between $0 and $1,000,000.";
    }

    setClientErrors(errs);
    if (Object.keys(errs).length > 0) return null;

    return {
      eventType: eventType.trim(),
      program: program.trim(),
      eventTitle: eventTitle.trim(),
      eventDate,
      eventTime,
      targetAudience: targetAudience.trim(),
      registrationGoal: goalNum,
      paidCampaignBudget: budgetNum,
    };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validBrief = validateClient();
    if (!validBrief) return;
    await onSubmit(validBrief);
  }

  return (
    <form onSubmit={handleSubmit} className="card-surface overflow-hidden">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {mode === "create" ? "Create Event Brief" : "Event Brief Details"}
          </h2>
          <p className="text-xs text-slate-500">
            {INSTITUTION_NAME} · Define event parameters to generate 4–6 tailored channel
            recommendations.
          </p>
        </div>
        {!disabled && (
          <div className="flex flex-wrap items-center gap-2">
            {onOpenChat && (
              <button
                type="button"
                onClick={onOpenChat}
                className="btn-secondary !py-1.5 !text-xs"
              >
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                Draft via Chat
              </button>
            )}
            <button
              type="button"
              onClick={applySamplePreset}
              className="btn-secondary !py-1.5 !text-xs"
            >
              Fill Sample Brief
            </button>
          </div>
        )}
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        {serverIssues.length > 0 && (
          <ValidationBanner title="Event Brief Validation Errors" issues={serverIssues} />
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="eventType" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Event Type *
            </label>
            <select
              id="eventType"
              className="input-field"
              value={eventType}
              disabled={disabled || submitting}
              onChange={(e) => setEventType(e.target.value)}
            >
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            {clientErrors.eventType && (
              <p className="mt-1 text-xs text-rose-600">{clientErrors.eventType}</p>
            )}
          </div>

          <div>
            <label htmlFor="program" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Program *
            </label>
            <input
              id="program"
              list="connected-programs"
              className="input-field"
              value={program}
              disabled={disabled || submitting}
              onChange={(e) => setProgram(e.target.value)}
              placeholder="e.g., Online MBA"
            />
            <datalist id="connected-programs">
              {PROGRAMS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
            {clientErrors.program && (
              <p className="mt-1 text-xs text-rose-600">{clientErrors.program}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="eventTitle" className="mb-1.5 block text-xs font-semibold text-slate-700">
            Event Title *
          </label>
          <input
            id="eventTitle"
            type="text"
            className="input-field"
            value={eventTitle}
            disabled={disabled || submitting}
            onChange={(e) => setEventTitle(e.target.value)}
            placeholder="e.g., Online MBA Live Info Session & Faculty Q&A"
          />
          {clientErrors.eventTitle && (
            <p className="mt-1 text-xs text-rose-600">{clientErrors.eventTitle}</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="eventDate" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              Event Date *
            </label>
            <input
              id="eventDate"
              type="date"
              className="input-field"
              value={eventDate}
              disabled={disabled || submitting}
              onChange={(e) => setEventDate(e.target.value)}
            />
            {clientErrors.eventDate && (
              <p className="mt-1 text-xs text-rose-600">{clientErrors.eventDate}</p>
            )}
          </div>

          <div>
            <label htmlFor="eventTime" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              Event Time (ET) *
            </label>
            <input
              id="eventTime"
              type="time"
              className="input-field"
              value={eventTime}
              disabled={disabled || submitting}
              onChange={(e) => setEventTime(e.target.value)}
            />
            {clientErrors.eventTime && (
              <p className="mt-1 text-xs text-rose-600">{clientErrors.eventTime}</p>
            )}
          </div>

          <div>
            <label htmlFor="registrationGoal" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Target className="h-3.5 w-3.5 text-slate-400" />
              Registration Goal *
            </label>
            <input
              id="registrationGoal"
              type="number"
              min={10}
              max={50000}
              step={1}
              className="input-field"
              value={registrationGoal}
              disabled={disabled || submitting}
              onChange={(e) => setRegistrationGoal(e.target.value)}
            />
            {clientErrors.registrationGoal && (
              <p className="mt-1 text-xs text-rose-600">{clientErrors.registrationGoal}</p>
            )}
          </div>

          <div>
            <label htmlFor="paidCampaignBudget" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <DollarSign className="h-3.5 w-3.5 text-slate-400" />
              Paid Budget (USD) *
            </label>
            <input
              id="paidCampaignBudget"
              type="number"
              min={0}
              max={1000000}
              step={50}
              className="input-field"
              value={paidCampaignBudget}
              disabled={disabled || submitting}
              onChange={(e) => setPaidCampaignBudget(e.target.value)}
            />
            {clientErrors.paidCampaignBudget && (
              <p className="mt-1 text-xs text-rose-600">{clientErrors.paidCampaignBudget}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="targetAudience" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            Target Audience *
          </label>
          <textarea
            id="targetAudience"
            rows={2}
            className="input-field resize-y"
            value={targetAudience}
            disabled={disabled || submitting}
            onChange={(e) => setTargetAudience(e.target.value)}
            placeholder="Describe who should attend (experience level, interests, location, goals)"
          />
          {clientErrors.targetAudience && (
            <p className="mt-1 text-xs text-rose-600">{clientErrors.targetAudience}</p>
          )}
        </div>

        <div className="flex flex-col items-start justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-500">
            {disabled
              ? "This campaign has already launched; the event brief is locked."
              : "All values are validated on both the client and server before recommendations are generated."}
          </p>
          {!disabled && (
            <button type="submit" disabled={submitting} className="btn-primary shrink-0">
              <Sparkles className="h-4 w-4" />
              {submitting
                ? "Saving & Generating..."
                : mode === "create"
                ? "Generate Channel Plan"
                : "Save Brief Updates"}
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
