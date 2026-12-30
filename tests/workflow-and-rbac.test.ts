import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as getAudit } from "@/app/api/audit/route";
import { POST as approveAssetRoute } from "@/app/api/campaigns/[id]/assets/[assetId]/approve/route";
import { PATCH as editAssetRoute } from "@/app/api/campaigns/[id]/assets/[assetId]/route";
import { POST as approvePlanRoute } from "@/app/api/campaigns/[id]/approve-plan/route";
import { POST as launchRoute } from "@/app/api/campaigns/[id]/launch/route";
import { GET as getCampaigns, POST as createCampaignRoute } from "@/app/api/campaigns/route";
import { POST as chatPlanRoute } from "@/app/api/chat/plan/route";
import { GET as getLaunches } from "@/app/api/launches/route";
import { GET as getCpr, PUT as putCpr } from "@/app/api/settings/cpr/route";
import { buildSessionCookieHeader } from "@/lib/auth";
import { DEFAULT_CPR_CONFIG, DEMO_USERS, calculateEstimatedRegistrations } from "@/lib/config";
import { TemplateTextGenerator } from "@/lib/generators/template";
import { readDatabase } from "@/lib/store";
import { validateAsset } from "@/lib/validation";
import type { CampaignRecord, GoogleSearchCopyContent } from "@/types/domain";

const MARKETING_USER = DEMO_USERS.find((u) => u.role === "MARKETING")!;
const ADVISOR_USER = DEMO_USERS.find((u) => u.role === "ADMISSIONS_ADVISOR")!;

function makeAuthedRequest(
  url: string,
  userId: string | null,
  init: RequestInit = {}
): Request {
  const headers = new Headers(init.headers);
  if (userId) {
    headers.set("cookie", buildSessionCookieHeader(userId).split(";")[0]);
  }
  if (init.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  return new Request(url, { ...init, headers });
}

const sampleBrief = {
  eventType: "Webinar",
  program: "Online MBA",
  eventTitle: "Online MBA Spring Admissions Webinar",
  eventDate: "2027-02-14",
  eventTime: "18:30",
  targetAudience: "Working managers seeking career advancement",
  registrationGoal: 120,
  paidCampaignBudget: 4000,
};

let tmpDir: string;
let tmpDbFile: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "edmo360-test-"));
  tmpDbFile = path.join(tmpDir, "store.json");
  process.env.EDMO_DATA_FILE = tmpDbFile;
  process.env.EDMO_SKIP_SEED = "1";
  process.env.TEXT_GENERATOR_PROVIDER = "template";
});

afterEach(() => {
  delete process.env.EDMO_DATA_FILE;
  delete process.env.EDMO_SKIP_SEED;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("Workflow Enforcement, RBAC, Launch Gates & Audit Log", () => {
  it("7. blocks Admissions Advisor from accessing all planner API endpoints with HTTP 403", async () => {
    const endpoints = [
      () => getCampaigns(makeAuthedRequest("http://localhost/api/campaigns", ADVISOR_USER.id)),
      () =>
        createCampaignRoute(
          makeAuthedRequest("http://localhost/api/campaigns", ADVISOR_USER.id, {
            method: "POST",
            body: JSON.stringify({ brief: sampleBrief }),
          })
        ),
      () => getAudit(makeAuthedRequest("http://localhost/api/audit", ADVISOR_USER.id)),
      () => getLaunches(makeAuthedRequest("http://localhost/api/launches", ADVISOR_USER.id)),
      () => getCpr(makeAuthedRequest("http://localhost/api/settings/cpr", ADVISOR_USER.id)),
      () =>
        putCpr(
          makeAuthedRequest("http://localhost/api/settings/cpr", ADVISOR_USER.id, {
            method: "PUT",
            body: JSON.stringify({ cprConfig: { meta: 25 } }),
          })
        ),
      () =>
        chatPlanRoute(
          makeAuthedRequest("http://localhost/api/chat/plan", ADVISOR_USER.id, {
            method: "POST",
            body: JSON.stringify({ message: "Plan a webinar for Online MBA with $4,000" }),
          })
        ),
    ];

    for (const call of endpoints) {
      const res = await call();
      expect(res.status).toBe(403);
    }
  });

  it("8. rejects unauthenticated requests with HTTP 401", async () => {
    const res = await getCampaigns(makeAuthedRequest("http://localhost/api/campaigns", null));
    expect(res.status).toBe(401);
  });

  it("9. prevents launching while one or more required assets remain unapproved", async () => {
    // Create brief
    const createRes = await createCampaignRoute(
      makeAuthedRequest("http://localhost/api/campaigns", MARKETING_USER.id, {
        method: "POST",
        body: JSON.stringify({ brief: sampleBrief }),
      })
    );
    expect(createRes.status).toBe(201);
    const { campaign } = (await createRes.json()) as { campaign: CampaignRecord };

    // Approve plan
    const approvePlanRes = await approvePlanRoute(
      makeAuthedRequest(
        `http://localhost/api/campaigns/${campaign.id}/approve-plan`,
        MARKETING_USER.id,
        { method: "POST" }
      ),
      { params: Promise.resolve({ id: campaign.id }) }
    );
    expect(approvePlanRes.status).toBe(200);
    const planned = (await approvePlanRes.json()) as { campaign: CampaignRecord };

    // Approve only the FIRST asset, leave the rest unapproved
    const firstAsset = planned.campaign.assets[0];
    const approveOne = await approveAssetRoute(
      makeAuthedRequest(
        `http://localhost/api/campaigns/${campaign.id}/assets/${firstAsset.id}/approve`,
        MARKETING_USER.id,
        { method: "POST" }
      ),
      { params: Promise.resolve({ id: campaign.id, assetId: firstAsset.id }) }
    );
    expect(approveOne.status).toBe(200);

    // Attempt launch
    const launchRes = await launchRoute(
      makeAuthedRequest(
        `http://localhost/api/campaigns/${campaign.id}/launch`,
        MARKETING_USER.id,
        { method: "POST", body: JSON.stringify({ confirmed: true }) }
      ),
      { params: Promise.resolve({ id: campaign.id }) }
    );
    expect(launchRes.status).toBe(422);
    const payload = (await launchRes.json()) as { code: string; unapprovedAssets: unknown[] };
    expect(payload.code).toBe("LAUNCH_GATE_BLOCKED");
    expect(payload.unapprovedAssets.length).toBe(planned.campaign.assets.length - 1);
  });

  it("10. allows launch only after ALL required assets are approved AND confirmed: true", async () => {
    const createRes = await createCampaignRoute(
      makeAuthedRequest("http://localhost/api/campaigns", MARKETING_USER.id, {
        method: "POST",
        body: JSON.stringify({ brief: sampleBrief }),
      })
    );
    const { campaign } = (await createRes.json()) as { campaign: CampaignRecord };

    const approvePlanRes = await approvePlanRoute(
      makeAuthedRequest(
        `http://localhost/api/campaigns/${campaign.id}/approve-plan`,
        MARKETING_USER.id,
        { method: "POST" }
      ),
      { params: Promise.resolve({ id: campaign.id }) }
    );
    const planned = (await approvePlanRes.json()) as { campaign: CampaignRecord };

    // Only selected/approved channels should have generated ad copy (+1 landing +1 form)
    const approvedRecCount = planned.campaign.recommendations.filter((r) => r.approved).length;
    expect(planned.campaign.assets.length).toBe(approvedRecCount + 2);

    // Approve every required asset
    for (const asset of planned.campaign.assets) {
      const res = await approveAssetRoute(
        makeAuthedRequest(
          `http://localhost/api/campaigns/${campaign.id}/assets/${asset.id}/approve`,
          MARKETING_USER.id,
          { method: "POST" }
        ),
        { params: Promise.resolve({ id: campaign.id, assetId: asset.id }) }
      );
      expect(res.status).toBe(200);
    }

    // Attempt launch WITHOUT explicit confirmation
    const unconfirmed = await launchRoute(
      makeAuthedRequest(
        `http://localhost/api/campaigns/${campaign.id}/launch`,
        MARKETING_USER.id,
        { method: "POST", body: JSON.stringify({ confirmed: false }) }
      ),
      { params: Promise.resolve({ id: campaign.id }) }
    );
    expect(unconfirmed.status).toBe(400);

    // Launch WITH explicit confirmation
    const launchedRes = await launchRoute(
      makeAuthedRequest(
        `http://localhost/api/campaigns/${campaign.id}/launch`,
        MARKETING_USER.id,
        { method: "POST", body: JSON.stringify({ confirmed: true }) }
      ),
      { params: Promise.resolve({ id: campaign.id }) }
    );
    expect(launchedRes.status).toBe(200);
    const launchData = (await launchedRes.json()) as {
      campaign: CampaignRecord;
      launch: { status: string; channels: unknown[] };
    };
    expect(launchData.campaign.status).toBe("LAUNCHED");
    expect(launchData.launch.status).toBe("LIVE");
    expect(launchData.launch.channels.length).toBe(approvedRecCount);
  });

  it("11. creates persistent audit log entries for approvals, edits, and launches", async () => {
    const createRes = await createCampaignRoute(
      makeAuthedRequest("http://localhost/api/campaigns", MARKETING_USER.id, {
        method: "POST",
        body: JSON.stringify({ brief: sampleBrief }),
      })
    );
    const { campaign } = (await createRes.json()) as { campaign: CampaignRecord };

    const planRes = await approvePlanRoute(
      makeAuthedRequest(
        `http://localhost/api/campaigns/${campaign.id}/approve-plan`,
        MARKETING_USER.id,
        { method: "POST" }
      ),
      { params: Promise.resolve({ id: campaign.id }) }
    );
    const planned = (await planRes.json()) as { campaign: CampaignRecord };

    // Edit an asset
    const landing = planned.campaign.assets.find((a) => a.type === "landing_page")!;
    await editAssetRoute(
      makeAuthedRequest(
        `http://localhost/api/campaigns/${campaign.id}/assets/${landing.id}`,
        MARKETING_USER.id,
        {
          method: "PATCH",
          body: JSON.stringify({
            content: { ...landing.content, ctaText: "Reserve Your Seat Today" },
          }),
        }
      ),
      { params: Promise.resolve({ id: campaign.id, assetId: landing.id }) }
    );

    // Approve all assets
    for (const asset of planned.campaign.assets) {
      await approveAssetRoute(
        makeAuthedRequest(
          `http://localhost/api/campaigns/${campaign.id}/assets/${asset.id}/approve`,
          MARKETING_USER.id,
          { method: "POST" }
        ),
        { params: Promise.resolve({ id: campaign.id, assetId: asset.id }) }
      );
    }

    // Launch
    await launchRoute(
      makeAuthedRequest(
        `http://localhost/api/campaigns/${campaign.id}/launch`,
        MARKETING_USER.id,
        { method: "POST", body: JSON.stringify({ confirmed: true }) }
      ),
      { params: Promise.resolve({ id: campaign.id }) }
    );

    const db = await readDatabase();
    const actions = db.auditLog.map((e) => e.action);
    expect(actions).toContain("BRIEF_CREATED");
    expect(actions).toContain("PLAN_APPROVED");
    expect(actions).toContain("ASSET_EDITED");
    expect(actions).toContain("ASSET_APPROVED");
    expect(actions).toContain("CAMPAIGN_LAUNCHED");

    for (const entry of db.auditLog) {
      expect(entry.user.email).toBe(MARKETING_USER.email);
      expect(entry.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    }
  });

  it("12. blocks asset approval on server when an edit violates Google headline limit and resets prior approval", async () => {
    const createRes = await createCampaignRoute(
      makeAuthedRequest("http://localhost/api/campaigns", MARKETING_USER.id, {
        method: "POST",
        body: JSON.stringify({ brief: sampleBrief }),
      })
    );
    const { campaign } = (await createRes.json()) as { campaign: CampaignRecord };

    const planRes = await approvePlanRoute(
      makeAuthedRequest(
        `http://localhost/api/campaigns/${campaign.id}/approve-plan`,
        MARKETING_USER.id,
        { method: "POST" }
      ),
      { params: Promise.resolve({ id: campaign.id }) }
    );
    const planned = (await planRes.json()) as { campaign: CampaignRecord };

    const googleAsset = planned.campaign.assets.find((a) => a.channel === "google_search")!;
    // First approve valid asset
    const initialApprove = await approveAssetRoute(
      makeAuthedRequest(
        `http://localhost/api/campaigns/${campaign.id}/assets/${googleAsset.id}/approve`,
        MARKETING_USER.id,
        { method: "POST" }
      ),
      { params: Promise.resolve({ id: campaign.id, assetId: googleAsset.id }) }
    );
    expect(initialApprove.status).toBe(200);

    // Edit headline to exceed 30 chars
    const badContent: GoogleSearchCopyContent = {
      ...(googleAsset.content as GoogleSearchCopyContent),
      headlines: [
        "This Google Headline Is Definitely Way Too Long For Ads",
        "Connected University",
      ],
    };
    const editRes = await editAssetRoute(
      makeAuthedRequest(
        `http://localhost/api/campaigns/${campaign.id}/assets/${googleAsset.id}`,
        MARKETING_USER.id,
        { method: "PATCH", body: JSON.stringify({ content: badContent }) }
      ),
      { params: Promise.resolve({ id: campaign.id, assetId: googleAsset.id }) }
    );
    const edited = (await editRes.json()) as {
      asset: { status: string };
      issues: Array<{ rule: string }>;
    };
    expect(edited.asset.status).toBe("draft");
    expect(edited.issues.some((i) => i.rule === "GOOGLE_HEADLINE_LENGTH")).toBe(true);

    // Server must block re-approval with 422
    const blockedApprove = await approveAssetRoute(
      makeAuthedRequest(
        `http://localhost/api/campaigns/${campaign.id}/assets/${googleAsset.id}/approve`,
        MARKETING_USER.id,
        { method: "POST" }
      ),
      { params: Promise.resolve({ id: campaign.id, assetId: googleAsset.id }) }
    );
    expect(blockedApprove.status).toBe(422);
  });

  it("13. offline template generator creates 4-6 recommendations, compliant copy, and parses chat briefs without an API key", async () => {
    const gen = new TemplateTextGenerator();
    const recs = await gen.generateRecommendations(sampleBrief, DEFAULT_CPR_CONFIG);
    expect(recs.length).toBeGreaterThanOrEqual(4);
    expect(recs.length).toBeLessThanOrEqual(6);

    const googleCopy = await gen.generateChannelCopy(sampleBrief, "google_search", 0);
    expect(
      validateAsset({
        id: "t-gs",
        name: "Google Search Ad Copy",
        type: "ad_copy",
        content: googleCopy,
      })
    ).toHaveLength(0);

    const parsed = await gen.parseChatRequest(
      "Plan a webinar for the Online MBA on Jan 14 with $4,000."
    );
    expect(parsed.brief.eventType).toBe("Webinar");
    expect(parsed.brief.program).toBe("Online MBA");
    expect(parsed.brief.paidCampaignBudget).toBe(4000);
    expect(parsed.brief.eventDate).toMatch(/^\d{4}-01-14$/);
  });

  it("14. calculates estimated registrations accurately using CPR formula", () => {
    expect(calculateEstimatedRegistrations(1000, 40)).toBe(25);
    expect(calculateEstimatedRegistrations(1200, 28)).toBe(43);
    expect(calculateEstimatedRegistrations(0, 28)).toBe(0);
    expect(calculateEstimatedRegistrations(500, 0)).toBe(0);
  });
});
