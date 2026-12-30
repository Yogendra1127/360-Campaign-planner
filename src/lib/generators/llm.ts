import { TemplateTextGenerator } from "@/lib/generators/template";
import type { RecommendationDraft, TextGenerator } from "@/lib/generators/types";
import type {
  AdCopyContent,
  ChannelCprConfig,
  ChannelKey,
  EventBrief,
  LandingPageContent,
  ParsedChatBrief,
  RegistrationFormContent,
} from "@/types/domain";

interface LlmConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

/**
 * Optional LLM-backed implementation using any OpenAI-compatible Chat Completions endpoint.
 * Reads credentials strictly from environment variables (never hardcoded or committed).
 * Falls back cleanly to TemplateTextGenerator if a call fails or returns invalid JSON.
 */
export class LlmTextGenerator implements TextGenerator {
  readonly providerName = "llm" as const;
  readonly displayName: string;
  private readonly fallback = new TemplateTextGenerator();

  constructor(private readonly config: LlmConfig) {
    this.displayName = `LLM Provider (${config.model})`;
  }

  private async chatJson<T>(systemPrompt: string, userPrompt: string): Promise<T> {
    const endpoint = `${this.config.baseUrl.replace(/\/+$/, "")}/chat/completions`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.model,
        temperature: 0.7,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`LLM request failed with HTTP ${response.status}`);
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("LLM returned an empty response.");
    }
    return JSON.parse(content) as T;
  }

  async generateRecommendations(
    brief: EventBrief,
    cprConfig: ChannelCprConfig
  ): Promise<RecommendationDraft[]> {
    try {
      const result = await this.chatJson<{ recommendations: RecommendationDraft[] }>(
        "You are an admissions marketing strategist for Connected University (fictional). Return strict JSON with key 'recommendations' containing 5-6 items using only channels: meta, linkedin, google_search, retargeting, organic_social, email. Each item must have channel, targetAudience, rationale, budget (non-negative number), selected (boolean). Never promise admission or guaranteed outcomes.",
        JSON.stringify({ brief, cprConfig })
      );
      if (
        Array.isArray(result.recommendations) &&
        result.recommendations.length >= 4 &&
        result.recommendations.length <= 6
      ) {
        return result.recommendations;
      }
    } catch {
      // Graceful fallback keeps the planner usable if the external LLM endpoint is unreachable.
    }
    return this.fallback.generateRecommendations(brief, cprConfig);
  }

  async generateChannelCopy(
    brief: EventBrief,
    channel: ChannelKey,
    variationIndex: number
  ): Promise<AdCopyContent> {
    try {
      const googleHint =
        channel === "google_search"
          ? "Return Google Search JSON: { channel: 'google_search', headlines: [3 strings <= 30 chars each], descriptions: [2 strings <= 90 chars each], displayPath: string, finalUrl: string }."
          : `Return ad copy JSON for channel '${channel}': { channel: '${channel}', headline: string, body: string, cta: string, subjectLine?: string, preheader?: string, visualBrief?: string }.`;
      const result = await this.chatJson<AdCopyContent>(
        `You write compliant higher-education admissions marketing copy for Connected University (fictional, @example.edu emails only). Never promise admission, acceptance, or guaranteed job/career outcomes. ${googleHint}`,
        JSON.stringify({ brief, variationIndex })
      );
      if (result && result.channel === channel) {
        return result;
      }
    } catch {
      // Fallback to deterministic template copy
    }
    return this.fallback.generateChannelCopy(brief, channel, variationIndex);
  }

  async generateLandingPage(
    brief: EventBrief,
    variationIndex: number
  ): Promise<LandingPageContent> {
    try {
      const result = await this.chatJson<LandingPageContent>(
        "Return strict JSON for a Connected University event landing page: { headline, subheadline, heroDescription, highlights: string[4], ctaText, eventDetailsNote, disclaimer }. Never promise admission or guaranteed outcomes.",
        JSON.stringify({ brief, variationIndex })
      );
      if (result && result.headline && Array.isArray(result.highlights)) {
        return result;
      }
    } catch {
      // Fallback
    }
    return this.fallback.generateLandingPage(brief, variationIndex);
  }

  async generateRegistrationForm(
    brief: EventBrief,
    variationIndex: number
  ): Promise<RegistrationFormContent> {
    try {
      const result = await this.chatJson<RegistrationFormContent>(
        "Return strict JSON for a Connected University event registration form with keys: title, description, submitLabel, confirmationMessage, fields (array with id, key, label, type in text|email|tel|select|consent, required, enabled, placeholder?, options?, consentText?). Must include an enabled consent field with key 'email_consent'. Use @example.edu emails.",
        JSON.stringify({ brief, variationIndex })
      );
      if (result && Array.isArray(result.fields) && result.fields.length > 0) {
        return result;
      }
    } catch {
      // Fallback
    }
    return this.fallback.generateRegistrationForm(brief, variationIndex);
  }

  async parseChatRequest(message: string): Promise<ParsedChatBrief> {
    try {
      const result = await this.chatJson<Omit<ParsedChatBrief, "generatorProvider" | "rawMessage">>(
        "Extract an event brief draft from the user's plain-language admissions marketing request. Return strict JSON: { brief: { eventType?, program?, eventTitle?, eventDate?(YYYY-MM-DD), eventTime?(HH:mm), targetAudience?, registrationGoal?, paidCampaignBudget? }, confidenceNotes: string[], missingFields: string[], suggestedSummary: string }.",
        message
      );
      if (result && result.brief) {
        return {
          ...result,
          rawMessage: message,
          generatorProvider: "llm",
        };
      }
    } catch {
      // Fallback
    }
    return this.fallback.parseChatRequest(message);
  }
}
