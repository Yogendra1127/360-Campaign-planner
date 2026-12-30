import { LlmTextGenerator } from "@/lib/generators/llm";
import { TemplateTextGenerator } from "@/lib/generators/template";
import type { TextGenerator } from "@/lib/generators/types";

let cachedTemplate: TemplateTextGenerator | null = null;

export function getTextGenerator(): TextGenerator {
  const mode = (process.env.TEXT_GENERATOR_PROVIDER || "auto").toLowerCase();
  const apiKey = process.env.LLM_API_KEY || process.env.OPENAI_API_KEY;

  if (mode === "llm" && apiKey) {
    return new LlmTextGenerator({
      apiKey,
      baseUrl: process.env.LLM_BASE_URL || "https://api.openai.com/v1",
      model: process.env.LLM_MODEL || "gpt-4o-mini",
    });
  }

  if (mode === "auto" && apiKey) {
    return new LlmTextGenerator({
      apiKey,
      baseUrl: process.env.LLM_BASE_URL || "https://api.openai.com/v1",
      model: process.env.LLM_MODEL || "gpt-4o-mini",
    });
  }

  if (!cachedTemplate) {
    cachedTemplate = new TemplateTextGenerator();
  }
  return cachedTemplate;
}

export function getActiveProviderInfo(): {
  provider: "template" | "llm";
  displayName: string;
  llmConfigured: boolean;
} {
  const generator = getTextGenerator();
  const llmConfigured = Boolean(process.env.LLM_API_KEY || process.env.OPENAI_API_KEY);
  return {
    provider: generator.providerName,
    displayName: generator.displayName,
    llmConfigured,
  };
}
