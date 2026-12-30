"use client";

import { useState } from "react";
import { Save, SlidersHorizontal, X } from "lucide-react";
import { CHANNELS } from "@/lib/config";
import type { ChannelCprConfig, ChannelKey } from "@/types/domain";

interface CprSettingsModalProps {
  cprConfig: ChannelCprConfig;
  saving?: boolean;
  onClose: () => void;
  onSave: (next: ChannelCprConfig) => Promise<void>;
}

export function CprSettingsModal({
  cprConfig,
  saving = false,
  onClose,
  onSave,
}: CprSettingsModalProps) {
  const [draft, setDraft] = useState<ChannelCprConfig>({ ...cprConfig });
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    for (const ch of CHANNELS) {
      const val = draft[ch.key];
      if (!Number.isFinite(val) || val < 1 || val > 5000) {
        setError(`Enter a valid CPR between $1 and $5,000 for ${ch.shortLabel}.`);
        return;
      }
    }
    setError(null);
    await onSave(draft);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
      <form onSubmit={handleSubmit} className="card-surface w-full max-w-lg shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Channel Cost-Per-Registration (CPR)
              </h2>
              <p className="text-xs text-slate-500">
                Used to compute: Estimated Registrations = Channel Budget ÷ CPR
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 p-6">
          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </p>
          )}

          {CHANNELS.map((ch) => (
            <div
              key={ch.key}
              className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 px-4 py-3"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: ch.color }}
                />
                <div>
                  <p className="text-sm font-semibold text-slate-900">{ch.shortLabel}</p>
                  <p className="text-[11px] text-slate-500">{ch.category}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-semibold text-slate-500">$</span>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  step={1}
                  className="input-field !w-24 !py-1.5 text-right font-semibold"
                  value={draft[ch.key as ChannelKey]}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      [ch.key]: Number(e.target.value),
                    }))
                  }
                />
              </div>
            </div>
          ))}

          <p className="text-[11px] text-slate-500">
            Saving updates the persistent CPR configuration and recalculates estimated
            registrations across all non-launched campaigns. Changes are recorded in the audit log.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save CPR Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
