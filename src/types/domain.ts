export type UserRole = "MARKETING" | "ADMISSIONS_ADVISOR";

export interface DemoUser {
  id: string;
  name: string;
  email: string; // @example.edu only
  role: UserRole;
  title: string;
  avatarInitials: string;
}

export type ChannelKey =
  | "meta"
  | "linkedin"
  | "google_search"
  | "retargeting"
  | "organic_social"
  | "email";

export type CampaignStatus =
  | "DRAFT_BRIEF"
  | "RECOMMENDATIONS_READY"
  | "PLAN_APPROVED"
  | "LAUNCHED";

export type AssetType = "ad_copy" | "landing_page" | "registration_form";

export type ValidationSeverity = "error";

export interface ValidationIssue {
  id: string;
  rule:
    | "GOOGLE_HEADLINE_LENGTH"
    | "GOOGLE_DESCRIPTION_LENGTH"
    | "PROHIBITED_PROMISE"
    | "MISSING_EMAIL_CONSENT"
    | "BRIEF_INVALID";
  severity: ValidationSeverity;
  assetId?: string;
  assetName: string;
  field: string;
  message: string;
  offendingValue?: string;
  suggestion: string;
}

export interface ChannelMeta {
  key: ChannelKey;
  label: string;
  shortLabel: string;
  category: "Paid Social" | "Paid Search" | "Retargeting" | "Owned";
  defaultCpr: number;
  description: string;
  color: string;
}

export type ChannelCprConfig = Record<ChannelKey, number>;

export interface EventBrief {
  eventType: string;
  program: string;
  eventTitle: string;
  eventDate: string; // YYYY-MM-DD
  eventTime: string; // HH:mm
  targetAudience: string;
  registrationGoal: number;
  paidCampaignBudget: number;
}

export interface CampaignRecommendation {
  id: string;
  channel: ChannelKey;
  channelLabel: string;
  targetAudience: string;
  rationale: string;
  budget: number;
  cprAtCalculation: number;
  estimatedRegistrations: number;
  selected: boolean;
  approved: boolean;
}

export interface GoogleSearchCopyContent {
  channel: "google_search";
  headlines: string[]; // Each max 30 chars
  descriptions: string[]; // Each max 90 chars
  displayPath: string;
  finalUrl: string;
}

export interface SocialOrGenericAdCopyContent {
  channel: Exclude<ChannelKey, "google_search">;
  headline: string;
  body: string;
  cta: string;
  subjectLine?: string; // Used for email
  preheader?: string; // Used for email
  visualBrief?: string;
}

export type AdCopyContent =
  | GoogleSearchCopyContent
  | SocialOrGenericAdCopyContent;

export interface LandingPageContent {
  headline: string;
  subheadline: string;
  heroDescription: string;
  highlights: string[];
  ctaText: string;
  eventDetailsNote: string;
  disclaimer: string;
}

export interface FormFieldConfig {
  id: string;
  key: string;
  label: string;
  type: "text" | "email" | "tel" | "select" | "consent";
  required: boolean;
  enabled: boolean;
  placeholder?: string;
  options?: string[];
  consentText?: string;
}

export interface RegistrationFormContent {
  title: string;
  description: string;
  submitLabel: string;
  confirmationMessage: string;
  fields: FormFieldConfig[];
}

export type AssetContent =
  | AdCopyContent
  | LandingPageContent
  | RegistrationFormContent;

export interface CampaignAsset {
  id: string;
  campaignId: string;
  type: AssetType;
  channel?: ChannelKey;
  name: string;
  status: "draft" | "approved";
  variationIndex: number;
  content: AssetContent;
  validationIssues: ValidationIssue[];
  approvedBy?: { name: string; email: string; role: UserRole };
  approvedAt?: string;
  updatedAt: string;
  createdAt: string;
  generatorProvider: "template" | "llm";
}

export interface LaunchedChannelSummary {
  recommendationId: string;
  channel: ChannelKey;
  channelLabel: string;
  budget: number;
  estimatedRegistrations: number;
  simulatedPlatformId: string;
  status: "LIVE";
}

export interface LaunchRecord {
  id: string;
  campaignId: string;
  eventTitle: string;
  program: string;
  eventDate: string;
  eventTime: string;
  launchedAt: string;
  launchedBy: { name: string; email: string; role: UserRole };
  totalBudget: number;
  totalEstimatedRegistrations: number;
  registrationGoal: number;
  assetCount: number;
  channels: LaunchedChannelSummary[];
  status: "LIVE";
}

export interface CampaignRecord {
  id: string;
  brief: EventBrief;
  status: CampaignStatus;
  recommendations: CampaignRecommendation[];
  assets: CampaignAsset[];
  planApprovedAt?: string;
  planApprovedBy?: { name: string; email: string; role: UserRole };
  launchRecordId?: string;
  createdBy: { name: string; email: string; role: UserRole };
  createdAt: string;
  updatedAt: string;
}

export type AuditAction =
  | "BRIEF_CREATED"
  | "BRIEF_UPDATED"
  | "RECOMMENDATIONS_GENERATED"
  | "RECOMMENDATION_UPDATED"
  | "CPR_CONFIG_UPDATED"
  | "PLAN_APPROVED"
  | "ASSETS_GENERATED"
  | "ASSET_EDITED"
  | "ASSET_REGENERATED"
  | "ASSET_APPROVED"
  | "ASSET_APPROVAL_BLOCKED"
  | "CAMPAIGN_LAUNCHED"
  | "CAMPAIGN_LAUNCH_BLOCKED"
  | "CAMPAIGN_DELETED"
  | "CHAT_PLAN_PARSED";

export interface AuditEvent {
  id: string;
  timestamp: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
  };
  action: AuditAction;
  entityType: "campaign" | "recommendation" | "asset" | "launch" | "settings" | "chat";
  entityId: string;
  campaignId?: string;
  campaignTitle?: string;
  details: string;
  metadata?: Record<string, unknown>;
}

export interface EdmoDatabase {
  version: number;
  cprConfig: ChannelCprConfig;
  campaigns: CampaignRecord[];
  launches: LaunchRecord[];
  auditLog: AuditEvent[];
}

export interface ParsedChatBrief {
  brief: Partial<EventBrief>;
  confidenceNotes: string[];
  missingFields: string[];
  rawMessage: string;
  suggestedSummary: string;
  generatorProvider: "template" | "llm";
}
