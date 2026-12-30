"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Bot,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Cpu,
  GraduationCap,
  Lock,
  LogOut,
  Plus,
  Radio,
  Rocket,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserCircle2,
  X,
} from "lucide-react";
import {
  APP_TITLE,
  DEFAULT_CPR_CONFIG,
  INSTITUTION_NAME,
  PLATFORM_NAME,
} from "@/lib/config";
import { formatCurrency, formatEventDate, formatEventTime } from "@/lib/format";
import { AccessRestricted } from "@/components/AccessRestricted";
import { AssetsView } from "@/components/AssetsView";
import { AuditLogView } from "@/components/AuditLogView";
import { ChatPlannerPanel } from "@/components/ChatPlannerPanel";
import { CprSettingsModal } from "@/components/CprSettingsModal";
import { EventBriefForm } from "@/components/EventBriefForm";
import { LaunchModal } from "@/components/LaunchModal";
import { LiveCampaignsView } from "@/components/LiveCampaignsView";
import { RecommendationsView } from "@/components/RecommendationsView";
import { type PlannerStep, StepProgress } from "@/components/StepProgress";
import type {
  AssetContent,
  AuditEvent,
  CampaignRecord,
  ChannelCprConfig,
  DemoUser,
  EventBrief,
  LaunchRecord,
  ValidationIssue,
} from "@/types/domain";

type AppTab = "planner" | "live" | "audit";

interface ProviderInfo {
  provider: "template" | "llm";
  displayName: string;
  llmConfigured: boolean;
}

interface ToastState {
  type: "success" | "error" | "info";
  message: string;
}

export function CampaignPlannerApp() {
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<DemoUser | null>(null);
  const [demoUsers, setDemoUsers] = useState<DemoUser[]>([]);
  const [providerInfo, setProviderInfo] = useState<ProviderInfo | null>(null);
  const [switchingUser, setSwitchingUser] = useState(false);

  const [tab, setTab] = useState<AppTab>("planner");
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [launches, setLaunches] = useState<LaunchRecord[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [cprConfig, setCprConfig] = useState<ChannelCprConfig>(DEFAULT_CPR_CONFIG);
  const [dataLoading, setDataLoading] = useState(false);

  const [selectedCampaignId, setSelectedCampaignId] = useState<string | "NEW">("NEW");
  const [currentStep, setCurrentStep] = useState<PlannerStep>("brief");
  const [chatDraftBrief, setChatDraftBrief] = useState<Partial<EventBrief> | null>(null);

  const [briefIssues, setBriefIssues] = useState<ValidationIssue[]>([]);
  const [busyGlobal, setBusyGlobal] = useState(false);
  const [busyAssetId, setBusyAssetId] = useState<string | null>(null);

  const [showCprModal, setShowCprModal] = useState(false);
  const [showLaunchModal, setShowLaunchModal] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [launchIssues, setLaunchIssues] = useState<ValidationIssue[]>([]);
  const [showChat, setShowChat] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((type: ToastState["type"], message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 4500);
  }, []);

  const loadWorkspaceData = useCallback(async (preserveSelection = true) => {
    setDataLoading(true);
    try {
      const [cmpRes, lnchRes, audRes] = await Promise.all([
        fetch("/api/campaigns", { cache: "no-store" }),
        fetch("/api/launches", { cache: "no-store" }),
        fetch("/api/audit", { cache: "no-store" }),
      ]);

      if (!cmpRes.ok) {
        return;
      }
      const cmpData = (await cmpRes.json()) as {
        campaigns: CampaignRecord[];
        cprConfig: ChannelCprConfig;
      };
      const lnchData = lnchRes.ok
        ? ((await lnchRes.json()) as { launches: LaunchRecord[] })
        : { launches: [] };
      const audData = audRes.ok
        ? ((await audRes.json()) as { events: AuditEvent[] })
        : { events: [] };

      setCampaigns(cmpData.campaigns);
      setCprConfig(cmpData.cprConfig);
      setLaunches(lnchData.launches);
      setAuditEvents(audData.events);

      if (!preserveSelection || cmpData.campaigns.length > 0) {
        setSelectedCampaignId((prev) => {
          if (preserveSelection && prev !== "NEW" && cmpData.campaigns.some((c) => c.id === prev)) {
            return prev;
          }
          if (preserveSelection && prev === "NEW" && cmpData.campaigns.length > 0) {
            const first = cmpData.campaigns[0];
            setCurrentStep(
              first.status === "LAUNCHED"
                ? "launch"
                : first.status === "PLAN_APPROVED"
                ? "assets"
                : "plan"
            );
            return first.id;
          }
          return prev;
        });
      }
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    async function init() {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        const data = (await res.json()) as {
          user: DemoUser | null;
          users: DemoUser[];
          provider: ProviderInfo;
        };
        setUser(data.user);
        setDemoUsers(data.users);
        setProviderInfo(data.provider);
        if (data.user?.role === "MARKETING") {
          await loadWorkspaceData(true);
        }
      } finally {
        setAuthLoading(false);
      }
    }
    init();
  }, [loadWorkspaceData]);

  async function refreshAuditOnly() {
    const res = await fetch("/api/audit", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { events: AuditEvent[] };
      setAuditEvents(data.events);
    }
  }

  async function handleSwitchUser(userId: string) {
    setSwitchingUser(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = (await res.json()) as { user: DemoUser; provider: ProviderInfo };
      if (!res.ok) {
        notify("error", "Failed to switch user.");
        return;
      }
      setUser(data.user);
      setProviderInfo(data.provider);
      setShowChat(false);
      setShowCprModal(false);
      setShowLaunchModal(false);
      if (data.user.role === "MARKETING") {
        setTab("planner");
        await loadWorkspaceData(true);
        notify("info", `Signed in as ${data.user.name} (Marketing).`);
      } else {
        setCampaigns([]);
        setLaunches([]);
        setAuditEvents([]);
        notify("info", `Signed in as ${data.user.name} (Admissions Advisor).`);
      }
    } finally {
      setSwitchingUser(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/auth/session", { method: "DELETE" });
    setUser(null);
    setCampaigns([]);
    setLaunches([]);
    setAuditEvents([]);
    setSelectedCampaignId("NEW");
    setShowChat(false);
  }

  const activeCampaign =
    selectedCampaignId !== "NEW"
      ? campaigns.find((c) => c.id === selectedCampaignId) ?? null
      : null;

  function upsertCampaign(updated: CampaignRecord) {
    setCampaigns((prev) => {
      const exists = prev.some((c) => c.id === updated.id);
      if (exists) return prev.map((c) => (c.id === updated.id ? updated : c));
      return [updated, ...prev];
    });
  }

  async function handleCreateBrief(brief: EventBrief) {
    setBusyGlobal(true);
    setBriefIssues([]);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief }),
      });
      const data = (await res.json()) as {
        campaign?: CampaignRecord;
        error?: string;
        issues?: ValidationIssue[];
      };
      if (!res.ok || !data.campaign) {
        if (data.issues) setBriefIssues(data.issues);
        notify("error", data.error || "Could not create campaign brief.");
        return;
      }
      upsertCampaign(data.campaign);
      setSelectedCampaignId(data.campaign.id);
      setChatDraftBrief(null);
      setCurrentStep("plan");
      await refreshAuditOnly();
      notify(
        "success",
        `Generated ${data.campaign.recommendations.length} channel recommendations!`
      );
    } finally {
      setBusyGlobal(false);
    }
  }

  async function handleUpdateBrief(brief: EventBrief) {
    if (!activeCampaign) return;
    setBusyGlobal(true);
    setBriefIssues([]);
    try {
      const res = await fetch(`/api/campaigns/${activeCampaign.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief }),
      });
      const data = (await res.json()) as {
        campaign?: CampaignRecord;
        error?: string;
        issues?: ValidationIssue[];
      };
      if (!res.ok || !data.campaign) {
        if (data.issues) setBriefIssues(data.issues);
        notify("error", data.error || "Could not update brief.");
        return;
      }
      upsertCampaign(data.campaign);
      await refreshAuditOnly();
      notify("success", "Event brief updated.");
    } finally {
      setBusyGlobal(false);
    }
  }

  async function handleUpdateRecommendations(
    updates: Array<{ id: string; budget?: number; selected?: boolean }>
  ) {
    if (!activeCampaign) return;
    setBusyGlobal(true);
    try {
      const res = await fetch(`/api/campaigns/${activeCampaign.id}/recommendations`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      });
      const data = (await res.json()) as { campaign?: CampaignRecord; error?: string };
      if (!res.ok || !data.campaign) {
        notify("error", data.error || "Failed to update recommendations.");
        return;
      }
      upsertCampaign(data.campaign);
      await refreshAuditOnly();
    } finally {
      setBusyGlobal(false);
    }
  }

  async function handleRegenerateRecommendations() {
    if (!activeCampaign) return;
    setBusyGlobal(true);
    try {
      const res = await fetch(`/api/campaigns/${activeCampaign.id}/recommendations`, {
        method: "POST",
      });
      const data = (await res.json()) as { campaign?: CampaignRecord; error?: string };
      if (!res.ok || !data.campaign) {
        notify("error", data.error || "Failed to regenerate recommendations.");
        return;
      }
      upsertCampaign(data.campaign);
      await refreshAuditOnly();
      notify("success", "Channel recommendations regenerated.");
    } finally {
      setBusyGlobal(false);
    }
  }

  async function handleApprovePlan() {
    if (!activeCampaign) return;
    setBusyGlobal(true);
    try {
      const res = await fetch(`/api/campaigns/${activeCampaign.id}/approve-plan`, {
        method: "POST",
      });
      const data = (await res.json()) as { campaign?: CampaignRecord; error?: string };
      if (!res.ok || !data.campaign) {
        notify("error", data.error || "Could not approve plan.");
        return;
      }
      upsertCampaign(data.campaign);
      setCurrentStep("assets");
      await refreshAuditOnly();
      notify(
        "success",
        `Plan approved! Generated ${data.campaign.assets.length} reviewable assets.`
      );
    } finally {
      setBusyGlobal(false);
    }
  }

  async function handleEditAsset(
    assetId: string,
    content: AssetContent
  ): Promise<{ ok: boolean; issues?: ValidationIssue[] }> {
    if (!activeCampaign) return { ok: false };
    setBusyAssetId(assetId);
    try {
      const res = await fetch(`/api/campaigns/${activeCampaign.id}/assets/${assetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const data = (await res.json()) as {
        campaign?: CampaignRecord;
        issues?: ValidationIssue[];
        error?: string;
      };
      if (!res.ok || !data.campaign) {
        notify("error", data.error || "Failed to save asset edits.");
        return { ok: false };
      }
      upsertCampaign(data.campaign);
      await refreshAuditOnly();
      if (data.issues && data.issues.length > 0) {
        notify(
          "error",
          `Draft saved with ${data.issues.length} validation error(s). Approval will be blocked until fixed.`
        );
      } else {
        notify("success", "Asset draft saved and ready for approval.");
      }
      return { ok: true, issues: data.issues };
    } finally {
      setBusyAssetId(null);
    }
  }

  async function handleRegenerateAsset(assetId: string) {
    if (!activeCampaign) return;
    setBusyAssetId(assetId);
    try {
      const res = await fetch(
        `/api/campaigns/${activeCampaign.id}/assets/${assetId}/regenerate`,
        { method: "POST" }
      );
      const data = (await res.json()) as { campaign?: CampaignRecord; error?: string };
      if (!res.ok || !data.campaign) {
        notify("error", data.error || "Failed to regenerate asset.");
        return;
      }
      upsertCampaign(data.campaign);
      await refreshAuditOnly();
      notify("success", "Generated a fresh compliant draft variation.");
    } finally {
      setBusyAssetId(null);
    }
  }

  async function handleApproveAsset(
    assetId: string
  ): Promise<{ ok: boolean; issues?: ValidationIssue[]; error?: string }> {
    if (!activeCampaign) return { ok: false };
    setBusyAssetId(assetId);
    try {
      const res = await fetch(
        `/api/campaigns/${activeCampaign.id}/assets/${assetId}/approve`,
        { method: "POST" }
      );
      const data = (await res.json()) as {
        campaign?: CampaignRecord;
        issues?: ValidationIssue[];
        error?: string;
      };
      if (!res.ok || !data.campaign) {
        if (data.issues) {
          // Refresh campaign so validationIssues badge updates in sidebar
          await loadWorkspaceData(true);
          notify("error", data.error || "Approval blocked by server validation.");
          return { ok: false, issues: data.issues, error: data.error };
        }
        notify("error", data.error || "Failed to approve asset.");
        return { ok: false, error: data.error };
      }
      upsertCampaign(data.campaign);
      await refreshAuditOnly();
      notify("success", "Asset passed all validation checks and is now approved!");
      return { ok: true };
    } finally {
      setBusyAssetId(null);
    }
  }

  async function handleConfirmLaunch() {
    if (!activeCampaign) return;
    setBusyGlobal(true);
    setLaunchError(null);
    setLaunchIssues([]);
    try {
      const res = await fetch(`/api/campaigns/${activeCampaign.id}/launch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true }),
      });
      const data = (await res.json()) as {
        campaign?: CampaignRecord;
        launch?: LaunchRecord;
        error?: string;
        validationIssues?: ValidationIssue[];
      };
      if (!res.ok || !data.campaign || !data.launch) {
        setLaunchError(data.error || "Launch blocked by server.");
        if (data.validationIssues) setLaunchIssues(data.validationIssues);
        await refreshAuditOnly();
        return;
      }
      upsertCampaign(data.campaign);
      setLaunches((prev) => [data.launch!, ...prev]);
      setShowLaunchModal(false);
      setTab("live");
      await refreshAuditOnly();
      notify(
        "success",
        `Simulated launch complete! ${data.launch.channels.length} campaigns are now LIVE.`
      );
    } finally {
      setBusyGlobal(false);
    }
  }

  async function handleSaveCpr(nextConfig: ChannelCprConfig) {
    setBusyGlobal(true);
    try {
      const res = await fetch("/api/settings/cpr", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cprConfig: nextConfig }),
      });
      const data = (await res.json()) as {
        cprConfig?: ChannelCprConfig;
        recalculatedCampaigns?: number;
        error?: string;
      };
      if (!res.ok || !data.cprConfig) {
        notify("error", data.error || "Could not update CPR settings.");
        return;
      }
      setCprConfig(data.cprConfig);
      setShowCprModal(false);
      await loadWorkspaceData(true);
      notify(
        "success",
        `CPR settings saved. Recalculated ${data.recalculatedCampaigns ?? 0} active campaign(s).`
      );
    } finally {
      setBusyGlobal(false);
    }
  }

  async function handleDeleteCampaign(id: string) {
    const res = await fetch(`/api/campaigns/${id}`, { method: "DELETE" });
    if (!res.ok) {
      notify("error", "Could not delete campaign.");
      return;
    }
    setCampaigns((prev) => prev.filter((c) => c.id !== id));
    if (selectedCampaignId === id) {
      setSelectedCampaignId("NEW");
      setCurrentStep("brief");
    }
    await refreshAuditOnly();
    notify("info", "Campaign deleted.");
  }

  function startNewBrief(prefill?: Partial<EventBrief>) {
    setTab("planner");
    setSelectedCampaignId("NEW");
    setCurrentStep("brief");
    setChatDraftBrief(prefill ?? null);
    setBriefIssues([]);
  }

  function openCampaign(campaign: CampaignRecord) {
    setTab("planner");
    setSelectedCampaignId(campaign.id);
    setBriefIssues([]);
    if (campaign.status === "LAUNCHED") {
      setCurrentStep("launch");
    } else if (campaign.status === "PLAN_APPROVED") {
      setCurrentStep("assets");
    } else {
      setCurrentStep("plan");
    }
  }

  // Loading state
  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f7fb]">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Loading {PLATFORM_NAME} {APP_TITLE}...
          </p>
        </div>
      </div>
    );
  }

  // Sign-In Screen (real server-signed HTTP-only cookie session!)
  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-[#0f1f3d] via-[#172c57] to-[#2e3a8c] p-6">
        <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div className="border-b border-slate-200 bg-slate-50 px-8 py-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                <GraduationCap className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  {INSTITUTION_NAME}
                </p>
                <h1 className="text-xl font-bold text-slate-900">
                  {PLATFORM_NAME} {APP_TITLE}
                </h1>
              </div>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              Select a fictional demo account to start an authenticated session (HTTP-only signed
              cookie). Role permissions are enforced in both the UI and every server API endpoint.
            </p>
          </div>

          <div className="space-y-3 p-6 sm:p-8">
            {demoUsers.map((u) => {
              const isMarketing = u.role === "MARKETING";
              return (
                <button
                  key={u.id}
                  type="button"
                  disabled={switchingUser}
                  onClick={() => handleSwitchUser(u.id)}
                  className="card-interactive flex w-full items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-indigo-300"
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                        isMarketing
                          ? "bg-indigo-100 text-indigo-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {u.avatarInitials}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">{u.name}</p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isMarketing
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                              : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                          }`}
                        >
                          {isMarketing ? "Marketing · Full Access" : "Admissions Advisor · Blocked"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {u.title} · <span className="font-mono">{u.email}</span>
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-indigo-600">
                    Sign In →
                  </span>
                </button>
              );
            })}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Cpu className="h-3.5 w-3.5 text-slate-400" />
                Generator: {providerInfo?.displayName || "Offline Template Engine"}
              </span>
              <span>Fictional data only · @example.edu accounts</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const allAssetsApproved = Boolean(
    activeCampaign &&
      activeCampaign.assets.length > 0 &&
      activeCampaign.assets.every((a) => a.status === "approved")
  );

  return (
    <div className="min-h-screen bg-[#f5f7fb]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0f1f3d] text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-bold text-slate-900">
                  {PLATFORM_NAME} {APP_TITLE}
                </span>
                <span className="hidden rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 sm:inline-flex">
                  {INSTITUTION_NAME}
                </span>
              </div>
              <p className="hidden items-center gap-1.5 text-[11px] text-slate-500 sm:flex">
                <Cpu className="h-3 w-3 text-indigo-500" />
                {providerInfo?.displayName || "Offline Template Engine"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {user.role === "MARKETING" && (
              <>
                <button
                  type="button"
                  onClick={() => setShowCprModal(true)}
                  className="btn-secondary hidden !py-1.5 !text-xs md:inline-flex"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
                  CPR Config
                </button>
                <button
                  type="button"
                  onClick={() => setShowChat(true)}
                  className="btn-primary !py-1.5 !text-xs"
                >
                  <Bot className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Chat Assistant</span>
                </button>
              </>
            )}

            {/* User / Role Switcher */}
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <UserCircle2 className="h-4 w-4 shrink-0 text-slate-500" />
              <select
                aria-label="Switch demo user"
                value={user.id}
                disabled={switchingUser}
                onChange={(e) => handleSwitchUser(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none"
              >
                {demoUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role === "MARKETING" ? "Marketing" : "Advisor"})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                className="ml-1 rounded p-0.5 text-slate-400 hover:text-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Tabs (Marketing Only) */}
        {user.role === "MARKETING" && (
          <div className="mx-auto flex max-w-7xl items-center justify-between border-t border-slate-100 px-4 sm:px-6">
            <nav className="flex items-center gap-1 overflow-x-auto">
              {[
                { key: "planner" as AppTab, label: "Campaign Planner", icon: Sparkles, count: campaigns.length },
                { key: "live" as AppTab, label: "Live Campaigns", icon: Radio, count: launches.length },
                { key: "audit" as AppTab, label: "Audit Log", icon: ShieldCheck, count: auditEvents.length },
              ].map((item) => {
                const Icon = item.icon;
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setTab(item.key);
                      if (item.key === "audit") refreshAuditOnly();
                    }}
                    className={`flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap transition ${
                      active
                        ? "border-indigo-600 text-indigo-700"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                        active ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </nav>

            <span className="hidden items-center gap-1.5 text-[11px] font-medium text-emerald-700 lg:inline-flex">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Role: Marketing (Full Access)
            </span>
          </div>
        )}
      </header>

      {/* Role Gate: Block UI completely for Admissions Advisor */}
      {user.role !== "MARKETING" ? (
        <main className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
          <AccessRestricted
            currentUser={user}
            demoUsers={demoUsers}
            onSwitchUser={handleSwitchUser}
            switching={switchingUser}
          />
        </main>
      ) : (
        <main className="mx-auto max-w-7xl px-4 py-6 pb-20 sm:px-6">
          {tab === "planner" && (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left Sidebar: Campaigns List */}
              <aside className="space-y-3 lg:col-span-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Campaigns ({campaigns.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => startNewBrief()}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Brief
                  </button>
                </div>

                {dataLoading && campaigns.length === 0 ? (
                  <div className="card-surface p-4 text-xs text-slate-500">
                    Loading campaigns...
                  </div>
                ) : (
                  <div className="space-y-2">
                    {campaigns.map((cmp) => {
                      const isSelected = cmp.id === selectedCampaignId;
                      const approvedAssets = cmp.assets.filter((a) => a.status === "approved").length;
                      const statusStyle =
                        cmp.status === "LAUNCHED"
                          ? "bg-emerald-100 text-emerald-800"
                          : cmp.status === "PLAN_APPROVED"
                          ? "bg-indigo-100 text-indigo-800"
                          : "bg-amber-100 text-amber-800";
                      const statusLabel =
                        cmp.status === "LAUNCHED"
                          ? "Live"
                          : cmp.status === "PLAN_APPROVED"
                          ? `Assets ${approvedAssets}/${cmp.assets.length}`
                          : "Plan Ready";

                      return (
                        <div
                          key={cmp.id}
                          onClick={() => openCampaign(cmp)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") openCampaign(cmp);
                          }}
                          className={`card-surface group cursor-pointer p-3.5 transition ${
                            isSelected
                              ? "border-indigo-400 bg-white ring-2 ring-indigo-100"
                              : "hover:border-slate-300"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusStyle}`}
                            >
                              {statusLabel}
                            </span>
                            {cmp.status !== "LAUNCHED" && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteCampaign(cmp.id);
                                }}
                                title="Delete campaign"
                                className="rounded p-1 text-slate-300 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          <p className="mt-2 line-clamp-2 text-xs font-semibold leading-snug text-slate-900">
                            {cmp.brief.eventTitle}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-500">
                            {cmp.brief.program} · {formatCurrency(cmp.brief.paidCampaignBudget)}
                          </p>
                          <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-400">
                            <Calendar className="h-3 w-3" />
                            {formatEventDate(cmp.brief.eventDate)}
                          </p>
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => startNewBrief()}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-3 text-xs font-semibold text-slate-600 transition hover:border-indigo-400 hover:bg-indigo-50/50 hover:text-indigo-700"
                    >
                      <Plus className="h-4 w-4" />
                      Create Event Brief
                    </button>
                  </div>
                )}

                <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-[11px] text-slate-500">
                  <p className="flex items-center gap-1.5 font-semibold text-slate-700">
                    <Lock className="h-3.5 w-3.5 text-emerald-600" />
                    Server-Enforced Gates
                  </p>
                  <p className="mt-1 leading-relaxed">
                    Role access, plan approval, Google Search 30/90 limits, outcome promises, email
                    consent, and launch confirmation are all validated on the server API.
                  </p>
                </div>
              </aside>

              {/* Main Planner Stage */}
              <section className="space-y-5 lg:col-span-9">
                <StepProgress
                  currentStep={currentStep}
                  status={activeCampaign ? activeCampaign.status : "NEW"}
                  allAssetsApproved={allAssetsApproved}
                  onSelectStep={(step) => setCurrentStep(step)}
                />

                {activeCampaign && currentStep !== "brief" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-600">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {activeCampaign.brief.eventTitle}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span>{activeCampaign.brief.program}</span>
                      <span className="text-slate-300">·</span>
                      <span>
                        {formatEventDate(activeCampaign.brief.eventDate)} at{" "}
                        {formatEventTime(activeCampaign.brief.eventTime)}
                      </span>
                    </div>
                  </div>
                )}

                {/* STEP 1: BRIEF */}
                {currentStep === "brief" && (
                  <EventBriefForm
                    initialBrief={activeCampaign ? activeCampaign.brief : chatDraftBrief}
                    mode={activeCampaign ? "edit" : "create"}
                    disabled={activeCampaign?.status === "LAUNCHED"}
                    submitting={busyGlobal}
                    serverIssues={briefIssues}
                    onSubmit={activeCampaign ? handleUpdateBrief : handleCreateBrief}
                    onOpenChat={() => setShowChat(true)}
                  />
                )}

                {/* STEP 2: RECOMMENDATIONS */}
                {currentStep === "plan" && activeCampaign && (
                  <RecommendationsView
                    campaign={activeCampaign}
                    cprConfig={cprConfig}
                    busy={busyGlobal}
                    onUpdateRecommendations={handleUpdateRecommendations}
                    onRegenerateRecommendations={handleRegenerateRecommendations}
                    onApprovePlan={handleApprovePlan}
                    onOpenCprSettings={() => setShowCprModal(true)}
                    onGoToAssets={() => setCurrentStep("assets")}
                  />
                )}

                {/* STEP 3: ASSETS & VALIDATION */}
                {currentStep === "assets" && activeCampaign && (
                  <AssetsView
                    campaign={activeCampaign}
                    busyAssetId={busyAssetId}
                    onEditAsset={handleEditAsset}
                    onRegenerateAsset={handleRegenerateAsset}
                    onApproveAsset={handleApproveAsset}
                    onOpenLaunch={() => {
                      setLaunchError(null);
                      setLaunchIssues([]);
                      setShowLaunchModal(true);
                    }}
                  />
                )}

                {/* STEP 4: LAUNCH OVERVIEW */}
                {currentStep === "launch" && activeCampaign && (
                  <div className="card-surface p-6">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                            activeCampaign.status === "LAUNCHED"
                              ? "bg-emerald-100 text-emerald-700"
                              : allAssetsApproved
                              ? "bg-indigo-100 text-indigo-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {activeCampaign.status === "LAUNCHED" ? (
                            <CheckCircle2 className="h-6 w-6" />
                          ) : (
                            <Rocket className="h-6 w-6" />
                          )}
                        </div>
                        <div>
                          <h2 className="text-lg font-semibold text-slate-900">
                            {activeCampaign.status === "LAUNCHED"
                              ? "Campaign Launched (Simulated)"
                              : allAssetsApproved
                              ? "Ready for Simulated Launch"
                              : "Launch Checklist Incomplete"}
                          </h2>
                          <p className="mt-0.5 text-xs text-slate-600">
                            {activeCampaign.status === "LAUNCHED"
                              ? "All approved channels went live and the launch event is recorded in the audit log."
                              : "Every required asset must pass validation and be approved before launching."}
                          </p>
                        </div>
                      </div>

                      {activeCampaign.status === "LAUNCHED" ? (
                        <button
                          type="button"
                          onClick={() => setTab("live")}
                          className="btn-primary shrink-0"
                        >
                          View Live Campaigns
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setLaunchError(null);
                            setLaunchIssues([]);
                            setShowLaunchModal(true);
                          }}
                          className={allAssetsApproved ? "btn-success shrink-0" : "btn-secondary shrink-0"}
                        >
                          <Rocket className="h-4 w-4" />
                          Open Launch Confirmation
                        </button>
                      )}
                    </div>

                    <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {activeCampaign.assets.map((asset) => (
                        <div
                          key={asset.id}
                          className={`rounded-xl border p-3.5 text-xs ${
                            asset.status === "approved"
                              ? "border-emerald-200 bg-emerald-50/50"
                              : "border-amber-200 bg-amber-50/50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">{asset.name}</span>
                            {asset.status === "approved" ? (
                              <span className="font-bold text-emerald-700">✓ Approved</span>
                            ) : (
                              <span className="font-bold text-amber-700">Pending</span>
                            )}
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500">
                            {asset.validationIssues.length === 0
                              ? "0 validation errors"
                              : `${asset.validationIssues.length} validation error(s)`}
                          </p>
                        </div>
                      ))}
                    </div>

                    {!allAssetsApproved && activeCampaign.status !== "LAUNCHED" && (
                      <div className="mt-5">
                        <button
                          type="button"
                          onClick={() => setCurrentStep("assets")}
                          className="btn-secondary !text-xs"
                        >
                          <ClipboardList className="h-3.5 w-3.5" />
                          Return to Assets to Approve Remaining Items
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === "live" && (
            <LiveCampaignsView
              launches={launches}
              onOpenCampaign={(cmpId) => {
                const found = campaigns.find((c) => c.id === cmpId);
                if (found) openCampaign(found);
              }}
            />
          )}

          {tab === "audit" && (
            <AuditLogView
              events={auditEvents}
              loading={dataLoading}
              onRefresh={refreshAuditOnly}
            />
          )}
        </main>
      )}

      {/* Modals & Chat Panel */}
      {showCprModal && (
        <CprSettingsModal
          cprConfig={cprConfig}
          saving={busyGlobal}
          onClose={() => setShowCprModal(false)}
          onSave={handleSaveCpr}
        />
      )}

      {showLaunchModal && activeCampaign && (
        <LaunchModal
          campaign={activeCampaign}
          launching={busyGlobal}
          serverError={launchError}
          serverIssues={launchIssues}
          onClose={() => setShowLaunchModal(false)}
          onConfirmLaunch={handleConfirmLaunch}
        />
      )}

      <ChatPlannerPanel
        open={showChat}
        onClose={() => setShowChat(false)}
        onUseDraftInForm={(draft) => {
          startNewBrief(draft);
          notify("info", "Brief form populated from chat. Review and submit to generate options.");
        }}
        onCreateCampaignFromDraft={async (brief) => {
          await handleCreateBrief(brief);
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex max-w-md items-start gap-2.5 rounded-xl px-4 py-3 text-xs font-medium shadow-xl ${
            toast.type === "success"
              ? "bg-emerald-900 text-emerald-50"
              : toast.type === "error"
              ? "bg-rose-900 text-rose-50"
              : "bg-slate-900 text-slate-50"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
          )}
          <span className="flex-1 leading-relaxed">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-white/60 hover:text-white"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
