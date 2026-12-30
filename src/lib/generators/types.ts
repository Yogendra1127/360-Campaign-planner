import type {
  AdCopyContent,
  ChannelCprConfig,
  ChannelKey,
  EventBrief,
  LandingPageContent,
  ParsedChatBrief,
  RegistrationFormContent,
} from "@/types/domain";

export interface RecommendationDraft {
  channel: ChannelKey;
  targetAudience: string;
  rationale: string;
  budget: number;
  selected: boolean;
}

export interface TextGenerator {
  readonly providerName: "template" | "llm";
  readonly displayName: string;

  generateRecommendations(
    brief: EventBrief,
    cprConfig: ChannelCprConfig
  ): Promise<RecommendationDraft[]>;

  generateChannelCopy(
    brief: EventBrief,
    channel: ChannelKey,
    variationIndex: number
  ): Promise<AdCopyContent>;

  generateLandingPage(
    brief: EventBrief,
    variationIndex: number
  ): Promise<LandingPageContent>;

  generateRegistrationForm(
    brief: EventBrief,
    variationIndex: number
  ): Promise<RegistrationFormContent>;

  parseChatRequest(message: string): Promise<ParsedChatBrief>;
}
