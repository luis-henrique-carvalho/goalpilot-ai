import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { createLanguageModel, createWebSearchTools } from "./ai-sdk.server";

describe("ai-sdk.server", () => {
  it("creates language models for openai, gemini, and anthropic", () => {
    const openaiModel = createLanguageModel("openai", "gpt-4o", "sk-test");
    const geminiModel = createLanguageModel(
      "gemini",
      "gemini-2.5-flash",
      "gem-test",
    );
    const anthropicModel = createLanguageModel(
      "anthropic",
      "claude-sonnet-4-0",
      "ant-test",
    );

    expect(openaiModel).toMatchObject({ modelId: "gpt-4o" });
    expect(geminiModel).toMatchObject({ modelId: "gemini-2.5-flash" });
    expect(anthropicModel).toMatchObject({ modelId: "claude-sonnet-4-0" });
  });

  it("returns the native provider web search tool for each supported provider", () => {
    const openaiTools = createWebSearchTools("openai", "sk-test");
    const geminiTools = createWebSearchTools("gemini", "gem-test");
    const anthropicTools = createWebSearchTools("anthropic", "ant-test");

    expect(openaiTools).toHaveProperty("web_search");
    expect(geminiTools).toHaveProperty("google_search");
    expect(anthropicTools).toHaveProperty("web_search");
  });
});
