"use client";

import { Plus, Save, Trash2 } from "lucide-react";
import { GOOGLE_DESCRIPTION_MAX, GOOGLE_HEADLINE_MAX } from "@/lib/config";
import type {
  AdCopyContent,
  AssetContent,
  CampaignAsset,
  FormFieldConfig,
  GoogleSearchCopyContent,
  LandingPageContent,
  RegistrationFormContent,
  SocialOrGenericAdCopyContent,
} from "@/types/domain";

interface AssetEditorProps {
  asset: CampaignAsset;
  draftContent: AssetContent;
  onChange: (next: AssetContent) => void;
  onSave: () => Promise<void>;
  onCancel: () => void;
  saving?: boolean;
  disabled?: boolean;
}

export function AssetEditor({
  asset,
  draftContent,
  onChange,
  onSave,
  onCancel,
  saving = false,
  disabled = false,
}: AssetEditorProps) {
  function renderCounter(len: number, max: number) {
    const over = len > max;
    return (
      <span
        className={`font-mono text-[11px] font-semibold ${
          over ? "text-rose-600" : len >= max - 3 ? "text-amber-600" : "text-slate-500"
        }`}
      >
        {len} / {max}
      </span>
    );
  }

  return (
    <div className="space-y-4 rounded-xl border border-indigo-200 bg-indigo-50/25 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-3">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">Editing: {asset.name}</h4>
          <p className="text-xs text-slate-500">
            Saving edits persists to the server and resets approval status to draft so checks can
            be re-run.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onCancel} className="btn-secondary !py-1.5 !text-xs">
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || disabled}
            onClick={onSave}
            className="btn-primary !py-1.5 !text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save Draft"}
          </button>
        </div>
      </div>

      {asset.type === "ad_copy" && (draftContent as AdCopyContent).channel === "google_search" && (
        <GoogleSearchFields
          content={draftContent as GoogleSearchCopyContent}
          onChange={onChange}
          renderCounter={renderCounter}
          disabled={disabled}
        />
      )}

      {asset.type === "ad_copy" && (draftContent as AdCopyContent).channel !== "google_search" && (
        <SocialOrEmailFields
          content={draftContent as SocialOrGenericAdCopyContent}
          onChange={onChange}
          disabled={disabled}
        />
      )}

      {asset.type === "landing_page" && (
        <LandingPageFields
          content={draftContent as LandingPageContent}
          onChange={onChange}
          disabled={disabled}
        />
      )}

      {asset.type === "registration_form" && (
        <RegistrationFormFields
          content={draftContent as RegistrationFormContent}
          onChange={onChange}
          disabled={disabled}
        />
      )}
    </div>
  );
}

function GoogleSearchFields({
  content,
  onChange,
  renderCounter,
  disabled,
}: {
  content: GoogleSearchCopyContent;
  onChange: (next: AssetContent) => void;
  renderCounter: (len: number, max: number) => React.ReactNode;
  disabled: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Headlines (Max {GOOGLE_HEADLINE_MAX} characters each)
        </p>
        {content.headlines.map((hl, idx) => {
          const over = hl.trim().length > GOOGLE_HEADLINE_MAX;
          return (
            <div key={idx}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <label className="font-medium text-slate-700">Headline {idx + 1}</label>
                {renderCounter(hl.trim().length, GOOGLE_HEADLINE_MAX)}
              </div>
              <input
                type="text"
                disabled={disabled}
                className={`input-field ${over ? "!border-rose-400 !ring-rose-200" : ""}`}
                value={hl}
                onChange={(e) => {
                  const next = [...content.headlines];
                  next[idx] = e.target.value;
                  onChange({ ...content, headlines: next });
                }}
              />
            </div>
          );
        })}
      </div>

      <div className="space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Descriptions (Max {GOOGLE_DESCRIPTION_MAX} characters each)
        </p>
        {content.descriptions.map((desc, idx) => {
          const over = desc.trim().length > GOOGLE_DESCRIPTION_MAX;
          return (
            <div key={idx}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <label className="font-medium text-slate-700">Description {idx + 1}</label>
                {renderCounter(desc.trim().length, GOOGLE_DESCRIPTION_MAX)}
              </div>
              <textarea
                rows={2}
                disabled={disabled}
                className={`input-field ${over ? "!border-rose-400 !ring-rose-200" : ""}`}
                value={desc}
                onChange={(e) => {
                  const next = [...content.descriptions];
                  next[idx] = e.target.value;
                  onChange({ ...content, descriptions: next });
                }}
              />
            </div>
          );
        })}
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Display Path</label>
        <input
          type="text"
          disabled={disabled}
          className="input-field"
          value={content.displayPath}
          onChange={(e) => onChange({ ...content, displayPath: e.target.value })}
        />
      </div>
    </div>
  );
}

function SocialOrEmailFields({
  content,
  onChange,
  disabled,
}: {
  content: SocialOrGenericAdCopyContent;
  onChange: (next: AssetContent) => void;
  disabled: boolean;
}) {
  return (
    <div className="space-y-3.5">
      {content.channel === "email" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Subject Line</label>
            <input
              type="text"
              disabled={disabled}
              className="input-field"
              value={content.subjectLine ?? ""}
              onChange={(e) => onChange({ ...content, subjectLine: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Preheader</label>
            <input
              type="text"
              disabled={disabled}
              className="input-field"
              value={content.preheader ?? ""}
              onChange={(e) => onChange({ ...content, preheader: e.target.value })}
            />
          </div>
        </div>
      )}

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">Headline</label>
        <input
          type="text"
          disabled={disabled}
          className="input-field"
          value={content.headline}
          onChange={(e) => onChange({ ...content, headline: e.target.value })}
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">Body Copy</label>
        <textarea
          rows={content.channel === "email" ? 7 : 4}
          disabled={disabled}
          className="input-field resize-y"
          value={content.body}
          onChange={(e) => onChange({ ...content, body: e.target.value })}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Call to Action (CTA)
          </label>
          <input
            type="text"
            disabled={disabled}
            className="input-field"
            value={content.cta}
            onChange={(e) => onChange({ ...content, cta: e.target.value })}
          />
        </div>
        {content.channel !== "email" && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Visual / Creative Direction
            </label>
            <input
              type="text"
              disabled={disabled}
              className="input-field"
              value={content.visualBrief ?? ""}
              onChange={(e) => onChange({ ...content, visualBrief: e.target.value })}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function LandingPageFields({
  content,
  onChange,
  disabled,
}: {
  content: LandingPageContent;
  onChange: (next: AssetContent) => void;
  disabled: boolean;
}) {
  return (
    <div className="space-y-3.5">
      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">Headline</label>
        <input
          type="text"
          disabled={disabled}
          className="input-field"
          value={content.headline}
          onChange={(e) => onChange({ ...content, headline: e.target.value })}
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">Subheadline</label>
        <input
          type="text"
          disabled={disabled}
          className="input-field"
          value={content.subheadline}
          onChange={(e) => onChange({ ...content, subheadline: e.target.value })}
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">Hero Description</label>
        <textarea
          rows={3}
          disabled={disabled}
          className="input-field resize-y"
          value={content.heroDescription}
          onChange={(e) => onChange({ ...content, heroDescription: e.target.value })}
        />
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-700">Event Highlights</label>
          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              onChange({ ...content, highlights: [...content.highlights, ""] })
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
          >
            <Plus className="h-3.5 w-3.5" /> Add bullet
          </button>
        </div>
        <div className="space-y-2">
          {content.highlights.map((h, i) => (
            <div key={i} className="flex gap-2">
              <input
                type="text"
                disabled={disabled}
                className="input-field"
                value={h}
                onChange={(e) => {
                  const next = [...content.highlights];
                  next[i] = e.target.value;
                  onChange({ ...content, highlights: next });
                }}
              />
              {content.highlights.length > 1 && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onChange({
                      ...content,
                      highlights: content.highlights.filter((_, idx) => idx !== i),
                    })
                  }
                  className="rounded-lg border border-slate-200 px-2.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                  aria-label="Remove highlight"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">CTA Button Text</label>
          <input
            type="text"
            disabled={disabled}
            className="input-field"
            value={content.ctaText}
            onChange={(e) => onChange({ ...content, ctaText: e.target.value })}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Event Details Note
          </label>
          <input
            type="text"
            disabled={disabled}
            className="input-field"
            value={content.eventDetailsNote}
            onChange={(e) => onChange({ ...content, eventDetailsNote: e.target.value })}
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">
          Admissions Disclaimer
        </label>
        <textarea
          rows={2}
          disabled={disabled}
          className="input-field resize-y"
          value={content.disclaimer}
          onChange={(e) => onChange({ ...content, disclaimer: e.target.value })}
        />
      </div>
    </div>
  );
}

function RegistrationFormFields({
  content,
  onChange,
  disabled,
}: {
  content: RegistrationFormContent;
  onChange: (next: AssetContent) => void;
  disabled: boolean;
}) {
  function updateField(id: string, patch: Partial<FormFieldConfig>) {
    onChange({
      ...content,
      fields: content.fields.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Form Title</label>
          <input
            type="text"
            disabled={disabled}
            className="input-field"
            value={content.title}
            onChange={(e) => onChange({ ...content, title: e.target.value })}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Submit Button Label
          </label>
          <input
            type="text"
            disabled={disabled}
            className="input-field"
            value={content.submitLabel}
            onChange={(e) => onChange({ ...content, submitLabel: e.target.value })}
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">Form Description</label>
        <textarea
          rows={2}
          disabled={disabled}
          className="input-field"
          value={content.description}
          onChange={(e) => onChange({ ...content, description: e.target.value })}
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">
          Confirmation Message
        </label>
        <input
          type="text"
          disabled={disabled}
          className="input-field"
          value={content.confirmationMessage}
          onChange={(e) => onChange({ ...content, confirmationMessage: e.target.value })}
        />
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Form Fields & Email Consent Requirement
        </p>
        <div className="space-y-2.5">
          {content.fields.map((field) => {
            const isConsent = field.type === "consent";
            return (
              <div
                key={field.id}
                className={`rounded-lg border p-3 ${
                  isConsent
                    ? field.enabled
                      ? "border-emerald-200 bg-emerald-50/50"
                      : "border-rose-300 bg-rose-50/70"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <input
                      type="checkbox"
                      checked={field.enabled}
                      disabled={disabled}
                      onChange={(e) => updateField(field.id, { enabled: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    {field.label}
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500">
                      {field.type}
                    </span>
                    {isConsent && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          field.enabled
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {field.enabled ? "Required for Approval" : "MISSING — Approval Blocked"}
                      </span>
                    )}
                  </label>

                  <label className="flex items-center gap-1.5 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={field.required}
                      disabled={disabled || !field.enabled}
                      onChange={(e) => updateField(field.id, { required: e.target.checked })}
                      className="h-3.5 w-3.5 rounded"
                    />
                    Required
                  </label>
                </div>

                {isConsent && field.enabled && (
                  <div className="mt-2">
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Consent Copy
                    </label>
                    <textarea
                      rows={2}
                      disabled={disabled}
                      className="input-field !text-xs"
                      value={field.consentText ?? ""}
                      onChange={(e) => updateField(field.id, { consentText: e.target.value })}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
