"use client";

import { Calendar, CheckCircle2, Globe, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { CHANNEL_MAP, INSTITUTION_NAME } from "@/lib/config";
import { formatEventDate, formatEventTime } from "@/lib/format";
import type {
  AdCopyContent,
  CampaignAsset,
  EventBrief,
  GoogleSearchCopyContent,
  LandingPageContent,
  RegistrationFormContent,
  SocialOrGenericAdCopyContent,
} from "@/types/domain";

interface AssetPreviewProps {
  asset: CampaignAsset;
  brief: EventBrief;
}

export function AssetPreview({ asset, brief }: AssetPreviewProps) {
  if (asset.type === "ad_copy") {
    const content = asset.content as AdCopyContent;
    if (content.channel === "google_search") {
      return <GoogleSearchPreview content={content} />;
    }
    if (content.channel === "email") {
      return <EmailPreview content={content} />;
    }
    return <SocialAdPreview content={content} />;
  }

  if (asset.type === "landing_page") {
    return <LandingPagePreview content={asset.content as LandingPageContent} brief={brief} />;
  }

  return <RegistrationFormPreview content={asset.content as RegistrationFormContent} />;
}

function GoogleSearchPreview({ content }: { content: GoogleSearchCopyContent }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
        <span className="font-semibold text-slate-700">Google Search SERP Preview</span>
        <span className="rounded-md bg-teal-50 px-2 py-0.5 font-medium text-teal-700">
          Responsive Search Ad
        </span>
      </div>

      <div className="rounded-xl border border-slate-200/80 bg-[#fefefe] p-4 shadow-sm">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-bold text-slate-900">Sponsored</span>
          <span className="text-slate-300">·</span>
          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-900 text-[9px] font-bold text-white">
            CU
          </div>
          <div>
            <p className="font-medium text-slate-800">{INSTITUTION_NAME}</p>
            <p className="text-[11px] text-slate-500">
              admissions.connected.example.edu/{content.displayPath || "events"}
            </p>
          </div>
        </div>
        <h4 className="mt-2 text-lg font-medium leading-snug text-[#1a0dab]">
          {content.headlines.filter(Boolean).join(" | ")}
        </h4>
        <p className="mt-1 text-sm leading-relaxed text-[#4d5156]">
          {content.descriptions.filter(Boolean).join(" ")}
        </p>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <div className="rounded-lg bg-slate-50 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Headline Lengths (Max 30)
          </p>
          <ul className="mt-1.5 space-y-1">
            {content.headlines.map((h, idx) => {
              const len = h.trim().length;
              const over = len > 30;
              return (
                <li key={idx} className="flex items-center justify-between text-xs">
                  <span className="truncate pr-2 text-slate-700">H{idx + 1}: {h || "(empty)"}</span>
                  <span
                    className={`shrink-0 font-mono font-semibold ${
                      over ? "text-rose-600" : "text-emerald-700"
                    }`}
                  >
                    {len}/30
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="rounded-lg bg-slate-50 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Description Lengths (Max 90)
          </p>
          <ul className="mt-1.5 space-y-1">
            {content.descriptions.map((d, idx) => {
              const len = d.trim().length;
              const over = len > 90;
              return (
                <li key={idx} className="flex items-center justify-between text-xs">
                  <span className="truncate pr-2 text-slate-700">D{idx + 1}: {d || "(empty)"}</span>
                  <span
                    className={`shrink-0 font-mono font-semibold ${
                      over ? "text-rose-600" : "text-emerald-700"
                    }`}
                  >
                    {len}/90
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

function EmailPreview({ content }: { content: SocialOrGenericAdCopyContent }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs">
        <div className="flex items-center gap-2 text-slate-500">
          <Mail className="h-3.5 w-3.5 text-emerald-600" />
          <span className="font-semibold text-slate-700">Email Campaign Preview</span>
        </div>
        <div className="mt-2 space-y-1 text-slate-700">
          <p>
            <span className="font-semibold text-slate-500">From:</span> {INSTITUTION_NAME}{" "}
            Admissions &lt;admissions@example.edu&gt;
          </p>
          <p>
            <span className="font-semibold text-slate-500">Subject:</span>{" "}
            <span className="font-semibold text-slate-900">{content.subjectLine}</span>
          </p>
          {content.preheader && (
            <p>
              <span className="font-semibold text-slate-500">Preheader:</span>{" "}
              <span className="text-slate-500">{content.preheader}</span>
            </p>
          )}
        </div>
      </div>
      <div className="p-5">
        <div className="rounded-xl border border-slate-200 p-5">
          <div className="mb-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">
            <Sparkles className="h-3.5 w-3.5 text-indigo-300" />
            {INSTITUTION_NAME}
          </div>
          <h4 className="text-lg font-bold text-slate-900">{content.headline}</h4>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
            {content.body}
          </p>
          <div className="mt-5">
            <span className="inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
              {content.cta}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function SocialAdPreview({ content }: { content: SocialOrGenericAdCopyContent }) {
  const meta = CHANNEL_MAP[content.channel];
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
        <span className="font-semibold text-slate-700">{meta.label} Feed Preview</span>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
          {meta.category}
        </span>
      </div>

      <div className="mx-auto max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 p-4 pb-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold text-white"
            style={{ backgroundColor: meta.color }}
          >
            CU
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">{INSTITUTION_NAME}</p>
            <p className="text-[11px] text-slate-500">
              {content.channel === "organic_social" ? "Just now · Public" : "Sponsored · Higher Ed"}
            </p>
          </div>
        </div>
        <p className="whitespace-pre-line px-4 pb-3 text-sm leading-relaxed text-slate-800">
          {content.body}
        </p>
        <div
          className="px-4 py-5 text-white"
          style={{
            background: `linear-gradient(135deg, #0f1f3d 0%, ${meta.color} 100%)`,
          }}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-white/75">
            {INSTITUTION_NAME} Event
          </p>
          <p className="mt-1 text-base font-bold leading-snug">{content.headline}</p>
          {content.visualBrief && (
            <p className="mt-2 text-[11px] text-white/80">Creative brief: {content.visualBrief}</p>
          )}
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-3">
          <span className="text-xs text-slate-500">admissions.connected.example.edu</span>
          <span className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">
            {content.cta}
          </span>
        </div>
      </div>
    </div>
  );
}

function LandingPagePreview({
  content,
  brief,
}: {
  content: LandingPageContent;
  brief: EventBrief;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <Globe className="h-3.5 w-3.5 text-indigo-600" />
          <span className="font-mono text-[11px]">
            https://admissions.connected.example.edu/events/register
          </span>
        </div>
        <span className="font-semibold text-slate-600">Landing Page Preview</span>
      </div>

      <div className="bg-gradient-to-br from-[#0f1f3d] via-[#1a2e5a] to-[#3b49df] px-6 py-8 text-white">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur">
          <Calendar className="h-3.5 w-3.5" />
          {formatEventDate(brief.eventDate)} · {formatEventTime(brief.eventTime)}
        </span>
        <h3 className="mt-4 max-w-2xl text-2xl font-bold leading-tight">{content.headline}</h3>
        <p className="mt-2 max-w-2xl text-sm text-indigo-100">{content.subheadline}</p>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-200">
          {content.heroDescription}
        </p>
        <div className="mt-5">
          <span className="inline-flex rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-indigo-900 shadow">
            {content.ctaText}
          </span>
        </div>
      </div>

      <div className="p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          What You&apos;ll Cover
        </p>
        <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
          {content.highlights.map((h, i) => (
            <li
              key={i}
              className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs text-slate-700"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{h}</span>
            </li>
          ))}
        </ul>

        <p className="mt-4 text-xs font-medium text-slate-600">{content.eventDetailsNote}</p>
        <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
          {content.disclaimer}
        </p>
      </div>
    </div>
  );
}

function RegistrationFormPreview({ content }: { content: RegistrationFormContent }) {
  const enabledFields = content.fields.filter((f) => f.enabled);
  const hasConsent = enabledFields.some((f) => f.type === "consent");

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700">Registration Form Preview</span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            hasConsent
              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
              : "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {hasConsent ? "Email Consent Field Present" : "Missing Email Consent Field"}
        </span>
      </div>

      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-slate-50/50 p-5">
        <h4 className="text-base font-bold text-slate-900">{content.title}</h4>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">{content.description}</p>

        <div className="mt-4 space-y-3">
          {enabledFields.map((field) => {
            if (field.type === "consent") {
              return (
                <label
                  key={field.id}
                  className="flex items-start gap-2.5 rounded-lg border border-indigo-200 bg-indigo-50/60 p-3 text-xs text-slate-700"
                >
                  <input type="checkbox" disabled className="mt-0.5 h-4 w-4 rounded" />
                  <span>
                    <span className="font-semibold text-slate-900">
                      {field.label} {field.required && <span className="text-rose-600">*</span>}
                    </span>
                    <span className="mt-0.5 block leading-relaxed text-slate-600">
                      {field.consentText}
                    </span>
                  </span>
                </label>
              );
            }
            return (
              <div key={field.id}>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {field.label} {field.required && <span className="text-rose-600">*</span>}
                </label>
                {field.type === "select" ? (
                  <select disabled className="input-field !bg-white/90 !py-2 !text-xs">
                    <option>Select an option...</option>
                    {(field.options ?? []).map((opt) => (
                      <option key={opt}>{opt}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={field.type}
                    disabled
                    placeholder={field.placeholder}
                    className="input-field !bg-white/90 !py-2 !text-xs"
                  />
                )}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          disabled
          className="btn-primary mt-5 w-full !cursor-default !opacity-95"
        >
          {content.submitLabel}
        </button>
        <p className="mt-3 text-center text-[11px] text-slate-500">
          On submit: “{content.confirmationMessage}”
        </p>
      </div>
    </div>
  );
}
