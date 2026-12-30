"use client";

import { useState } from "react";
import { ArrowRight, Bot, Send, Sparkles, X } from "lucide-react";
import { formatCurrency, formatEventDate, formatEventTime } from "@/lib/format";
import type { EventBrief, ParsedChatBrief } from "@/types/domain";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  parsed?: ParsedChatBrief;
}

interface ChatPlannerPanelProps {
  open: boolean;
  onClose: () => void;
  onUseDraftInForm: (draft: Partial<EventBrief>) => void;
  onCreateCampaignFromDraft: (brief: EventBrief) => Promise<void>;
}

const EXAMPLE_PROMPTS = [
  "Plan a webinar for the Online MBA on Jan 14 with $4,000.",
  "Create a virtual open house for MS in Cybersecurity on Feb 20 at 6pm with $3,000 and goal of 110 registrations.",
  "Plan an info session for RN to BSN targeting working nurses with $2,500 budget.",
];

export function ChatPlannerPanel({
  open,
  onClose,
  onUseDraftInForm,
  onCreateCampaignFromDraft,
}: ChatPlannerPanelProps) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [creatingId, setCreatingId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Describe the Connected University event you want to promote. I'll draft a structured event brief that routes through the exact same recommendations, validation rules, and approval gates — I never bypass human confirmation.",
    },
  ]);

  if (!open) return null;

  async function submitMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = (await res.json()) as { parsed?: ParsedChatBrief; error?: string };
      if (!res.ok || !data.parsed) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: "assistant",
            text: data.error || "Could not parse your request. Try including a program, event type, date, and budget.",
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.parsed!.suggestedSummary,
          parsed: data.parsed,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text: "Network error reaching the planning assistant.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function isCompleteBrief(b: Partial<EventBrief>): b is EventBrief {
    return Boolean(
      b.eventType &&
        b.program &&
        b.eventTitle &&
        b.eventDate &&
        b.eventTime &&
        b.targetAudience &&
        typeof b.registrationGoal === "number" &&
        typeof b.paidCampaignBudget === "number"
    );
  }

  return (
    <div className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-4 text-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/30 text-indigo-200">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">AI Planning Assistant</h3>
            <p className="text-[11px] text-slate-300">
              Chat-to-brief · Requires confirmation before approvals
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          aria-label="Close chat panel"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
          >
            <div
              className={`max-w-[92%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                msg.role === "user"
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-800"
              }`}
            >
              <p>{msg.text}</p>

              {msg.parsed && (
                <div className="mt-3 rounded-xl border border-indigo-200 bg-white p-3 text-slate-800">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1 text-[11px] font-bold text-indigo-700">
                      <Sparkles className="h-3.5 w-3.5" />
                      Extracted Event Brief Draft
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                      {msg.parsed.generatorProvider}
                    </span>
                  </div>
                  <dl className="space-y-1 text-[11px]">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Event Type:</dt>
                      <dd className="font-semibold">{msg.parsed.brief.eventType || "—"}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Program:</dt>
                      <dd className="font-semibold">{msg.parsed.brief.program || "—"}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Date & Time:</dt>
                      <dd className="font-semibold">
                        {msg.parsed.brief.eventDate
                          ? `${formatEventDate(msg.parsed.brief.eventDate)} · ${formatEventTime(
                              msg.parsed.brief.eventTime || "18:30"
                            )}`
                          : "—"}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Paid Budget:</dt>
                      <dd className="font-semibold">
                        {msg.parsed.brief.paidCampaignBudget !== undefined
                          ? formatCurrency(msg.parsed.brief.paidCampaignBudget)
                          : "—"}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Goal:</dt>
                      <dd className="font-semibold">
                        {msg.parsed.brief.registrationGoal ?? "—"} regs
                      </dd>
                    </div>
                  </dl>

                  {msg.parsed.confidenceNotes.length > 0 && (
                    <ul className="mt-2 space-y-0.5 border-t border-slate-100 pt-2 text-[10px] text-slate-500">
                      {msg.parsed.confidenceNotes.map((n, idx) => (
                        <li key={idx}>• {n}</li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-3 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onUseDraftInForm(msg.parsed!.brief);
                        onClose();
                      }}
                      className="btn-secondary !w-full !py-1.5 !text-xs"
                    >
                      Load into Brief Form
                    </button>
                    {isCompleteBrief(msg.parsed.brief) && (
                      <button
                        type="button"
                        disabled={creatingId === msg.id}
                        onClick={async () => {
                          setCreatingId(msg.id);
                          try {
                            await onCreateCampaignFromDraft(msg.parsed!.brief as EventBrief);
                            onClose();
                          } finally {
                            setCreatingId(null);
                          }
                        }}
                        className="btn-primary !w-full !py-1.5 !text-xs"
                      >
                        {creatingId === msg.id
                          ? "Creating Plan..."
                          : "Confirm & Generate Plan"}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
            Parsing event request...
          </div>
        )}
      </div>

      {/* Quick Prompts */}
      <div className="border-t border-slate-100 bg-slate-50 px-4 py-2.5">
        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Try an example
        </p>
        <div className="flex flex-col gap-1.5">
          {EXAMPLE_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => submitMessage(p)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50"
            >
              “{p}”
            </button>
          ))}
        </div>
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitMessage(input);
        }}
        className="flex items-center gap-2 border-t border-slate-200 p-3"
      >
        <input
          type="text"
          className="input-field !text-xs"
          placeholder="e.g. Plan a webinar for the Online MBA on Jan 14 with $4,000"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="btn-primary !px-3 !py-2"
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
