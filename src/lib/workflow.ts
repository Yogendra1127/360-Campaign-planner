import crypto from "node:crypto";
import { recordAudit } from "@/lib/audit";
import { CHANNEL_MAP, calculateEstimatedRegistrations } from "@/lib/config";
import { getTextGenerator } from "@/lib/generators";
import { mutateDatabase, readDatabase } from "@/lib/store";
import {
  validateAsset,
  validateCampaignForLaunch,
  validateEventBrief,
} from "@/lib/validation";
import type {
  AssetContent,
  CampaignAsset,
  CampaignRecord,
  ChannelCprConfig,
  ChannelKey,
  DemoUser,
  LaunchRecord,
  LaunchedChannelSummary,
  ValidationIssue,
} from "@/types/domain";

export class WorkflowError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "WorkflowError";
  }
}

export async function listCampaigns(): Promise<CampaignRecord[]> {
  const db = await readDatabase();
  return db.campaigns;
}

export async function getCampaignById(campaignId: string): Promise<CampaignRecord | null> {
  const db = await readDatabase();
  return db.campaigns.find((c) => c.id === campaignId) ?? null;
}

export async function createCampaignFromBrief(
  rawBrief: unknown,
  user: DemoUser
): Promise<CampaignRecord> {
  const validation = validateEventBrief(rawBrief);
  if (!validation.valid || !validation.data) {
    throw new WorkflowError(
      "Event brief validation failed. Please review the highlighted fields.",
      422,
      "INVALID_BRIEF",
      { issues: validation.issues }
    );
  }

  const brief = validation.data;
  const generator = getTextGenerator();

  return mutateDatabase(async (db) => {
    const recDrafts = await generator.generateRecommendations(brief, db.cprConfig);
    const now = new Date().toISOString();
    const campaignId = `cmp-${crypto.randomUUID().slice(0, 8)}`;

    const recommendations = recDrafts.slice(0, 6).map((d, idx) => {
      const cpr = db.cprConfig[d.channel];
      return {
        id: `rec-${campaignId}-${idx + 1}`,
        channel: d.channel,
        channelLabel: CHANNEL_MAP[d.channel].label,
        targetAudience: d.targetAudience,
        rationale: d.rationale,
        budget: Math.max(0, Math.round(d.budget)),
        cprAtCalculation: cpr,
        estimatedRegistrations: calculateEstimatedRegistrations(d.budget, cpr),
        selected: d.selected,
        approved: false,
      };
    });

    const campaign: CampaignRecord = {
      id: campaignId,
      brief,
      status: "RECOMMENDATIONS_READY",
      recommendations,
      assets: [],
      createdBy: { name: user.name, email: user.email, role: user.role },
      createdAt: now,
      updatedAt: now,
    };

    db.campaigns.unshift(campaign);
    recordAudit(db, {
      user,
      action: "BRIEF_CREATED",
      entityType: "campaign",
      entityId: campaign.id,
      campaignId: campaign.id,
      campaignTitle: brief.eventTitle,
      details: `Created event brief for ${brief.program} (${brief.eventType}, goal: ${brief.registrationGoal}, budget: $${brief.paidCampaignBudget.toLocaleString()}) and generated ${recommendations.length} recommendations via ${generator.displayName}.`,
      metadata: {
        provider: generator.providerName,
        recommendationCount: recommendations.length,
      },
    });
    return campaign;
  });
}

export async function updateCampaignBrief(
  campaignId: string,
  rawBrief: unknown,
  user: DemoUser
): Promise<CampaignRecord> {
  const validation = validateEventBrief(rawBrief);
  if (!validation.valid || !validation.data) {
    throw new WorkflowError("Event brief validation failed.", 422, "INVALID_BRIEF", {
      issues: validation.issues,
    });
  }
  const brief = validation.data;

  return mutateDatabase(async (db) => {
    const campaign = db.campaigns.find((c) => c.id === campaignId);
    if (!campaign) {
      throw new WorkflowError("Campaign not found.", 404, "NOT_FOUND");
    }
    if (campaign.status === "LAUNCHED") {
      throw new WorkflowError(
        "Launched campaigns cannot have their event brief modified.",
        409,
        "ALREADY_LAUNCHED"
      );
    }
    campaign.brief = brief;
    campaign.updatedAt = new Date().toISOString();

    recordAudit(db, {
      user,
      action: "BRIEF_UPDATED",
      entityType: "campaign",
      entityId: campaign.id,
      campaignId: campaign.id,
      campaignTitle: brief.eventTitle,
      details: `Updated event brief for "${brief.eventTitle}" (goal: ${brief.registrationGoal}, budget: $${brief.paidCampaignBudget.toLocaleString()}).`,
    });

    return campaign;
  });
}

export async function updateRecommendations(
  campaignId: string,
  updates: Array<{ id: string; budget?: number; selected?: boolean }>,
  user: DemoUser
): Promise<CampaignRecord> {
  return mutateDatabase(async (db) => {
    const campaign = db.campaigns.find((c) => c.id === campaignId);
    if (!campaign) {
      throw new WorkflowError("Campaign not found.", 404, "NOT_FOUND");
    }
    if (campaign.status === "LAUNCHED") {
      throw new WorkflowError(
        "Launched campaigns cannot have recommendations edited.",
        409,
        "ALREADY_LAUNCHED"
      );
    }

    const changeNotes: string[] = [];
    for (const upd of updates) {
      const rec = campaign.recommendations.find((r) => r.id === upd.id);
      if (!rec) continue;

      if (typeof upd.budget === "number") {
        if (!Number.isFinite(upd.budget) || upd.budget < 0 || upd.budget > 1000000) {
          throw new WorkflowError(
            `Invalid budget for ${rec.channelLabel}. Budget must be between $0 and $1,000,000.`,
            422,
            "INVALID_BUDGET"
          );
        }
        const rounded = Math.round(upd.budget);
        if (rounded !== rec.budget) {
          changeNotes.push(`${CHANNEL_MAP[rec.channel].shortLabel} budget: $${rec.budget} → $${rounded}`);
          rec.budget = rounded;
        }
      }

      if (typeof upd.selected === "boolean" && upd.selected !== rec.selected) {
        rec.selected = upd.selected;
        changeNotes.push(
          `${CHANNEL_MAP[rec.channel].shortLabel} ${upd.selected ? "selected" : "deselected"}`
        );
      }

      const cpr = db.cprConfig[rec.channel];
      rec.cprAtCalculation = cpr;
      rec.estimatedRegistrations = calculateEstimatedRegistrations(rec.budget, cpr);
    }

    campaign.updatedAt = new Date().toISOString();

    if (changeNotes.length > 0) {
      recordAudit(db, {
        user,
        action: "RECOMMENDATION_UPDATED",
        entityType: "recommendation",
        entityId: campaign.id,
        campaignId: campaign.id,
        campaignTitle: campaign.brief.eventTitle,
        details: `Updated recommendations: ${changeNotes.join("; ")}.`,
      });
    }

    return campaign;
  });
}

export async function regenerateRecommendations(
  campaignId: string,
  user: DemoUser
): Promise<CampaignRecord> {
  const generator = getTextGenerator();
  return mutateDatabase(async (db) => {
    const campaign = db.campaigns.find((c) => c.id === campaignId);
    if (!campaign) {
      throw new WorkflowError("Campaign not found.", 404, "NOT_FOUND");
    }
    if (campaign.status === "LAUNCHED") {
      throw new WorkflowError("Cannot regenerate recommendations for a launched campaign.", 409, "ALREADY_LAUNCHED");
    }

    const recDrafts = await generator.generateRecommendations(campaign.brief, db.cprConfig);
    campaign.recommendations = recDrafts.slice(0, 6).map((d, idx) => {
      const cpr = db.cprConfig[d.channel];
      return {
        id: `rec-${campaign.id}-${Date.now().toString(36)}-${idx + 1}`,
        channel: d.channel,
        channelLabel: CHANNEL_MAP[d.channel].label,
        targetAudience: d.targetAudience,
        rationale: d.rationale,
        budget: Math.max(0, Math.round(d.budget)),
        cprAtCalculation: cpr,
        estimatedRegistrations: calculateEstimatedRegistrations(d.budget, cpr),
        selected: d.selected,
        approved: false,
      };
    });
    // Reset plan & assets because plan changed
    campaign.status = "RECOMMENDATIONS_READY";
    campaign.assets = [];
    campaign.planApprovedAt = undefined;
    campaign.planApprovedBy = undefined;
    campaign.updatedAt = new Date().toISOString();

    recordAudit(db, {
      user,
      action: "RECOMMENDATIONS_GENERATED",
      entityType: "recommendation",
      entityId: campaign.id,
      campaignId: campaign.id,
      campaignTitle: campaign.brief.eventTitle,
      details: `Regenerated ${campaign.recommendations.length} channel recommendations via ${generator.displayName}.`,
    });

    return campaign;
  });
}

export async function approveCampaignPlan(
  campaignId: string,
  user: DemoUser
): Promise<CampaignRecord> {
  const generator = getTextGenerator();
  return mutateDatabase(async (db) => {
    const campaign = db.campaigns.find((c) => c.id === campaignId);
    if (!campaign) {
      throw new WorkflowError("Campaign not found.", 404, "NOT_FOUND");
    }
    if (campaign.status === "LAUNCHED") {
      throw new WorkflowError("This campaign has already been launched.", 409, "ALREADY_LAUNCHED");
    }

    const selected = campaign.recommendations.filter((r) => r.selected);
    if (selected.length === 0) {
      throw new WorkflowError(
        "Select at least one campaign channel recommendation before approving the plan.",
        422,
        "NO_CHANNELS_SELECTED"
      );
    }

    const now = new Date().toISOString();
    campaign.recommendations.forEach((r) => {
      r.approved = r.selected;
      const cpr = db.cprConfig[r.channel];
      r.cprAtCalculation = cpr;
      r.estimatedRegistrations = calculateEstimatedRegistrations(r.budget, cpr);
    });

    // IMPORTANT: Only approved campaign options produce ad copy assets!
    // Preserve existing approved/edited assets if channel is still approved; remove unselected channels.
    const nextAssets: CampaignAsset[] = [];
    const existingByChannel = new Map<ChannelKey, CampaignAsset>();
    campaign.assets
      .filter((a) => a.type === "ad_copy" && a.channel)
      .forEach((a) => existingByChannel.set(a.channel!, a));

    for (const rec of selected) {
      const existing = existingByChannel.get(rec.channel);
      if (existing) {
        nextAssets.push(existing);
      } else {
        const content = await generator.generateChannelCopy(campaign.brief, rec.channel, 0);
        const asset: CampaignAsset = {
          id: `ast-${campaign.id}-${rec.channel}`,
          campaignId: campaign.id,
          type: "ad_copy",
          channel: rec.channel,
          name: `${CHANNEL_MAP[rec.channel].shortLabel} Ad Copy`,
          status: "draft",
          variationIndex: 0,
          content,
          validationIssues: [],
          createdAt: now,
          updatedAt: now,
          generatorProvider: generator.providerName,
        };
        asset.validationIssues = validateAsset(asset);
        nextAssets.push(asset);
      }
    }

    const existingLanding = campaign.assets.find((a) => a.type === "landing_page");
    if (existingLanding) {
      nextAssets.push(existingLanding);
    } else {
      const landingContent = await generator.generateLandingPage(campaign.brief, 0);
      const landingAsset: CampaignAsset = {
        id: `ast-${campaign.id}-landing`,
        campaignId: campaign.id,
        type: "landing_page",
        name: "Event Landing Page",
        status: "draft",
        variationIndex: 0,
        content: landingContent,
        validationIssues: [],
        createdAt: now,
        updatedAt: now,
        generatorProvider: generator.providerName,
      };
      landingAsset.validationIssues = validateAsset(landingAsset);
      nextAssets.push(landingAsset);
    }

    const existingForm = campaign.assets.find((a) => a.type === "registration_form");
    if (existingForm) {
      nextAssets.push(existingForm);
    } else {
      const formContent = await generator.generateRegistrationForm(campaign.brief, 0);
      const formAsset: CampaignAsset = {
        id: `ast-${campaign.id}-reg-form`,
        campaignId: campaign.id,
        type: "registration_form",
        name: "Registration Form",
        status: "draft",
        variationIndex: 0,
        content: formContent,
        validationIssues: [],
        createdAt: now,
        updatedAt: now,
        generatorProvider: generator.providerName,
      };
      formAsset.validationIssues = validateAsset(formAsset);
      nextAssets.push(formAsset);
    }

    campaign.assets = nextAssets;
    campaign.status = "PLAN_APPROVED";
    campaign.planApprovedAt = now;
    campaign.planApprovedBy = { name: user.name, email: user.email, role: user.role };
    campaign.updatedAt = now;

    const totalBudget = selected.reduce((sum, r) => sum + r.budget, 0);
    const totalEst = selected.reduce((sum, r) => sum + r.estimatedRegistrations, 0);

    recordAudit(db, {
      user,
      action: "PLAN_APPROVED",
      entityType: "campaign",
      entityId: campaign.id,
      campaignId: campaign.id,
      campaignTitle: campaign.brief.eventTitle,
      details: `Approved campaign plan with ${selected.length} channel(s) ($${totalBudget.toLocaleString()} budget, ~${totalEst} est. registrations). Generated ${nextAssets.length} assets.`,
      metadata: {
        channels: selected.map((r) => r.channel),
        totalBudget,
        totalEstimatedRegistrations: totalEst,
        assetCount: nextAssets.length,
      },
    });

    return campaign;
  });
}

export async function editAssetContent(
  campaignId: string,
  assetId: string,
  content: AssetContent,
  user: DemoUser
): Promise<{ campaign: CampaignRecord; asset: CampaignAsset; issues: ValidationIssue[] }> {
  return mutateDatabase(async (db) => {
    const campaign = db.campaigns.find((c) => c.id === campaignId);
    if (!campaign) {
      throw new WorkflowError("Campaign not found.", 404, "NOT_FOUND");
    }
    if (campaign.status !== "PLAN_APPROVED") {
      throw new WorkflowError(
        campaign.status === "LAUNCHED"
          ? "Launched campaign assets cannot be edited."
          : "Approve the campaign plan before editing assets.",
        409,
        "PLAN_GATE_BLOCKED"
      );
    }

    const asset = campaign.assets.find((a) => a.id === assetId);
    if (!asset) {
      throw new WorkflowError("Asset not found.", 404, "ASSET_NOT_FOUND");
    }

    const wasApproved = asset.status === "approved";
    asset.content = content;
    asset.validationIssues = validateAsset(asset);
    // Any edit invalidates prior approval so the asset must be re-validated & re-approved.
    asset.status = "draft";
    asset.approvedAt = undefined;
    asset.approvedBy = undefined;
    asset.updatedAt = new Date().toISOString();
    campaign.updatedAt = asset.updatedAt;

    recordAudit(db, {
      user,
      action: "ASSET_EDITED",
      entityType: "asset",
      entityId: asset.id,
      campaignId: campaign.id,
      campaignTitle: campaign.brief.eventTitle,
      details: `Edited "${asset.name}"${wasApproved ? " (previous approval cleared — re-approval required)" : ""}.${
        asset.validationIssues.length > 0
          ? ` ${asset.validationIssues.length} validation issue(s) flagged.`
          : " All checks passing."
      }`,
      metadata: {
        validationErrorCount: asset.validationIssues.length,
        approvalReset: wasApproved,
      },
    });

    return { campaign, asset, issues: asset.validationIssues };
  });
}

export async function regenerateAsset(
  campaignId: string,
  assetId: string,
  user: DemoUser
): Promise<{ campaign: CampaignRecord; asset: CampaignAsset }> {
  const generator = getTextGenerator();
  return mutateDatabase(async (db) => {
    const campaign = db.campaigns.find((c) => c.id === campaignId);
    if (!campaign) {
      throw new WorkflowError("Campaign not found.", 404, "NOT_FOUND");
    }
    if (campaign.status !== "PLAN_APPROVED") {
      throw new WorkflowError(
        campaign.status === "LAUNCHED"
          ? "Launched campaign assets cannot be regenerated."
          : "Approve the campaign plan before regenerating assets.",
        409,
        "PLAN_GATE_BLOCKED"
      );
    }

    const asset = campaign.assets.find((a) => a.id === assetId);
    if (!asset) {
      throw new WorkflowError("Asset not found.", 404, "ASSET_NOT_FOUND");
    }

    const nextVariation = asset.variationIndex + 1;
    let nextContent: AssetContent;
    if (asset.type === "ad_copy" && asset.channel) {
      nextContent = await generator.generateChannelCopy(
        campaign.brief,
        asset.channel,
        nextVariation
      );
    } else if (asset.type === "landing_page") {
      nextContent = await generator.generateLandingPage(campaign.brief, nextVariation);
    } else {
      nextContent = await generator.generateRegistrationForm(campaign.brief, nextVariation);
    }

    asset.content = nextContent;
    asset.variationIndex = nextVariation;
    asset.generatorProvider = generator.providerName;
    asset.status = "draft";
    asset.approvedAt = undefined;
    asset.approvedBy = undefined;
    asset.validationIssues = validateAsset(asset);
    asset.updatedAt = new Date().toISOString();
    campaign.updatedAt = asset.updatedAt;

    recordAudit(db, {
      user,
      action: "ASSET_REGENERATED",
      entityType: "asset",
      entityId: asset.id,
      campaignId: campaign.id,
      campaignTitle: campaign.brief.eventTitle,
      details: `Regenerated "${asset.name}" (variation #${nextVariation + 1}) via ${generator.displayName}. Approval reset to draft.`,
    });

    return { campaign, asset };
  });
}

export async function approveAsset(
  campaignId: string,
  assetId: string,
  user: DemoUser
): Promise<{ campaign: CampaignRecord; asset: CampaignAsset }> {
  return mutateDatabase(async (db) => {
    const campaign = db.campaigns.find((c) => c.id === campaignId);
    if (!campaign) {
      throw new WorkflowError("Campaign not found.", 404, "NOT_FOUND");
    }
    if (campaign.status !== "PLAN_APPROVED") {
      throw new WorkflowError(
        campaign.status === "LAUNCHED"
          ? "Campaign is already launched."
          : "Approve the campaign plan before approving assets.",
        409,
        "PLAN_GATE_BLOCKED"
      );
    }

    const asset = campaign.assets.find((a) => a.id === assetId);
    if (!asset) {
      throw new WorkflowError("Asset not found.", 404, "ASSET_NOT_FOUND");
    }

    const issues = validateAsset(asset);
    asset.validationIssues = issues;

    if (issues.length > 0) {
      recordAudit(db, {
        user,
        action: "ASSET_APPROVAL_BLOCKED",
        entityType: "asset",
        entityId: asset.id,
        campaignId: campaign.id,
        campaignTitle: campaign.brief.eventTitle,
        details: `Blocked approval of "${asset.name}" due to ${issues.length} validation error(s): ${issues
          .map((i) => i.rule)
          .join(", ")}.`,
        metadata: { issues },
      });
      // Save updated validationIssues, then throw cleanly via returned payload!
      return {
        campaign,
        asset,
        __blocked: true as const,
        __issues: issues,
      };
    }

    const now = new Date().toISOString();
    asset.status = "approved";
    asset.approvedAt = now;
    asset.approvedBy = { name: user.name, email: user.email, role: user.role };
    asset.updatedAt = now;
    campaign.updatedAt = now;

    recordAudit(db, {
      user,
      action: "ASSET_APPROVED",
      entityType: "asset",
      entityId: asset.id,
      campaignId: campaign.id,
      campaignTitle: campaign.brief.eventTitle,
      details: `Approved "${asset.name}" after passing all server-side validation checks.`,
    });

    return { campaign, asset, __blocked: false as const, __issues: [] as ValidationIssue[] };
  }).then((res) => {
    if (res.__blocked) {
      throw new WorkflowError(
        `Approval blocked: "${res.asset.name}" has ${res.__issues.length} validation error(s).`,
        422,
        "VALIDATION_BLOCKED",
        { issues: res.__issues, asset: res.asset }
      );
    }
    return { campaign: res.campaign, asset: res.asset };
  });
}

export async function launchCampaign(
  campaignId: string,
  confirmed: boolean,
  user: DemoUser
): Promise<{ campaign: CampaignRecord; launch: LaunchRecord }> {
  return mutateDatabase(async (db) => {
    const campaign = db.campaigns.find((c) => c.id === campaignId);
    if (!campaign) {
      throw new WorkflowError("Campaign not found.", 404, "NOT_FOUND");
    }

    if (!confirmed) {
      recordAudit(db, {
        user,
        action: "CAMPAIGN_LAUNCH_BLOCKED",
        entityType: "launch",
        entityId: campaign.id,
        campaignId: campaign.id,
        campaignTitle: campaign.brief.eventTitle,
        details: "Blocked simulated launch because explicit user confirmation was not provided.",
      });
      return { __error: new WorkflowError("Explicit launch confirmation is required before launching.", 400, "CONFIRMATION_REQUIRED") };
    }

    const check = validateCampaignForLaunch(campaign);
    if (!check.eligible) {
      recordAudit(db, {
        user,
        action: "CAMPAIGN_LAUNCH_BLOCKED",
        entityType: "launch",
        entityId: campaign.id,
        campaignId: campaign.id,
        campaignTitle: campaign.brief.eventTitle,
        details: `Blocked simulated launch: ${check.reasons.join(" ")}`,
        metadata: {
          reasons: check.reasons,
          unapprovedAssets: check.unapprovedAssets,
          validationIssues: check.validationIssues,
        },
      });
      return {
        __error: new WorkflowError(
          `Campaign cannot launch yet: ${check.reasons.join(" ")}`,
          422,
          "LAUNCH_GATE_BLOCKED",
          {
            reasons: check.reasons,
            unapprovedAssets: check.unapprovedAssets,
            validationIssues: check.validationIssues,
          }
        ),
      };
    }

    const now = new Date().toISOString();
    const approvedRecs = campaign.recommendations.filter((r) => r.approved && r.selected);
    const launchId = `lnch-${crypto.randomUUID().slice(0, 8)}`;

    const channels: LaunchedChannelSummary[] = approvedRecs.map((rec) => ({
      recommendationId: rec.id,
      channel: rec.channel,
      channelLabel: rec.channelLabel,
      budget: rec.budget,
      estimatedRegistrations: rec.estimatedRegistrations,
      simulatedPlatformId: `SIM-${rec.channel.toUpperCase().replace("_", "-")}-${crypto
        .randomBytes(3)
        .toString("hex")
        .toUpperCase()}`,
      status: "LIVE",
    }));

    const totalBudget = channels.reduce((sum, c) => sum + c.budget, 0);
    const totalEstimatedRegistrations = channels.reduce(
      (sum, c) => sum + c.estimatedRegistrations,
      0
    );

    const launch: LaunchRecord = {
      id: launchId,
      campaignId: campaign.id,
      eventTitle: campaign.brief.eventTitle,
      program: campaign.brief.program,
      eventDate: campaign.brief.eventDate,
      eventTime: campaign.brief.eventTime,
      launchedAt: now,
      launchedBy: { name: user.name, email: user.email, role: user.role },
      totalBudget,
      totalEstimatedRegistrations,
      registrationGoal: campaign.brief.registrationGoal,
      assetCount: campaign.assets.length,
      channels,
      status: "LIVE",
    };

    campaign.status = "LAUNCHED";
    campaign.launchRecordId = launch.id;
    campaign.updatedAt = now;
    db.launches.unshift(launch);

    recordAudit(db, {
      user,
      action: "CAMPAIGN_LAUNCHED",
      entityType: "launch",
      entityId: launch.id,
      campaignId: campaign.id,
      campaignTitle: campaign.brief.eventTitle,
      details: `Simulated launch completed for ${channels.length} channel(s) ($${totalBudget.toLocaleString()} budget, ~${totalEstimatedRegistrations} est. registrations, ${campaign.assets.length} approved assets).`,
      metadata: {
        launchId: launch.id,
        channels: channels.map((c) => ({
          channel: c.channel,
          simulatedPlatformId: c.simulatedPlatformId,
          budget: c.budget,
        })),
      },
    });

    return { campaign, launch };
  }).then((res) => {
    if ("__error" in res && res.__error) {
      throw res.__error;
    }
    return res as { campaign: CampaignRecord; launch: LaunchRecord };
  });
}

export async function updateCprConfig(
  nextConfig: Partial<ChannelCprConfig>,
  user: DemoUser
): Promise<{ cprConfig: ChannelCprConfig; recalculatedCampaigns: number }> {
  return mutateDatabase(async (db) => {
    const changes: string[] = [];
    (Object.keys(nextConfig) as ChannelKey[]).forEach((ch) => {
      const value = nextConfig[ch];
      if (value === undefined) return;
      if (!CHANNEL_MAP[ch]) {
        throw new WorkflowError(`Unknown channel: ${ch}`, 400, "INVALID_CHANNEL");
      }
      if (!Number.isFinite(value) || value < 1 || value > 5000) {
        throw new WorkflowError(
          `CPR for ${CHANNEL_MAP[ch].shortLabel} must be between $1 and $5,000.`,
          422,
          "INVALID_CPR"
        );
      }
      const rounded = Math.round(value * 100) / 100;
      if (db.cprConfig[ch] !== rounded) {
        changes.push(`${CHANNEL_MAP[ch].shortLabel}: $${db.cprConfig[ch]} → $${rounded}`);
        db.cprConfig[ch] = rounded;
      }
    });

    let recalculatedCampaigns = 0;
    for (const cmp of db.campaigns) {
      if (cmp.status === "LAUNCHED") continue;
      let touched = false;
      for (const rec of cmp.recommendations) {
        const nextCpr = db.cprConfig[rec.channel];
        if (rec.cprAtCalculation !== nextCpr) {
          rec.cprAtCalculation = nextCpr;
          rec.estimatedRegistrations = calculateEstimatedRegistrations(rec.budget, nextCpr);
          touched = true;
        }
      }
      if (touched) {
        cmp.updatedAt = new Date().toISOString();
        recalculatedCampaigns += 1;
      }
    }

    if (changes.length > 0) {
      recordAudit(db, {
        user,
        action: "CPR_CONFIG_UPDATED",
        entityType: "settings",
        entityId: "cpr-config",
        details: `Updated channel CPR settings (${changes.join(", ")}) and recalculated ${recalculatedCampaigns} active campaign(s).`,
      });
    }

    return { cprConfig: db.cprConfig, recalculatedCampaigns };
  });
}

export async function deleteCampaign(campaignId: string, user: DemoUser): Promise<void> {
  return mutateDatabase(async (db) => {
    const idx = db.campaigns.findIndex((c) => c.id === campaignId);
    if (idx === -1) {
      throw new WorkflowError("Campaign not found.", 404, "NOT_FOUND");
    }
    const [removed] = db.campaigns.splice(idx, 1);
    recordAudit(db, {
      user,
      action: "CAMPAIGN_DELETED",
      entityType: "campaign",
      entityId: removed.id,
      campaignId: removed.id,
      campaignTitle: removed.brief.eventTitle,
      details: `Deleted campaign "${removed.brief.eventTitle}".`,
    });
  });
}
