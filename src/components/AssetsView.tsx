"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Globe,
  Megaphone,
  RefreshCw,
  Rocket,
  ShieldCheck,
} from "lucide-react";
import { CHANNEL_MAP } from "@/lib/config";
import { formatTimestamp } from "@/lib/format";
import { AssetEditor } from "@/components/AssetEditor";
import { AssetPreview } from "@/components/AssetPreview";
import { ValidationBanner } from "@/components/ValidationBanner";
import type {
  AssetContent,
  CampaignAsset,
  CampaignRecord,
  ValidationIssue,
} from "@/types/domain";

interface AssetsViewProps {
  campaign: CampaignRecord;
  busyAssetId: string | null;
  onEditAsset: (
    assetId: string,
    content: AssetContent
  ) => Promise<{ ok: boolean; issues?: ValidationIssue[] }>;
  onRegenerateAsset: (assetId: string) => Promise<void>;
  onApproveAsset: (
    assetId: string
  ) => Promise<{ ok: boolean; issues?: ValidationIssue[]; error?: string }>;
  onOpenLaunch: () => void;
}

export function AssetsView({
  campaign,
  busyAssetId,
  onEditAsset,
  onRegenerateAsset,
  onApproveAsset,
  onOpenLaunch,
}: AssetsViewProps) {
  const [selectedAssetId, setSelectedAssetId] = useState<string>(
    campaign.assets[0]?.id ?? ""
  );
  const [editing, setEditing] = useState(false);
  const [draftContent, setDraftContent] = useState<AssetContent | null>(null);
  const [inlineIssues, setInlineIssues] = useState<ValidationIssue[]>([]);

  useEffect(() => {
    if (!campaign.assets.some((a) => a.id === selectedAssetId)) {
      setSelectedAssetId(campaign.assets[0]?.id ?? "");
      setEditing(false);
      setDraftContent(null);
      setInlineIssues([]);
    }
  }, [campaign.assets, selectedAssetId]);

  const activeAsset: CampaignAsset | undefined = campaign.assets.find(
    (a) => a.id === selectedAssetId
  );

  const isLaunched = campaign.status === "LAUNCHED";
  const approvedCount = campaign.assets.filter((a) => a.status === "approved").length;
  const totalCount = campaign.assets.length;
  const allApproved = totalCount > 0 && approvedCount === totalCount;
  const allIssues = campaign.assets.flatMap((a) => a.validationIssues || []);

  function selectAsset(asset: CampaignAsset) {
    setSelectedAssetId(asset.id);
    setEditing(false);
    setDraftContent(null);
    setInlineIssues([]);
  }

  function startEditing() {
    if (!activeAsset) return;
    setDraftContent(JSON.parse(JSON.stringify(activeAsset.content)) as AssetContent);
    setEditing(true);
    setInlineIssues([]);
  }

  async function handleSaveEdit() {
    if (!activeAsset || !draftContent) return;
    const res = await onEditAsset(activeAsset.id, draftContent);
    if (res.ok) {
      setEditing(false);
      setDraftContent(null);
      setInlineIssues(res.issues ?? []);
    }
  }

  async function handleApprove() {
    if (!activeAsset) return;
    const res = await onApproveAsset(activeAsset.id);
    if (!res.ok && res.issues) {
      setInlineIssues(res.issues);
    } else if (res.ok) {
      setInlineIssues([]);
    }
  }

  function assetIcon(asset: CampaignAsset) {
    if (asset.type === "landing_page") return <Globe className="h-4 w-4 text-indigo-600" />;
    if (asset.type === "registration_form")
      return <ClipboardList className="h-4 w-4 text-violet-600" />;
    const color = asset.channel ? CHANNEL_MAP[asset.channel].color : "#3b49df";
    return <Megaphone className="h-4 w-4" style={{ color }} />;
  }

  const displayedIssues =
    inlineIssues.length > 0 ? inlineIssues : activeAsset?.validationIssues ?? [];

  return (
    <div className="space-y-5">
      {/* Top Progress Strip */}
      <div className="card-surface flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:px-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Campaign Assets & Policy Checks
            </h2>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                allApproved
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                  : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {approvedCount} / {totalCount} Approved
            </span>
            {allIssues.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                <AlertTriangle className="h-3.5 w-3.5" />
                {allIssues.length} Policy Issue(s)
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Generated strictly for approved channels + 1 landing page + 1 registration form. Every
            asset must pass server-side checks and be approved before launch.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenLaunch}
          disabled={isLaunched}
          className={allApproved && !isLaunched ? "btn-success shrink-0" : "btn-secondary shrink-0"}
        >
          <Rocket className="h-4 w-4" />
          {isLaunched
            ? "Campaign Live"
            : allApproved
            ? "Proceed to Launch"
            : `Launch Gate (${approvedCount}/${totalCount})`}
        </button>
      </div>

      {/* Main Two-Column Asset Workspace */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Asset List */}
        <div className="lg:col-span-4">
          <div className="card-surface overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Required Assets ({totalCount})
            </div>
            <div className="divide-y divide-slate-100">
              {campaign.assets.map((asset) => {
                const isSelected = asset.id === activeAsset?.id;
                const issueCount = asset.validationIssues?.length ?? 0;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => selectAsset(asset)}
                    className={`flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition ${
                      isSelected ? "bg-indigo-50/80" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 shrink-0">{assetIcon(asset)}</span>
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-semibold ${
                            isSelected ? "text-indigo-950" : "text-slate-900"
                          }`}
                        >
                          {asset.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {asset.type === "ad_copy"
                            ? "Channel Ad Copy"
                            : asset.type === "landing_page"
                            ? "Event Landing Page"
                            : "Registration Form"}{" "}
                          · v{asset.variationIndex + 1}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {asset.status === "approved" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          Approved
                        </span>
                      ) : issueCount > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                          <AlertTriangle className="h-3 w-3" />
                          {issueCount} Blocked
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Draft
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Compliance Rules Reference Card */}
          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-xs">
            <p className="font-semibold text-slate-800">Server-Side Approval Rules</p>
            <ul className="mt-2 space-y-1.5 text-slate-600">
              <li>• Google Search headlines ≤ 30 characters</li>
              <li>• Google Search descriptions ≤ 90 characters</li>
              <li>• No promises of admission or guaranteed outcomes</li>
              <li>• Registration form must include an email-consent field</li>
            </ul>
          </div>
        </div>

        {/* Active Asset Review / Editor */}
        <div className="space-y-4 lg:col-span-8">
          {activeAsset ? (
            <div className="card-surface p-5">
              {/* Asset Toolbar */}
              <div className="mb-4 flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900">{activeAsset.name}</h3>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {activeAsset.generatorProvider === "llm" ? "LLM Provider" : "Template Engine"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {activeAsset.status === "approved" && activeAsset.approvedBy
                      ? `Approved by ${activeAsset.approvedBy.name} · ${formatTimestamp(
                          activeAsset.approvedAt || activeAsset.updatedAt
                        )}`
                      : `Last updated ${formatTimestamp(activeAsset.updatedAt)}`}
                  </p>
                </div>

                {!isLaunched && (
                  <div className="flex flex-wrap items-center gap-2">
                    {!editing && (
                      <button
                        type="button"
                        disabled={busyAssetId === activeAsset.id}
                        onClick={startEditing}
                        className="btn-secondary !py-1.5 !text-xs"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyAssetId === activeAsset.id}
                      onClick={async () => {
                        setEditing(false);
                        setDraftContent(null);
                        setInlineIssues([]);
                        await onRegenerateAsset(activeAsset.id);
                      }}
                      className="btn-secondary !py-1.5 !text-xs"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${
                          busyAssetId === activeAsset.id ? "animate-spin" : ""
                        }`}
                      />
                      Regenerate
                    </button>
                    <button
                      type="button"
                      disabled={busyAssetId === activeAsset.id || activeAsset.status === "approved" || editing}
                      onClick={handleApprove}
                      className="btn-success !py-1.5 !text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {activeAsset.status === "approved" ? "Approved" : "Validate & Approve"}
                    </button>
                  </div>
                )}
              </div>

              {/* Validation Error Banner (always visible if failing!) */}
              {displayedIssues.length > 0 && (
                <div className="mb-4">
                  <ValidationBanner issues={displayedIssues} />
                </div>
              )}

              {/* Editor or Preview */}
              {editing && draftContent ? (
                <AssetEditor
                  asset={activeAsset}
                  draftContent={draftContent}
                  onChange={setDraftContent}
                  onSave={handleSaveEdit}
                  onCancel={() => {
                    setEditing(false);
                    setDraftContent(null);
                  }}
                  saving={busyAssetId === activeAsset.id}
                  disabled={isLaunched}
                />
              ) : (
                <AssetPreview asset={activeAsset} brief={campaign.brief} />
              )}
            </div>
          ) : (
            <div className="card-surface p-10 text-center text-sm text-slate-500">
              No assets generated yet. Approve your campaign plan first.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
