import { z } from "zod";
import { GOOGLE_DESCRIPTION_MAX, GOOGLE_HEADLINE_MAX } from "@/lib/config";
import type {
  AdCopyContent,
  CampaignAsset,
  CampaignRecord,
  EventBrief,
  LandingPageContent,
  RegistrationFormContent,
  ValidationIssue,
} from "@/types/domain";

export const eventBriefSchema = z.object({
  eventType: z.string().trim().min(2, "Event type is required.").max(80),
  program: z.string().trim().min(2, "Program is required.").max(120),
  eventTitle: z
    .string()
    .trim()
    .min(5, "Event title must be at least 5 characters.")
    .max(140, "Event title must be 140 characters or fewer."),
  eventDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Event date must use YYYY-MM-DD format.")
    .refine((val) => {
      const d = new Date(`${val}T00:00:00Z`);
      if (Number.isNaN(d.getTime())) return false;
      return d.toISOString().slice(0, 10) === val;
    }, "Please enter a valid calendar date."),
  eventTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Event time must use 24-hour HH:mm format."),
  targetAudience: z
    .string()
    .trim()
    .min(5, "Target audience description must be at least 5 characters.")
    .max(300, "Target audience must be 300 characters or fewer."),
  registrationGoal: z.coerce
    .number({ invalid_type_error: "Registration goal must be a number." })
    .int("Registration goal must be a whole number.")
    .min(10, "Registration goal must be at least 10.")
    .max(50000, "Registration goal cannot exceed 50,000."),
  paidCampaignBudget: z.coerce
    .number({ invalid_type_error: "Paid campaign budget must be a number." })
    .min(0, "Paid campaign budget cannot be negative.")
    .max(1000000, "Paid campaign budget cannot exceed $1,000,000."),
});

export function validateEventBrief(input: unknown): {
  valid: boolean;
  data?: EventBrief;
  issues: ValidationIssue[];
} {
  const result = eventBriefSchema.safeParse(input);
  if (result.success) {
    return { valid: true, data: result.data, issues: [] };
  }
  const issues: ValidationIssue[] = result.error.issues.map((issue, idx) => ({
    id: `brief-${idx}-${issue.path.join(".")}`,
    rule: "BRIEF_INVALID",
    severity: "error",
    assetName: "Event Brief",
    field: issue.path.join(".") || "brief",
    message: issue.message,
    suggestion: "Review and correct the highlighted event brief field.",
  }));
  return { valid: false, issues };
}

/**
 * Patterns that promise admission or guaranteed outcomes.
 * Checked against text after stripping safe negative disclaimers such as
 * "admission is not guaranteed" or "does not guarantee admission".
 */
const PROHIBITED_PROMISE_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  {
    label: "guaranteed admission / acceptance",
    regex:
      /\b(?:guarantee(?:d|s|ing)?|assured?|certain|automatic|promise(?:d|s|ing)?)\s+(?:your\s+)?(?:admission|admittance|acceptance|enrollment|seat\s+in\s+the\s+program|entry)\b/i,
  },
  {
    label: "admission/acceptance guaranteed",
    regex: /\b(?:admission|admittance|acceptance|enrollment)\s+(?:is\s+|will\s+be\s+)?(?:guaranteed|assured|automatic|certain)\b/i,
  },
  {
    label: "100% acceptance / admission rate",
    regex: /\b100%\s+(?:acceptance|admission|admitted|job\s+placement|placement|hired|employment|graduation)\b/i,
  },
  {
    label: "guaranteed job / career / salary outcome",
    regex:
      /\b(?:guarantee(?:d|s|ing)?|promise(?:d|s|ing)?|assured?)\s+(?:a\s+|your\s+)?(?:job|career|placement|employment|promotion|raise|salary|income|six[- ]figure\s+salary|graduation|degree)\b/i,
  },
  {
    label: "will definitely be admitted / hired",
    regex: /\b(?:will|are\s+sure\s+to|definitely\s+will)\s+(?:definitely\s+)?(?:be\s+)?(?:admitted|accepted|hired|placed|promoted|earn\s+\$)\b/i,
  },
  {
    label: "everyone is accepted / admitted",
    regex: /\b(?:everyone|every\s+applicant|all\s+applicants)\s+(?:is|are|will\s+be)\s+(?:accepted|admitted|guaranteed\s+a\s+job)\b/i,
  },
  {
    label: "no risk of rejection",
    regex: /\b(?:zero|no)\s+(?:chance|risk)\s+of\s+rejection\b/i,
  },
  {
    label: "we promise you'll get in",
    regex: /\bwe\s+promise\s+(?:you(?:'ll|\s+will)\s+)?(?:get\s+in|be\s+admitted|be\s+accepted|get\s+hired)\b/i,
  },
];

const SAFE_DISCLAIMER_REGEX =
  /\b(?:not|never|no|doesn't|does\s+not|cannot|can't)\s+(?:be\s+)?(?:guaranteed?|promised?|assured?)\b|\b(?:guaranteed?|promised?)\s+not\b|\bno\s+guarantee\s+of\s+(?:admission|acceptance|employment|job|placement|outcomes?)\b|\bdoes\s+not\s+guarantee\s+(?:admission|acceptance|employment|job|placement|outcomes?)\b/gi;

export function findProhibitedPromises(text: string): Array<{ match: string; label: string }> {
  if (!text || typeof text !== "string") return [];
  // Replace explicit non-guarantee disclaimers with spaces of equal intent so they don't false-positive.
  const sanitized = text.replace(SAFE_DISCLAIMER_REGEX, " [DISCLAIMER_OK] ");
  const findings: Array<{ match: string; label: string }> = [];
  const seen = new Set<string>();

  for (const pattern of PROHIBITED_PROMISE_PATTERNS) {
    const match = sanitized.match(pattern.regex);
    if (match && match[0]) {
      const normalized = match[0].toLowerCase();
      if (!seen.has(normalized)) {
        seen.add(normalized);
        findings.push({ match: match[0], label: pattern.label });
      }
    }
  }
  return findings;
}

export function validateGoogleHeadline(
  headline: string,
  index: number,
  assetId: string | undefined,
  assetName: string
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const trimmed = headline.trim();
  if (trimmed.length === 0) {
    issues.push({
      id: `${assetId ?? "gs"}-hl-${index}-empty`,
      rule: "GOOGLE_HEADLINE_LENGTH",
      severity: "error",
      assetId,
      assetName,
      field: `Headline ${index + 1}`,
      message: `Google Search headline ${index + 1} cannot be empty.`,
      suggestion: `Enter a concise headline of up to ${GOOGLE_HEADLINE_MAX} characters.`,
    });
  } else if (trimmed.length > GOOGLE_HEADLINE_MAX) {
    issues.push({
      id: `${assetId ?? "gs"}-hl-${index}-len`,
      rule: "GOOGLE_HEADLINE_LENGTH",
      severity: "error",
      assetId,
      assetName,
      field: `Headline ${index + 1}`,
      message: `Google Search headline ${index + 1} is ${trimmed.length} characters (limit is ${GOOGLE_HEADLINE_MAX}).`,
      offendingValue: trimmed,
      suggestion: `Shorten Headline ${index + 1} by ${trimmed.length - GOOGLE_HEADLINE_MAX} character(s) to fit the ${GOOGLE_HEADLINE_MAX}-character limit.`,
    });
  }
  return issues;
}

export function validateGoogleDescription(
  description: string,
  index: number,
  assetId: string | undefined,
  assetName: string
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const trimmed = description.trim();
  if (trimmed.length === 0) {
    issues.push({
      id: `${assetId ?? "gs"}-desc-${index}-empty`,
      rule: "GOOGLE_DESCRIPTION_LENGTH",
      severity: "error",
      assetId,
      assetName,
      field: `Description ${index + 1}`,
      message: `Google Search description ${index + 1} cannot be empty.`,
      suggestion: `Enter a description of up to ${GOOGLE_DESCRIPTION_MAX} characters.`,
    });
  } else if (trimmed.length > GOOGLE_DESCRIPTION_MAX) {
    issues.push({
      id: `${assetId ?? "gs"}-desc-${index}-len`,
      rule: "GOOGLE_DESCRIPTION_LENGTH",
      severity: "error",
      assetId,
      assetName,
      field: `Description ${index + 1}`,
      message: `Google Search description ${index + 1} is ${trimmed.length} characters (limit is ${GOOGLE_DESCRIPTION_MAX}).`,
      offendingValue: trimmed,
      suggestion: `Shorten Description ${index + 1} by ${trimmed.length - GOOGLE_DESCRIPTION_MAX} character(s) to fit the ${GOOGLE_DESCRIPTION_MAX}-character limit.`,
    });
  }
  return issues;
}

function checkTextFieldForPromises(
  text: string | undefined,
  field: string,
  assetId: string | undefined,
  assetName: string,
  issues: ValidationIssue[]
): void {
  if (!text) return;
  const findings = findProhibitedPromises(text);
  for (const f of findings) {
    issues.push({
      id: `${assetId ?? "asset"}-promise-${field}-${issues.length}`,
      rule: "PROHIBITED_PROMISE",
      severity: "error",
      assetId,
      assetName,
      field,
      message: `Copy in "${field}" contains a prohibited admission or guaranteed-outcome claim ("${f.match}").`,
      offendingValue: f.match,
      suggestion:
        "Replace outcome guarantees with compliant admissions language (e.g., 'Learn about admissions requirements' or 'Explore career resources').",
    });
  }
}

export function validateAdCopy(
  content: AdCopyContent,
  assetId: string | undefined,
  assetName: string
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (content.channel === "google_search") {
    content.headlines.forEach((hl, i) => {
      issues.push(...validateGoogleHeadline(hl, i, assetId, assetName));
      checkTextFieldForPromises(hl, `Headline ${i + 1}`, assetId, assetName, issues);
    });
    content.descriptions.forEach((desc, i) => {
      issues.push(...validateGoogleDescription(desc, i, assetId, assetName));
      checkTextFieldForPromises(desc, `Description ${i + 1}`, assetId, assetName, issues);
    });
  } else {
    checkTextFieldForPromises(content.headline, "Headline", assetId, assetName, issues);
    checkTextFieldForPromises(content.body, "Body Copy", assetId, assetName, issues);
    checkTextFieldForPromises(content.cta, "Call to Action", assetId, assetName, issues);
    checkTextFieldForPromises(content.subjectLine, "Subject Line", assetId, assetName, issues);
    checkTextFieldForPromises(content.preheader, "Preheader", assetId, assetName, issues);
  }

  return issues;
}

export function validateLandingPage(
  content: LandingPageContent,
  assetId: string | undefined,
  assetName: string
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  checkTextFieldForPromises(content.headline, "Headline", assetId, assetName, issues);
  checkTextFieldForPromises(content.subheadline, "Subheadline", assetId, assetName, issues);
  checkTextFieldForPromises(content.heroDescription, "Hero Description", assetId, assetName, issues);
  content.highlights.forEach((h, i) => {
    checkTextFieldForPromises(h, `Highlight ${i + 1}`, assetId, assetName, issues);
  });
  checkTextFieldForPromises(content.ctaText, "CTA Button Text", assetId, assetName, issues);
  checkTextFieldForPromises(content.eventDetailsNote, "Event Details Note", assetId, assetName, issues);
  checkTextFieldForPromises(content.disclaimer, "Disclaimer", assetId, assetName, issues);
  return issues;
}

export function hasValidEmailConsentField(content: RegistrationFormContent): boolean {
  if (!Array.isArray(content.fields)) return false;
  return content.fields.some((f) => {
    if (!f.enabled) return false;
    const isConsentType = f.type === "consent";
    const keyLower = (f.key || "").toLowerCase();
    const labelLower = (f.label || "").toLowerCase();
    const textLower = (f.consentText || "").toLowerCase();
    const isEmailConsentSemantic =
      keyLower.includes("email_consent") ||
      keyLower.includes("emailconsent") ||
      (isConsentType &&
        (labelLower.includes("email") ||
          textLower.includes("email") ||
          keyLower.includes("consent")));
    const hasLabelOrText = Boolean((f.consentText || f.label || "").trim());
    return isConsentType && isEmailConsentSemantic && hasLabelOrText;
  });
}

export function validateRegistrationForm(
  content: RegistrationFormContent,
  assetId: string | undefined,
  assetName: string
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!hasValidEmailConsentField(content)) {
    issues.push({
      id: `${assetId ?? "form"}-email-consent-missing`,
      rule: "MISSING_EMAIL_CONSENT",
      severity: "error",
      assetId,
      assetName,
      field: "Email Consent Field",
      message: "Registration form must include an enabled email-consent field with descriptive consent text.",
      suggestion: "Add or enable the Email Consent checkbox field before approving the registration form.",
    });
  }

  checkTextFieldForPromises(content.title, "Form Title", assetId, assetName, issues);
  checkTextFieldForPromises(content.description, "Form Description", assetId, assetName, issues);
  checkTextFieldForPromises(content.submitLabel, "Submit Button Label", assetId, assetName, issues);
  checkTextFieldForPromises(content.confirmationMessage, "Confirmation Message", assetId, assetName, issues);
  content.fields.forEach((f) => {
    if (f.enabled) {
      checkTextFieldForPromises(f.consentText, `Field: ${f.label}`, assetId, assetName, issues);
    }
  });

  return issues;
}

export function validateAsset(asset: Pick<CampaignAsset, "id" | "name" | "type" | "content">): ValidationIssue[] {
  switch (asset.type) {
    case "ad_copy":
      return validateAdCopy(asset.content as AdCopyContent, asset.id, asset.name);
    case "landing_page":
      return validateLandingPage(asset.content as LandingPageContent, asset.id, asset.name);
    case "registration_form":
      return validateRegistrationForm(asset.content as RegistrationFormContent, asset.id, asset.name);
    default:
      return [];
  }
}

export function validateCampaignForLaunch(campaign: CampaignRecord): {
  eligible: boolean;
  reasons: string[];
  validationIssues: ValidationIssue[];
  unapprovedAssets: Array<{ id: string; name: string; type: string }>;
} {
  const reasons: string[] = [];
  const validationIssues: ValidationIssue[] = [];
  const unapprovedAssets: Array<{ id: string; name: string; type: string }> = [];

  if (campaign.status === "LAUNCHED") {
    reasons.push("This campaign has already been launched.");
  }

  if (campaign.status !== "PLAN_APPROVED" && campaign.status !== "LAUNCHED") {
    reasons.push("The campaign plan must be approved before launching.");
  }

  const approvedRecs = campaign.recommendations.filter((r) => r.approved && r.selected);
  if (approvedRecs.length === 0) {
    reasons.push("At least one campaign channel must be selected and approved.");
  }

  // Must have at least landing page + registration form + one ad_copy per approved recommendation
  const hasLandingPage = campaign.assets.some((a) => a.type === "landing_page");
  const hasRegistrationForm = campaign.assets.some((a) => a.type === "registration_form");
  if (!hasLandingPage) reasons.push("Landing page asset is missing.");
  if (!hasRegistrationForm) reasons.push("Registration form asset is missing.");

  for (const rec of approvedRecs) {
    const hasAdCopy = campaign.assets.some((a) => a.type === "ad_copy" && a.channel === rec.channel);
    if (!hasAdCopy) {
      reasons.push(`Ad copy asset for approved channel "${rec.channelLabel}" is missing.`);
    }
  }

  for (const asset of campaign.assets) {
    const assetIssues = validateAsset(asset);
    if (assetIssues.length > 0) {
      validationIssues.push(...assetIssues);
    }
    if (asset.status !== "approved") {
      unapprovedAssets.push({ id: asset.id, name: asset.name, type: asset.type });
    }
  }

  if (unapprovedAssets.length > 0) {
    reasons.push(
      `${unapprovedAssets.length} required asset(s) remain unapproved: ${unapprovedAssets
        .map((a) => a.name)
        .join(", ")}.`
    );
  }

  if (validationIssues.length > 0) {
    reasons.push(
      `${validationIssues.length} policy/validation error(s) detected across campaign assets.`
    );
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    validationIssues,
    unapprovedAssets,
  };
}
