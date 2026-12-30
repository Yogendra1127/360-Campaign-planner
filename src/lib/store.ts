import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  CHANNEL_MAP,
  DEFAULT_CPR_CONFIG,
  DEMO_USERS,
  calculateEstimatedRegistrations,
} from "@/lib/config";
import { TemplateTextGenerator } from "@/lib/generators/template";
import { validateAsset } from "@/lib/validation";
import type {
  CampaignAsset,
  CampaignRecord,
  EdmoDatabase,
  EventBrief,
} from "@/types/domain";

const DB_VERSION = 1;

function resolveDataFilePath(): string {
  if (process.env.EDMO_DATA_FILE && process.env.EDMO_DATA_FILE.trim()) {
    return path.resolve(process.env.EDMO_DATA_FILE.trim());
  }
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), "edmo360-store.json");
  }
  return path.join(process.cwd(), "data", "edmo360-store.json");
}

function ensureDirectoryWritable(filePath: string): string {
  const dir = path.dirname(filePath);
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
    return filePath;
  } catch {
    const fallback = path.join(os.tmpdir(), path.basename(filePath) || "edmo360-store.json");
    fs.mkdirSync(path.dirname(fallback), { recursive: true });
    return fallback;
  }
}

export async function createSeedDatabase(): Promise<EdmoDatabase> {
  const now = new Date();
  const futureDate = new Date(now.getTime() + 18 * 86400000).toISOString().slice(0, 10);
  const createdAt = new Date(now.getTime() - 2 * 3600000).toISOString();
  const approvedPlanAt = new Date(now.getTime() - 90 * 60000).toISOString();
  const maya = DEMO_USERS[0];
  const elena = DEMO_USERS[1];
  const generator = new TemplateTextGenerator();

  const sampleBrief: EventBrief = {
    eventType: "Virtual Information Session",
    program: "MS in Data Science",
    eventTitle: "MS in Data Science: Spring Cohort Info Session & Faculty Q&A",
    eventDate: futureDate,
    eventTime: "18:30",
    targetAudience: "Working analysts, engineers, and quantitative career changers",
    registrationGoal: 120,
    paidCampaignBudget: 3600,
  };

  const campaignId = "cmp-seed-msds-spring";
  const recDrafts = await generator.generateRecommendations(sampleBrief, DEFAULT_CPR_CONFIG);
  const recommendations = recDrafts.map((d, i) => {
    const cpr = DEFAULT_CPR_CONFIG[d.channel];
    return {
      id: `rec-seed-${i + 1}`,
      channel: d.channel,
      channelLabel: CHANNEL_MAP[d.channel].label,
      targetAudience: d.targetAudience,
      rationale: d.rationale,
      budget: d.budget,
      cprAtCalculation: cpr,
      estimatedRegistrations: calculateEstimatedRegistrations(d.budget, cpr),
      selected: d.selected,
      approved: d.selected,
    };
  });

  const assets: CampaignAsset[] = [];
  for (const rec of recommendations.filter((r) => r.approved && r.selected)) {
    const content = await generator.generateChannelCopy(sampleBrief, rec.channel, 0);
    const asset: CampaignAsset = {
      id: `ast-seed-${rec.channel}`,
      campaignId,
      type: "ad_copy",
      channel: rec.channel,
      name: `${CHANNEL_MAP[rec.channel].shortLabel} Ad Copy`,
      status: rec.channel === "meta" || rec.channel === "email" ? "approved" : "draft",
      variationIndex: 0,
      content,
      validationIssues: [],
      createdAt: approvedPlanAt,
      updatedAt: approvedPlanAt,
      generatorProvider: "template",
    };
    asset.validationIssues = validateAsset(asset);
    if (asset.status === "approved") {
      asset.approvedBy = { name: maya.name, email: maya.email, role: maya.role };
      asset.approvedAt = new Date(now.getTime() - 45 * 60000).toISOString();
    }
    assets.push(asset);
  }

  const landingContent = await generator.generateLandingPage(sampleBrief, 0);
  const landingAsset: CampaignAsset = {
    id: "ast-seed-landing",
    campaignId,
    type: "landing_page",
    name: "Event Landing Page",
    status: "draft",
    variationIndex: 0,
    content: landingContent,
    validationIssues: [],
    createdAt: approvedPlanAt,
    updatedAt: approvedPlanAt,
    generatorProvider: "template",
  };
  landingAsset.validationIssues = validateAsset(landingAsset);
  assets.push(landingAsset);

  const formContent = await generator.generateRegistrationForm(sampleBrief, 0);
  const formAsset: CampaignAsset = {
    id: "ast-seed-reg-form",
    campaignId,
    type: "registration_form",
    name: "Registration Form",
    status: "draft",
    variationIndex: 0,
    content: formContent,
    validationIssues: [],
    createdAt: approvedPlanAt,
    updatedAt: approvedPlanAt,
    generatorProvider: "template",
  };
  formAsset.validationIssues = validateAsset(formAsset);
  assets.push(formAsset);

  const seedCampaign: CampaignRecord = {
    id: campaignId,
    brief: sampleBrief,
    status: "PLAN_APPROVED",
    recommendations,
    assets,
    planApprovedAt: approvedPlanAt,
    planApprovedBy: { name: maya.name, email: maya.email, role: maya.role },
    createdBy: { name: elena.name, email: elena.email, role: elena.role },
    createdAt,
    updatedAt: new Date(now.getTime() - 45 * 60000).toISOString(),
  };

  return {
    version: DB_VERSION,
    cprConfig: { ...DEFAULT_CPR_CONFIG },
    campaigns: [seedCampaign],
    launches: [],
    auditLog: [
      {
        id: `aud-seed-4`,
        timestamp: new Date(now.getTime() - 45 * 60000).toISOString(),
        user: { id: maya.id, name: maya.name, email: maya.email, role: maya.role },
        action: "ASSET_APPROVED",
        entityType: "asset",
        entityId: "ast-seed-email",
        campaignId,
        campaignTitle: sampleBrief.eventTitle,
        details: "Approved Email Ad Copy after passing all server-side compliance checks.",
      },
      {
        id: `aud-seed-3`,
        timestamp: new Date(now.getTime() - 50 * 60000).toISOString(),
        user: { id: maya.id, name: maya.name, email: maya.email, role: maya.role },
        action: "ASSET_APPROVED",
        entityType: "asset",
        entityId: "ast-seed-meta",
        campaignId,
        campaignTitle: sampleBrief.eventTitle,
        details: "Approved Meta Ad Copy after passing all server-side compliance checks.",
      },
      {
        id: `aud-seed-2`,
        timestamp: approvedPlanAt,
        user: { id: maya.id, name: maya.name, email: maya.email, role: maya.role },
        action: "PLAN_APPROVED",
        entityType: "campaign",
        entityId: campaignId,
        campaignId,
        campaignTitle: sampleBrief.eventTitle,
        details: `Approved 5 channel options ($3,600 total budget) and generated ${assets.length} campaign assets.`,
      },
      {
        id: `aud-seed-1`,
        timestamp: createdAt,
        user: { id: elena.id, name: elena.name, email: elena.email, role: elena.role },
        action: "BRIEF_CREATED",
        entityType: "campaign",
        entityId: campaignId,
        campaignId,
        campaignTitle: sampleBrief.eventTitle,
        details: `Created event brief for ${sampleBrief.program} (${sampleBrief.eventType}) and generated 6 recommendations.`,
      },
    ],
  };
}

export async function readDatabase(): Promise<EdmoDatabase> {
  const targetPath = ensureDirectoryWritable(resolveDataFilePath());
  if (!fs.existsSync(targetPath)) {
    const emptyOrSeed =
      process.env.EDMO_SKIP_SEED === "1"
        ? {
            version: DB_VERSION,
            cprConfig: { ...DEFAULT_CPR_CONFIG },
            campaigns: [],
            launches: [],
            auditLog: [],
          }
        : await createSeedDatabase();
    writeDatabaseSync(targetPath, emptyOrSeed);
    return emptyOrSeed;
  }

  try {
    const raw = fs.readFileSync(targetPath, "utf8");
    const parsed = JSON.parse(raw) as EdmoDatabase;
    return {
      version: parsed.version ?? DB_VERSION,
      cprConfig: { ...DEFAULT_CPR_CONFIG, ...(parsed.cprConfig ?? {}) },
      campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [],
      launches: Array.isArray(parsed.launches) ? parsed.launches : [],
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
    };
  } catch {
    const recovered = await createSeedDatabase();
    writeDatabaseSync(targetPath, recovered);
    return recovered;
  }
}

function writeDatabaseSync(targetPath: string, db: EdmoDatabase): void {
  const safePath = ensureDirectoryWritable(targetPath);
  const tmpPath = `${safePath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmpPath, safePath);
}

export async function writeDatabase(db: EdmoDatabase): Promise<void> {
  writeDatabaseSync(resolveDataFilePath(), db);
}

export async function mutateDatabase<T>(
  mutator: (db: EdmoDatabase) => Promise<T> | T
): Promise<T> {
  const db = await readDatabase();
  const result = await mutator(db);
  await writeDatabase(db);
  return result;
}
