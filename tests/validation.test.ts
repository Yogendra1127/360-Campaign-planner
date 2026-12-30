import { describe, expect, it } from "vitest";
import {
  findProhibitedPromises,
  validateAdCopy,
  validateGoogleDescription,
  validateGoogleHeadline,
  validateLandingPage,
  validateRegistrationForm,
} from "@/lib/validation";
import type {
  GoogleSearchCopyContent,
  LandingPageContent,
  RegistrationFormContent,
} from "@/types/domain";

describe("Validation Rules — Google Search, Compliance Promises, and Email Consent", () => {
  it("1. accepts a Google Search headline at the exact 30-character limit", () => {
    const thirtyCharHeadline = "Online MBA Live Info Session!!"; // 30 chars
    expect(thirtyCharHeadline.length).toBe(30);

    const issues = validateGoogleHeadline(
      thirtyCharHeadline,
      0,
      "ast-gs-1",
      "Google Search Ad Copy"
    );
    expect(issues).toHaveLength(0);
  });

  it("2. rejects a Google Search headline exceeding 30 characters", () => {
    const thirtyOneCharHeadline = "Online MBA Live Info Session!!!"; // 31 chars
    expect(thirtyOneCharHeadline.length).toBe(31);

    const content: GoogleSearchCopyContent = {
      channel: "google_search",
      headlines: [thirtyOneCharHeadline, "Connected University"],
      descriptions: ["Join our live Online MBA session to explore curriculum and financial aid."],
      displayPath: "events/online-mba",
      finalUrl: "https://admissions.connected.example.edu/events/online-mba",
    };

    const issues = validateAdCopy(content, "ast-gs-1", "Google Search Ad Copy");
    expect(issues.some((i) => i.rule === "GOOGLE_HEADLINE_LENGTH")).toBe(true);
    expect(issues.some((i) => i.field === "Headline 1")).toBe(true);
  });

  it("3. accepts a Google Search description at the exact 90-character limit", () => {
    const ninetyCharDesc =
      "Join our live Online MBA webinar to explore coursework, tuition details, and live Q&A now."; // 90 chars
    expect(ninetyCharDesc.length).toBe(90);

    const issues = validateGoogleDescription(
      ninetyCharDesc,
      0,
      "ast-gs-1",
      "Google Search Ad Copy"
    );
    expect(issues).toHaveLength(0);
  });

  it("4. rejects a Google Search description exceeding 90 characters", () => {
    const ninetyOneCharDesc =
      "Join our live Online MBA webinar to explore coursework, tuition details, and live Q&A now!!"; // 91 chars
    expect(ninetyOneCharDesc.length).toBe(91);

    const issues = validateGoogleDescription(
      ninetyOneCharDesc,
      1,
      "ast-gs-1",
      "Google Search Ad Copy"
    );
    expect(issues).toHaveLength(1);
    expect(issues[0].rule).toBe("GOOGLE_DESCRIPTION_LENGTH");
    expect(issues[0].field).toBe("Description 2");
  });

  it("5. rejects copy promising admission or guaranteed outcomes across ad copy and landing pages", () => {
    expect(findProhibitedPromises("Enroll today for guaranteed admission!").length).toBeGreaterThan(0);
    expect(findProhibitedPromises("Graduates enjoy 100% job placement.").length).toBeGreaterThan(0);
    expect(findProhibitedPromises("We promise you'll get in this fall.").length).toBeGreaterThan(0);

    // Explicit non-guarantee disclaimers must NOT trigger false positives
    expect(
      findProhibitedPromises("Attendance does not guarantee admission to Connected University.")
    ).toHaveLength(0);

    const badLanding: LandingPageContent = {
      headline: "Online MBA Open House",
      subheadline: "Attend to receive automatic acceptance to our program",
      heroDescription: "Earn a guaranteed job right after graduation with our flexible degree.",
      highlights: ["Meet faculty"],
      ctaText: "RSVP Now",
      eventDetailsNote: "Live webinar",
      disclaimer: "Standard admissions review applies.",
    };

    const issues = validateLandingPage(badLanding, "ast-lp", "Event Landing Page");
    const promiseIssues = issues.filter((i) => i.rule === "PROHIBITED_PROMISE");
    expect(promiseIssues.length).toBeGreaterThanOrEqual(2);
    expect(promiseIssues.some((i) => i.field === "Subheadline")).toBe(true);
    expect(promiseIssues.some((i) => i.field === "Hero Description")).toBe(true);
  });

  it("6. rejects a registration form without an enabled email-consent field and accepts one with it", () => {
    const validForm: RegistrationFormContent = {
      title: "RSVP for Webinar",
      description: "Save your seat.",
      submitLabel: "Register",
      confirmationMessage: "Check your email.",
      fields: [
        {
          id: "f1",
          key: "email",
          label: "Email Address",
          type: "email",
          required: true,
          enabled: true,
        },
        {
          id: "f2",
          key: "email_consent",
          label: "Email Consent",
          type: "consent",
          required: true,
          enabled: true,
          consentText: "I consent to receive event emails from Connected University.",
        },
      ],
    };

    expect(validateRegistrationForm(validForm, "ast-form", "Registration Form")).toHaveLength(0);

    const missingConsentForm: RegistrationFormContent = {
      ...validForm,
      fields: validForm.fields.filter((f) => f.key !== "email_consent"),
    };
    const missingIssues = validateRegistrationForm(
      missingConsentForm,
      "ast-form",
      "Registration Form"
    );
    expect(missingIssues.some((i) => i.rule === "MISSING_EMAIL_CONSENT")).toBe(true);

    const disabledConsentForm: RegistrationFormContent = {
      ...validForm,
      fields: validForm.fields.map((f) =>
        f.key === "email_consent" ? { ...f, enabled: false } : f
      ),
    };
    const disabledIssues = validateRegistrationForm(
      disabledConsentForm,
      "ast-form",
      "Registration Form"
    );
    expect(disabledIssues.some((i) => i.rule === "MISSING_EMAIL_CONSENT")).toBe(true);
  });
});
