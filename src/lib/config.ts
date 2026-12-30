import type { ChannelCprConfig, ChannelKey, ChannelMeta, DemoUser } from "@/types/domain";

export const INSTITUTION_NAME = "Connected University";
export const PLATFORM_NAME = "EDMO 360";
export const APP_TITLE = "Campaign Planner";

export const GOOGLE_HEADLINE_MAX = 30;
export const GOOGLE_DESCRIPTION_MAX = 90;

export const EVENT_TYPES = [
  "Webinar",
  "Virtual Information Session",
  "Virtual Open House",
  "Campus Tour",
  "Graduate Program Workshop",
  "Application Clinic",
] as const;

export const PROGRAMS = [
  "Online MBA",
  "MS in Data Science",
  "BS in Computer Science",
  "RN to BSN",
  "Master of Public Health",
  "Certificate in AI Engineering",
  "MS in Cybersecurity",
  "Master of Education (M.Ed.)",
] as const;

export const DEMO_USERS: DemoUser[] = [
  {
    id: "usr-marketing-1",
    name: "Maya Patel",
    email: "maya.patel@example.edu",
    role: "MARKETING",
    title: "Senior Enrollment Marketing Manager",
    avatarInitials: "MP",
  },
  {
    id: "usr-marketing-2",
    name: "Elena Chen",
    email: "elena.chen@example.edu",
    role: "MARKETING",
    title: "Digital Campaign Strategist",
    avatarInitials: "EC",
  },
  {
    id: "usr-advisor-1",
    name: "Daniel Brooks",
    email: "daniel.brooks@example.edu",
    role: "ADMISSIONS_ADVISOR",
    title: "Admissions Advisor",
    avatarInitials: "DB",
  },
];

export const DEFAULT_USER_ID = DEMO_USERS[0].id;

export const CHANNELS: ChannelMeta[] = [
  {
    key: "meta",
    label: "Meta (Facebook & Instagram)",
    shortLabel: "Meta",
    category: "Paid Social",
    defaultCpr: 28,
    description: "Visual feed and story placements tailored to working professionals and prospective students.",
    color: "#2563eb",
  },
  {
    key: "linkedin",
    label: "LinkedIn",
    shortLabel: "LinkedIn",
    category: "Paid Social",
    defaultCpr: 48,
    description: "Role, industry, and degree-level targeting ideal for graduate and career-advancing programs.",
    color: "#0a66c2",
  },
  {
    key: "google_search",
    label: "Google Search",
    shortLabel: "Google Search",
    category: "Paid Search",
    defaultCpr: 40,
    description: "High-intent search capture for prospects actively comparing programs and event dates.",
    color: "#0f766e",
  },
  {
    key: "retargeting",
    label: "Retargeting",
    shortLabel: "Retargeting",
    category: "Retargeting",
    defaultCpr: 20,
    description: "Re-engages program page visitors and incomplete inquiry starters across display networks.",
    color: "#7c3aed",
  },
  {
    key: "organic_social",
    label: "Organic Social",
    shortLabel: "Organic Social",
    category: "Owned",
    defaultCpr: 12,
    description: "University social channels, faculty spotlights, and boosted campus community posts.",
    color: "#d97706",
  },
  {
    key: "email",
    label: "Email",
    shortLabel: "Email",
    category: "Owned",
    defaultCpr: 8,
    description: "Nurture sends to opted-in inquiry lists, event alumni, and prospective student segments.",
    color: "#059669",
  },
];

export const CHANNEL_MAP: Record<ChannelKey, ChannelMeta> = CHANNELS.reduce(
  (acc, ch) => {
    acc[ch.key] = ch;
    return acc;
  },
  {} as Record<ChannelKey, ChannelMeta>
);

export const DEFAULT_CPR_CONFIG: ChannelCprConfig = CHANNELS.reduce(
  (acc, ch) => {
    acc[ch.key] = ch.defaultCpr;
    return acc;
  },
  {} as ChannelCprConfig
);

export function calculateEstimatedRegistrations(budget: number, cpr: number): number {
  if (!Number.isFinite(budget) || budget <= 0) return 0;
  if (!Number.isFinite(cpr) || cpr <= 0) return 0;
  return Math.round(budget / cpr);
}
