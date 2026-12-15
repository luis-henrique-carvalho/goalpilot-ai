import "server-only";

import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel, ToolSet } from "ai";
import type { AiProvider } from "./ai.schemas";

/**
 * Instantiates a Vercel AI SDK LanguageModel for the configured provider using
 * the application's resolved API key (`OPENAI_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`).
 */
export function createLanguageModel(
  provider: AiProvider,
  model: string,
  apiKey: string,
): LanguageModel {
  switch (provider) {
    case "openai":
      return createOpenAI({ apiKey })(model);
    case "gemini":
      return createGoogleGenerativeAI({ apiKey })(model);
    case "anthropic":
      return createAnthropic({ apiKey })(model);
  }
}

/**
 * Returns the provider-native web search tool configured for `generateText({ tools })`.
 */
export function createWebSearchTools(
  provider: AiProvider,
  apiKey: string,
): ToolSet {
  switch (provider) {
    case "openai":
      return {
        web_search: createOpenAI({ apiKey }).tools.webSearch({}),
      };
    case "gemini":
      return {
        google_search: createGoogleGenerativeAI({ apiKey }).tools.googleSearch(
          {},
        ),
      };
    case "anthropic":
      return {
        web_search: createAnthropic({ apiKey }).tools.webSearch_20250305({}),
      };
  }
}
