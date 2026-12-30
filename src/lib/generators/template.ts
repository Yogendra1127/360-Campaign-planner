import {
  EVENT_TYPES,
  GOOGLE_DESCRIPTION_MAX,
  GOOGLE_HEADLINE_MAX,
  INSTITUTION_NAME,
  PROGRAMS,
} from "@/lib/config";
import { formatEventDate, formatEventTime } from "@/lib/format";
import type {
  AdCopyContent,
  ChannelCprConfig,
  ChannelKey,
  EventBrief,
  GoogleSearchCopyContent,
  LandingPageContent,
  ParsedChatBrief,
  RegistrationFormContent,
} from "@/types/domain";
import type { RecommendationDraft, TextGenerator } from "@/lib/generators/types";

function truncate(text: string, maxLen: number): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen).trimEnd();
  const lastSpace = sliced.lastIndexOf(" ");
  if (lastSpace > maxLen * 0.55) {
    return sliced.slice(0, lastSpace).trimEnd();
  }
  return sliced;
}

function shortProgramName(program: string): string {
  return program
    .replace(/^Master of Science in /i, "MS ")
    .replace(/^Bachelor of Science in /i, "BS ")
    .replace(/^Master of /i, "M. ")
    .replace(/^Certificate in /i, "")
    .replace(/\s+\([^)]+\)$/, "")
    .trim();
}

function buildUrlSlug(program: string): string {
  return program
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

/**
 * Fully offline, deterministic template-based text generator.
 * Guarantees policy-compliant higher-ed copy and Google Search length limits
 * across every generated variation without needing an external API key.
 */
export class TemplateTextGenerator implements TextGenerator {
  readonly providerName = "template" as const;
  readonly displayName = "Offline Template Engine";

  async generateRecommendations(
    brief: EventBrief,
    _cprConfig: ChannelCprConfig
  ): Promise<RecommendationDraft[]> {
    const budget = Math.max(0, Math.round(brief.paidCampaignBudget));
    const isGradOrOnline =
      /mba|ms |master|certificate|online|data|cyber|public health/i.test(brief.program);
    const isUndergrad = /bs |bachelor|rn to bsn/i.test(brief.program);

    // Choose 5 or 6 tailored recommendations based on brief attributes (always 4–6!)
    const weights: Array<{
      channel: ChannelKey;
      weight: number;
      selected: boolean;
      targetAudience: string;
      rationale: string;
    }> = isGradOrOnline
      ? [
          {
            channel: "linkedin",
            weight: 0.3,
            selected: true,
            targetAudience: `${brief.targetAudience} with 2+ years of industry experience seeking career advancement.`,
            rationale: `LinkedIn excels for ${brief.program} events by targeting specific job titles, seniority levels, and degree backgrounds directly in-feed.`,
          },
          {
            channel: "google_search",
            weight: 0.25,
            selected: true,
            targetAudience: `High-intent prospects searching for "${brief.program}", flexible formats, and ${brief.eventType.toLowerCase()} dates.`,
            rationale: `Captures prospective students actively comparing accredited ${brief.program} options at the exact moment they search.`,
          },
          {
            channel: "meta",
            weight: 0.2,
            selected: true,
            targetAudience: `${brief.targetAudience} aged 24–44 engaging with continuing education and professional growth content.`,
            rationale: `Broad reach with strong cost-per-registration efficiency for driving event RSVPs through visual storytelling and mobile-first lead flows.`,
          },
          {
            channel: "retargeting",
            weight: 0.12,
            selected: true,
            targetAudience: `Recent ${INSTITUTION_NAME} ${brief.program} web visitors and started-but-unsubmitted inquiry leads from the past 45 days.`,
            rationale: `Delivers the lowest paid CPR by reminding warm prospects who already expressed interest to lock in their ${brief.eventType.toLowerCase()} seat.`,
          },
          {
            channel: "email",
            weight: 0.08,
            selected: true,
            targetAudience: `Opted-in ${INSTITUTION_NAME} prospective student CRM segment and past event attendees interested in ${brief.program}.`,
            rationale: `Direct owned-channel invitations consistently convert high-intent inquiry records into registrations with minimal incremental spend.`,
          },
          {
            channel: "organic_social",
            weight: 0.05,
            selected: false,
            targetAudience: `Current ${INSTITUTION_NAME} followers, alumni network, and faculty community across LinkedIn and Instagram.`,
            rationale: `Adds authentic faculty-led visibility and word-of-mouth referrals to supplement paid acquisition leading up to ${formatEventDate(brief.eventDate)}.`,
          },
        ]
      : [
          {
            channel: "meta",
            weight: 0.3,
            selected: true,
            targetAudience: `${brief.targetAudience} browsing Instagram and Facebook mobile feeds.`,
            rationale: `Primary discovery channel for ${isUndergrad ? "undergraduate and transfer" : "prospective"} learners, pairing campus visuals with quick RSVP calls to action.`,
          },
          {
            channel: "google_search",
            weight: 0.26,
            selected: true,
            targetAudience: `Active searchers looking for ${brief.program} degree details, scholarships, and ${brief.eventType.toLowerCase()} registration.`,
            rationale: `Captures motivated students ready to connect with ${INSTITUTION_NAME} admissions before deadlines.`,
          },
          {
            channel: "retargeting",
            weight: 0.16,
            selected: true,
            targetAudience: `Visitors to ${INSTITUTION_NAME} program, tuition, and admissions pages in the past 30 days.`,
            rationale: `Keeps the upcoming ${brief.eventType.toLowerCase()} top of mind for prospects who already visited our site.`,
          },
          {
            channel: "email",
            weight: 0.1,
            selected: true,
            targetAudience: `Opted-in prospective student list and high school/community college counselor contacts.`,
            rationale: `High-efficiency owned channel to drive early registrations and send timely event reminders.`,
          },
          {
            channel: "organic_social",
            weight: 0.08,
            selected: true,
            targetAudience: `${INSTITUTION_NAME} followers, current student ambassadors, and regional education groups.`,
            rationale: `Humanizes the ${brief.program} community through student stories and event countdown posts.`,
          },
          {
            channel: "linkedin",
            weight: 0.1,
            selected: false,
            targetAudience: `Working adults, transfer candidates, and education advisors exploring ${brief.program}.`,
            rationale: `Optional supplemental channel for reaching adult learners and career switchers with higher professional intent.`,
          },
        ];

    // Allocate budget cleanly across selected+unselected or distribute paid budget proportionally to selected weights
    // Actually distribute full paid budget cleanly so the sum of selected budgets equals paidCampaignBudget.
    const selectedWeights = weights.filter((w) => w.selected);
    const totalSelectedWeight = selectedWeights.reduce((sum, w) => sum + w.weight, 0);

    let remaining = budget;
    return weights.map((item) => {
      let itemBudget = 0;
      if (budget > 0) {
        if (item.selected) {
          const isLastSelected =
            selectedWeights[selectedWeights.length - 1]?.channel === item.channel;
          if (isLastSelected) {
            itemBudget = Math.max(0, remaining);
          } else {
            itemBudget = Math.round((budget * (item.weight / totalSelectedWeight)) / 10) * 10;
            itemBudget = Math.min(itemBudget, remaining);
            remaining -= itemBudget;
          }
        } else {
          // Give unselected optional recommendation a suggested modest allocation so toggling it on is immediately useful
          itemBudget = Math.max(100, Math.round((budget * 0.1) / 10) * 10);
        }
      }

      return {
        channel: item.channel,
        targetAudience: item.targetAudience,
        rationale: item.rationale,
        budget: itemBudget,
        selected: item.selected,
      };
    });
  }

  async generateChannelCopy(
    brief: EventBrief,
    channel: ChannelKey,
    variationIndex: number
  ): Promise<AdCopyContent> {
    const v = variationIndex % 3;
    const dateLabel = formatEventDate(brief.eventDate);
    const timeLabel = formatEventTime(brief.eventTime);
    const shortProg = shortProgramName(brief.program);
    const slug = buildUrlSlug(brief.program);

    if (channel === "google_search") {
      const headlineSets: string[][] = [
        [
          truncate(`${shortProg} ${brief.eventType}`, GOOGLE_HEADLINE_MAX),
          truncate(`${INSTITUTION_NAME} Event`, GOOGLE_HEADLINE_MAX),
          truncate(`Save Your Seat Online`, GOOGLE_HEADLINE_MAX),
        ],
        [
          truncate(`Explore Our ${shortProg}`, GOOGLE_HEADLINE_MAX),
          truncate(`Meet ${shortProg} Faculty`, GOOGLE_HEADLINE_MAX),
          truncate(`RSVP for Free Today`, GOOGLE_HEADLINE_MAX),
        ],
        [
          truncate(`${shortProg} Live Q&A`, GOOGLE_HEADLINE_MAX),
          truncate(`Admissions & Aid Overview`, GOOGLE_HEADLINE_MAX),
          truncate(`Register for Live Session`, GOOGLE_HEADLINE_MAX),
        ],
      ];

      const descriptionSets: string[][] = [
        [
          truncate(
            `Join our live ${shortProg} session on ${dateLabel}. Explore curriculum, tuition & Q&A.`,
            GOOGLE_DESCRIPTION_MAX
          ),
          truncate(
            `Connect with ${INSTITUTION_NAME} faculty and admissions staff. Reserve your free spot now.`,
            GOOGLE_DESCRIPTION_MAX
          ),
        ],
        [
          truncate(
            `Curious about the ${shortProg}? Attend our ${dateLabel} event to learn admissions steps.`,
            GOOGLE_DESCRIPTION_MAX
          ),
          truncate(
            `Hear flexible schedule details and financial aid options from our advising team.`,
            GOOGLE_DESCRIPTION_MAX
          ),
        ],
        [
          truncate(
            `Learn how ${INSTITUTION_NAME}'s ${shortProg} supports your goals. Live Q&A ${dateLabel}.`,
            GOOGLE_DESCRIPTION_MAX
          ),
          truncate(
            `Get program insights, application timelines, and next steps. Register online today.`,
            GOOGLE_DESCRIPTION_MAX
          ),
        ],
      ];

      const content: GoogleSearchCopyContent = {
        channel: "google_search",
        headlines: headlineSets[v],
        descriptions: descriptionSets[v],
        displayPath: truncate(`events/${slug}`, 30),
        finalUrl: `https://admissions.connected.example.edu/events/${slug}`,
      };
      return content;
    }

    if (channel === "linkedin") {
      const variants = [
        {
          headline: `Advance Your Next Chapter: ${brief.program} ${brief.eventType}`,
          body: `Ready to explore how ${INSTITUTION_NAME}'s ${brief.program} fits your career and schedule? Join program faculty and enrollment advisors on ${dateLabel} at ${timeLabel} for an interactive session covering curriculum highlights, flexible formats, financial aid resources, and admissions requirements. Bring your questions for live Q&A.`,
          cta: "Register on LinkedIn",
          visualBrief: "Clean navy editorial card featuring faculty headshot, program badge, and event date pill.",
        },
        {
          headline: `Inside the ${brief.program} — Live Faculty & Admissions Briefing`,
          body: `Evaluating graduate or professional programs takes clear answers. On ${dateLabel} (${timeLabel}), ${INSTITUTION_NAME} hosts "${brief.eventTitle}" so ${brief.targetAudience.toLowerCase()} can preview coursework, speak directly with our team, and review upcoming application deadlines.`,
          cta: "Save Your Seat",
          visualBrief: "Split layout with modern laptop workspace photo on the left and clear session schedule on the right.",
        },
        {
          headline: `Considering ${brief.program}? Join Us Live on ${dateLabel}`,
          body: `Take 45 minutes to compare coursework, time commitments, and support services at ${INSTITUTION_NAME}. Our ${brief.eventType.toLowerCase()} gives you transparent guidance on preparing a strong application and navigating funding options — without pressure.`,
          cta: "RSVP Today",
          visualBrief: "Minimalist typographic graphic highlighting 3 session takeaways and Connected University crest.",
        },
      ];
      return { channel: "linkedin", ...variants[v] };
    }

    if (channel === "meta") {
      const variants = [
        {
          headline: `Explore ${brief.program} at ${INSTITUTION_NAME}`,
          body: `Thinking about taking the next step in your education? Join our free ${brief.eventType.toLowerCase()} on ${dateLabel} at ${timeLabel}! Meet faculty, explore flexible learning options, and get your admissions questions answered live.`,
          cta: "Register Free",
          visualBrief: "1:1 vibrant campus-inspired visual with student collaboration photo and date overlay.",
        },
        {
          headline: `Your Questions, Answered Live: ${shortProg} ${brief.eventType}`,
          body: `Wondering how to balance coursework, deadlines, and life? Tune in to "${brief.eventTitle}" on ${dateLabel}. Our ${INSTITUTION_NAME} advisors will walk through curriculum, financial aid, and how to submit a thoughtful application.`,
          cta: "Reserve My Spot",
          visualBrief: "4:5 vertical story carousel highlighting Faculty Q&A, Curriculum Snapshot, and RSVP button.",
        },
        {
          headline: `See If ${brief.program} Is Right for You`,
          body: `Skip the guesswork. Connect directly with the ${INSTITUTION_NAME} team on ${dateLabel} at ${timeLabel} to discover what makes our ${brief.program} community unique and explore resources designed to support working learners.`,
          cta: "Sign Up Now",
          visualBrief: "Short animated card with event countdown badge and bright university accent framing.",
        },
      ];
      return { channel: "meta", ...variants[v] };
    }

    if (channel === "retargeting") {
      const variants = [
        {
          headline: `Still Exploring ${shortProg}? Join Us ${dateLabel}`,
          body: `You recently checked out ${INSTITUTION_NAME}'s ${brief.program}. Take the next easy step by joining "${brief.eventTitle}" on ${dateLabel} at ${timeLabel} for live faculty Q&A and application guidance.`,
          cta: "Claim Your Seat",
          visualBrief: "Crisp display banner with clean reminder copy, university logo, and high-contrast RSVP button.",
        },
        {
          headline: `Get Your ${shortProg} Questions Answered Live`,
          body: `Still comparing programs or wondering about deadlines and tuition? Our upcoming ${brief.eventType.toLowerCase()} on ${dateLabel} brings faculty and financial aid counselors straight to your screen.`,
          cta: "Register Now",
          visualBrief: "Two-frame animated display unit showing 'Questions about tuition?' then 'Join Live Q&A'.",
        },
        {
          headline: `Don't Miss Our ${shortProg} ${brief.eventType}`,
          body: `Seats are filling for ${dateLabel} at ${timeLabel}. Join prospective peers and ${INSTITUTION_NAME} advisors to review program expectations, student support, and upcoming term dates.`,
          cta: "Finish RSVP",
          visualBrief: "Minimalist retargeting card featuring event time pill and subtle emerald accent border.",
        },
      ];
      return { channel: "retargeting", ...variants[v] };
    }

    if (channel === "organic_social") {
      const variants = [
        {
          headline: `Join Our Upcoming ${brief.program} ${brief.eventType}`,
          body: `Curious what studying ${brief.program} at ${INSTITUTION_NAME} really looks like? Save the date — ${dateLabel} at ${timeLabel} — for "${brief.eventTitle}." Faculty and advisors will share curriculum highlights and answer your questions live. Link in bio to register! #ConnectedUniversity #HigherEd`,
          cta: "Register via Link",
          visualBrief: "Authentic behind-the-scenes faculty photo with warm campus tones and caption sticker.",
        },
        {
          headline: `Faculty Spotlight + Live Q&A: ${shortProg}`,
          body: `Have questions about coursework, schedules, or preparing your application? Our ${brief.program} faculty are going live on ${dateLabel} at ${timeLabel} to walk you through everything you need to know to plan your next move. Tag a friend who should join!`,
          cta: "RSVP Free",
          visualBrief: "Quote card from faculty director paired with event date and clean social branding.",
        },
        {
          headline: `Save the Date: ${dateLabel} | ${brief.eventTitle}`,
          body: `Whether you're just beginning to research ${brief.program} or ready to review application steps, our ${brief.eventType.toLowerCase()} is a relaxed, informative way to meet the ${INSTITUTION_NAME} community. Reserve your free spot today!`,
          cta: "Join the Session",
          visualBrief: "Calendar-style square post displaying date, time, and 'Live Q&A Included' pill.",
        },
      ];
      return { channel: "organic_social", ...variants[v] };
    }

    // Email channel
    const emailVariants = [
      {
        subjectLine: `You're invited: ${brief.eventTitle} (${dateLabel})`,
        preheader: `Explore ${brief.program} curriculum, financial aid, and live Q&A with faculty.`,
        headline: `Explore ${brief.program} Live with ${INSTITUTION_NAME}`,
        body: `Hi there,\n\nWe'd love to invite you to "${brief.eventTitle}" on ${dateLabel} at ${timeLabel}.\n\nDuring this interactive ${brief.eventType.toLowerCase()}, our ${brief.program} faculty and admissions team will walk through:\n• Core curriculum and flexible pacing options\n• Application requirements, deadlines, and preparation tips\n• Tuition transparency and financial aid resources\n• Open live Q&A tailored to your goals\n\nWhether you are exploring your options or actively planning an application, this session is designed to give you clear, helpful next steps.\n\nWarm regards,\n${INSTITUTION_NAME} Enrollment Team\nadmissions@example.edu`,
        cta: "Reserve Your Free Seat",
      },
      {
        subjectLine: `Questions about ${shortProg}? Join our live session on ${dateLabel}`,
        preheader: `Meet advisors and faculty from ${INSTITUTION_NAME} — registration is free.`,
        headline: `Get Clear Answers on ${brief.program}`,
        body: `Hello,\n\nChoosing the right program is a meaningful decision — and we're here to help you evaluate your fit with confidence.\n\nJoin ${INSTITUTION_NAME} on ${dateLabel} at ${timeLabel} for our ${brief.eventType.toLowerCase()}: "${brief.eventTitle}." You'll hear directly from faculty about the learning experience, student support services, and upcoming application milestones.\n\nReserve your seat in under a minute and receive a calendar invite right away.\n\nBest,\nConnected University Admissions\nadmissions@example.edu`,
        cta: "RSVP Now",
      },
      {
        subjectLine: `Save your seat: Inside ${INSTITUTION_NAME}'s ${shortProg}`,
        preheader: `Curriculum overview, funding resources, and admissions Q&A on ${dateLabel}.`,
        headline: `Inside ${brief.program}: Live ${brief.eventType}`,
        body: `Hi there,\n\nMark your calendar for ${dateLabel} at ${timeLabel}! We're hosting "${brief.eventTitle}" to give ${brief.targetAudience.toLowerCase()} an inside look at ${INSTITUTION_NAME}'s ${brief.program}.\n\nYou'll leave with a practical overview of coursework, admissions review criteria, and key resources to support your application journey.\n\nWe look forward to connecting with you.\n\nSincerely,\n${INSTITUTION_NAME} Marketing & Admissions\nadmissions@example.edu`,
        cta: "Save My Spot",
      },
    ];
    return { channel: "email", ...emailVariants[v] };
  }

  async generateLandingPage(
    brief: EventBrief,
    variationIndex: number
  ): Promise<LandingPageContent> {
    const v = variationIndex % 3;
    const dateLabel = formatEventDate(brief.eventDate);
    const timeLabel = formatEventTime(brief.eventTime);

    const variants: LandingPageContent[] = [
      {
        headline: brief.eventTitle,
        subheadline: `Discover how ${INSTITUTION_NAME}'s ${brief.program} supports ${brief.targetAudience.toLowerCase()}`,
        heroDescription: `Join us on ${dateLabel} at ${timeLabel} for a live, interactive ${brief.eventType.toLowerCase()}. Meet program faculty, explore flexible coursework designed for real schedules, review financial aid pathways, and get practical tips for building a thoughtful application.`,
        highlights: [
          `Program deep dive into ${brief.program} curriculum and learning outcomes`,
          `Live Q&A with ${INSTITUTION_NAME} faculty and enrollment advisors`,
          "Overview of admissions requirements, timelines, and scholarship resources",
          "Dedicated support resources for career exploration and student success",
        ],
        ctaText: "Reserve Your Free Seat",
        eventDetailsNote: `Live session hosted by ${INSTITUTION_NAME} · ${dateLabel} at ${timeLabel} · Free registration`,
        disclaimer: `Attendance at this informational event does not guarantee admission to ${INSTITUTION_NAME}. Admission decisions are based on a holistic review of completed application materials.`,
      },
      {
        headline: `Take a Closer Look at Our ${brief.program}`,
        subheadline: `${brief.eventTitle} — Live on ${dateLabel} at ${timeLabel}`,
        heroDescription: `Evaluating your next educational step should feel straightforward. During this ${brief.eventType.toLowerCase()}, our team answers your most important questions about course format, time commitment, tuition planning, and student advising at ${INSTITUTION_NAME}.`,
        highlights: [
          "Real-world curriculum structure and capstone or applied project options",
          "Transparent breakdown of tuition, payment plans, and financial aid",
          "Step-by-step admissions timeline for upcoming enrollment terms",
          "Direct conversation with advisors who support students from inquiry to graduation",
        ],
        ctaText: "Save My Spot",
        eventDetailsNote: `Hosted online via Connected University Events · ${dateLabel}, ${timeLabel}`,
        disclaimer: `Event participation is informational only and does not guarantee admission or specific career outcomes. Contact admissions@example.edu for program requirements.`,
      },
      {
        headline: `Connect with ${brief.program} Faculty & Advisors`,
        subheadline: `Free ${brief.eventType} hosted by ${INSTITUTION_NAME}`,
        heroDescription: `Designed specifically for ${brief.targetAudience.toLowerCase()}, "${brief.eventTitle}" gives you an inside view of student life, academic expectations, and community support within our ${brief.program}. Reserve your seat and submit questions ahead of the live broadcast.`,
        highlights: [
          "Faculty-led walkthrough of core courses and flexible pacing",
          "Admissions checklist and tips for a well-prepared application",
          "Student support services, academic coaching, and alumni networking overview",
          "Optional recording link sent to registered attendees after the session",
        ],
        ctaText: "Register Today",
        eventDetailsNote: `${dateLabel} · ${timeLabel} · Questions? Email events@example.edu`,
        disclaimer: `All program details are subject to university catalog policies. Attending this event does not guarantee admission or employment placement.`,
      },
    ];

    return variants[v];
  }

  async generateRegistrationForm(
    brief: EventBrief,
    variationIndex: number
  ): Promise<RegistrationFormContent> {
    const v = variationIndex % 2;
    const dateLabel = formatEventDate(brief.eventDate);
    const timeLabel = formatEventTime(brief.eventTime);

    return {
      title:
        v === 0
          ? `Register for ${brief.eventTitle}`
          : `RSVP — ${brief.program} ${brief.eventType}`,
      description: `Reserve your spot for ${dateLabel} at ${timeLabel}. We'll send joining instructions and a calendar invite to your email address.`,
      submitLabel: v === 0 ? "Complete Registration" : "Confirm My RSVP",
      confirmationMessage: `Thank you for registering with ${INSTITUTION_NAME}! Your confirmation and joining link will be sent from events@example.edu shortly.`,
      fields: [
        {
          id: "fld-first-name",
          key: "first_name",
          label: "First Name",
          type: "text",
          required: true,
          enabled: true,
          placeholder: "Jordan",
        },
        {
          id: "fld-last-name",
          key: "last_name",
          label: "Last Name",
          type: "text",
          required: true,
          enabled: true,
          placeholder: "Rivera",
        },
        {
          id: "fld-email",
          key: "email",
          label: "Email Address",
          type: "email",
          required: true,
          enabled: true,
          placeholder: "jordan.rivera@example.edu",
        },
        {
          id: "fld-phone",
          key: "phone",
          label: "Mobile Phone (optional)",
          type: "tel",
          required: false,
          enabled: true,
          placeholder: "(555) 234-5678",
        },
        {
          id: "fld-start-term",
          key: "intended_term",
          label: "Target Start Term",
          type: "select",
          required: false,
          enabled: true,
          options: ["Spring 2027", "Summer 2027", "Fall 2027", "Just Exploring"],
        },
        {
          id: "fld-email-consent",
          key: "email_consent",
          label: "Email Communications Consent",
          type: "consent",
          required: true,
          enabled: true,
          consentText: `Yes, I consent to receive event reminders and informational emails about ${brief.program} and admissions updates from ${INSTITUTION_NAME} (unsubscribe anytime).`,
        },
      ],
    };
  }

  async parseChatRequest(message: string): Promise<ParsedChatBrief> {
    const text = message.trim();
    const confidenceNotes: string[] = [];
    const missingFields: string[] = [];
    const brief: Partial<EventBrief> = {};

    // 1. Parse event type
    const lower = text.toLowerCase();
    let matchedType: string | undefined;
    if (lower.includes("webinar")) matchedType = "Webinar";
    else if (lower.includes("open house")) matchedType = "Virtual Open House";
    else if (lower.includes("campus tour") || lower.includes("tour")) matchedType = "Campus Tour";
    else if (lower.includes("workshop")) matchedType = "Graduate Program Workshop";
    else if (lower.includes("clinic")) matchedType = "Application Clinic";
    else if (lower.includes("info session") || lower.includes("information session")) {
      matchedType = "Virtual Information Session";
    } else {
      matchedType = EVENT_TYPES.find((t) => lower.includes(t.toLowerCase()));
    }
    if (matchedType) {
      brief.eventType = matchedType;
      confidenceNotes.push(`Detected event type: ${matchedType}`);
    } else {
      brief.eventType = "Webinar";
      missingFields.push("eventType");
      confidenceNotes.push("No event type specified; defaulted to Webinar.");
    }

    // 2. Parse program
    let matchedProgram = PROGRAMS.find((p) => lower.includes(p.toLowerCase()));
    if (!matchedProgram) {
      if (/\bonline\s+mba\b/i.test(text) || /\bmba\b/i.test(text)) matchedProgram = "Online MBA";
      else if (/\bdata\s+science\b/i.test(text)) matchedProgram = "MS in Data Science";
      else if (/\bcybersecurity\b|\bcyber\b/i.test(text)) matchedProgram = "MS in Cybersecurity";
      else if (/\bcomputer\s+science\b|\bcs\b/i.test(text)) matchedProgram = "BS in Computer Science";
      else if (/\brn\s*to\s*bsn\b|\bnursing\b/i.test(text)) matchedProgram = "RN to BSN";
      else if (/\bpublic\s+health\b|\bmph\b/i.test(text)) matchedProgram = "Master of Public Health";
      else if (/\bai\s+engineering\b|\bai\s+cert/i.test(text)) {
        matchedProgram = "Certificate in AI Engineering";
      } else if (/\beducation\b|\bm\.?ed/i.test(text)) {
        matchedProgram = "Master of Education (M.Ed.)";
      }
    }
    if (matchedProgram) {
      brief.program = matchedProgram;
      confidenceNotes.push(`Detected program: ${matchedProgram}`);
    } else {
      const forMatch = text.match(/for\s+(?:the\s+|our\s+)?([A-Z][A-Za-z0-9\s.&()-]{2,40}?)(?=\s+(?:on|with|targeting|for|at|goal)\b|[.,]|$)/);
      if (forMatch?.[1]) {
        brief.program = forMatch[1].trim();
        confidenceNotes.push(`Extracted program: ${brief.program}`);
      } else {
        missingFields.push("program");
      }
    }

    // 3. Parse budget (e.g. $4,000, $4k, 4000 budget)
    const budgetMatch = text.match(/\$\s?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(k)?/i);
    if (budgetMatch) {
      const raw = Number(budgetMatch[1].replace(/,/g, ""));
      const multiplier = budgetMatch[2] ? 1000 : 1;
      brief.paidCampaignBudget = Math.round(raw * multiplier);
      confidenceNotes.push(`Detected paid budget: $${brief.paidCampaignBudget.toLocaleString()}`);
    } else {
      const wordBudget = text.match(/budget\s+(?:of\s+)?(\d{3,6})/i);
      if (wordBudget) {
        brief.paidCampaignBudget = Number(wordBudget[1]);
        confidenceNotes.push(`Detected paid budget: $${brief.paidCampaignBudget.toLocaleString()}`);
      } else {
        brief.paidCampaignBudget = 3500;
        missingFields.push("paidCampaignBudget");
        confidenceNotes.push("No budget specified; suggested default of $3,500.");
      }
    }

    // 4. Parse registration goal (e.g. "goal of 150", "150 registrations", "120 attendees")
    const goalMatch =
      text.match(/goal\s+(?:of\s+)?(\d{2,5})/i) ||
      text.match(/(\d{2,5})\s+(?:registrations?|rsvps?|attendees?|leads?)/i);
    if (goalMatch) {
      brief.registrationGoal = Number(goalMatch[1]);
      confidenceNotes.push(`Detected registration goal: ${brief.registrationGoal}`);
    } else if (brief.paidCampaignBudget && brief.paidCampaignBudget > 0) {
      // Reasonable blended CPR (~$28) estimate rounded to nearest 5
      brief.registrationGoal = Math.max(25, Math.round(brief.paidCampaignBudget / 28 / 5) * 5);
      confidenceNotes.push(
        `Estimated registration goal from budget: ${brief.registrationGoal} registrations.`
      );
    } else {
      brief.registrationGoal = 100;
      missingFields.push("registrationGoal");
    }

    // 5. Parse date (YYYY-MM-DD or "Jan 14", "January 14, 2027", "Feb 5")
    const isoDate = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
    const monthNames: Record<string, number> = {
      jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2,
      apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6,
      aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9,
      nov: 10, november: 10, dec: 11, december: 11,
    };
    if (isoDate) {
      brief.eventDate = isoDate[1];
      confidenceNotes.push(`Detected event date: ${brief.eventDate}`);
    } else {
      const mMatch = text.match(
        /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d{2}))?\b/i
      );
      if (mMatch) {
        const monthIdx = monthNames[mMatch[1].toLowerCase()];
        const day = Number(mMatch[2]);
        const now = new Date();
        let year = mMatch[3] ? Number(mMatch[3]) : now.getFullYear();
        const candidate = new Date(Date.UTC(year, monthIdx, day));
        if (!mMatch[3] && candidate.getTime() < now.getTime() - 86400000) {
          year += 1;
        }
        const finalDate = new Date(Date.UTC(year, monthIdx, day));
        if (!Number.isNaN(finalDate.getTime())) {
          brief.eventDate = finalDate.toISOString().slice(0, 10);
          confidenceNotes.push(`Detected event date: ${brief.eventDate}`);
        }
      } else {
        const fallback = new Date(Date.now() + 21 * 86400000);
        brief.eventDate = fallback.toISOString().slice(0, 10);
        missingFields.push("eventDate");
        confidenceNotes.push(`No date detected; defaulted to ${brief.eventDate}.`);
      }
    }

    // 6. Parse time (e.g. "6:30 PM", "7pm", "18:00")
    const time12 = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
    const time24 = text.match(/\b([01]\d|2[0-3]):([0-5]\d)\b/);
    if (time12) {
      let h = Number(time12[1]);
      const m = Number(time12[2] ?? "0");
      const mer = time12[3].toLowerCase();
      if (mer === "pm" && h < 12) h += 12;
      if (mer === "am" && h === 12) h = 0;
      brief.eventTime = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      confidenceNotes.push(`Detected event time: ${formatEventTime(brief.eventTime)}`);
    } else if (time24) {
      brief.eventTime = `${time24[1]}:${time24[2]}`;
      confidenceNotes.push(`Detected event time: ${formatEventTime(brief.eventTime)}`);
    } else {
      brief.eventTime = "18:30";
      confidenceNotes.push("Defaulted event time to 6:30 PM ET.");
    }

    // 7. Audience & Title
    const audienceMatch = text.match(
      /(?:targeting|audience\s+is|aimed\s+at)\s+([^.,;]+)/i
    );
    if (audienceMatch?.[1]) {
      brief.targetAudience = audienceMatch[1].trim();
      confidenceNotes.push(`Detected audience: ${brief.targetAudience}`);
    } else if (brief.program) {
      brief.targetAudience = /mba|ms |master|certificate/i.test(brief.program)
        ? `Working professionals and prospective graduate students interested in ${brief.program}`
        : `Prospective students and career-focused learners exploring ${brief.program}`;
    }

    if (brief.program && brief.eventType) {
      brief.eventTitle = `${brief.program} ${brief.eventType}: Inside Connected University`;
    } else if (brief.eventType) {
      brief.eventTitle = `Connected University ${brief.eventType}`;
    }

    const summaryParts: string[] = [];
    if (brief.eventType) summaryParts.push(brief.eventType);
    if (brief.program) summaryParts.push(`for ${brief.program}`);
    if (brief.eventDate) summaryParts.push(`on ${formatEventDate(brief.eventDate)}`);
    if (brief.paidCampaignBudget !== undefined) {
      summaryParts.push(`with $${brief.paidCampaignBudget.toLocaleString()} paid budget`);
    }
    if (brief.registrationGoal !== undefined) {
      summaryParts.push(`targeting ${brief.registrationGoal} registrations`);
    }

    return {
      brief,
      confidenceNotes,
      missingFields,
      rawMessage: text,
      suggestedSummary: `Drafted ${summaryParts.join(" ")}. Review and confirm the brief before generating recommendations.`,
      generatorProvider: "template",
    };
  }
}
