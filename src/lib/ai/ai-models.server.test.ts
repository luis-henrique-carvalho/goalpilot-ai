import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  AiConfigurationError,
  DEFAULT_AI_MODELS,
  DEFAULT_AI_PROVIDER,
  buildAnthropicBody,
  buildGeminiBody,
  buildOpenAiBody,
  normalizeAnthropicOutput,
  normalizeGeminiOutput,
  normalizeOpenAiOutput,
  resolveAiTarget,
  resolveStageAiTarget,
} from "./ai-models.server";

describe("ai-models.server", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("resolveAiTarget", () => {
    it("falls back to default provider and model when env overrides are unset", () => {
      vi.stubEnv("AI_DEFAULT_PROVIDER", "");
      vi.stubEnv("AI_DEFAULT_MODEL", "");
      vi.stubEnv("OPENAI_API_KEY", "sk-test-openai");

      const target = resolveAiTarget();

      expect(target).toEqual({
        provider: DEFAULT_AI_PROVIDER,
        model: DEFAULT_AI_MODELS.openai,
        apiKey: "sk-test-openai",
      });
    });

    it("uses AI_DEFAULT_PROVIDER and AI_DEFAULT_MODEL from environment", () => {
      vi.stubEnv("AI_DEFAULT_PROVIDER", "gemini");
      vi.stubEnv("AI_DEFAULT_MODEL", "gemini-2.5-pro");
      vi.stubEnv("GEMINI_API_KEY", "gem-test-key");

      const target = resolveAiTarget();

      expect(target).toEqual({
        provider: "gemini",
        model: "gemini-2.5-pro",
        apiKey: "gem-test-key",
      });
    });

    it("prefers explicit request provider and model over env defaults", () => {
      vi.stubEnv("AI_DEFAULT_PROVIDER", "openai");
      vi.stubEnv("AI_DEFAULT_MODEL", "gpt-4o-mini");
      vi.stubEnv("ANTHROPIC_API_KEY", "ant-test-key");

      const target = resolveAiTarget({
        provider: "anthropic",
        model: "claude-sonnet-4-0",
      });

      expect(target).toEqual({
        provider: "anthropic",
        model: "claude-sonnet-4-0",
        apiKey: "ant-test-key",
      });
    });

    it("throws AiConfigurationError when AI_DEFAULT_PROVIDER is invalid", () => {
      vi.stubEnv("AI_DEFAULT_PROVIDER", "unknown-provider");

      expect(() => resolveAiTarget()).toThrow(AiConfigurationError);
      expect(() => resolveAiTarget()).toThrow(/AI_DEFAULT_PROVIDER/);
    });

    it("throws AiConfigurationError when the selected provider API key is missing", () => {
      vi.stubEnv("OPENAI_API_KEY", "");
      vi.stubEnv("GEMINI_API_KEY", "   ");
      vi.stubEnv("ANTHROPIC_API_KEY", "");

      expect(() => resolveAiTarget({ provider: "openai" })).toThrow(
        /OPENAI_API_KEY/,
      );
      expect(() => resolveAiTarget({ provider: "gemini" })).toThrow(
        /GEMINI_API_KEY/,
      );
      expect(() => resolveAiTarget({ provider: "anthropic" })).toThrow(
        /ANTHROPIC_API_KEY/,
      );
    });
  });

  describe("resolveStageAiTarget", () => {
    it("falls back to resolveAiTarget when stage-specific env vars are unset", () => {
      vi.stubEnv("AI_DEFAULT_PROVIDER", "gemini");
      vi.stubEnv("AI_DEFAULT_MODEL", "gemini-2.5-pro");
      vi.stubEnv("GEMINI_API_KEY", "gem-test-key");

      expect(resolveStageAiTarget("roadmap_planner")).toEqual({
        provider: "gemini",
        model: "gemini-2.5-pro",
        apiKey: "gem-test-key",
      });
      expect(resolveStageAiTarget("roadmap_critic")).toEqual({
        provider: "gemini",
        model: "gemini-2.5-pro",
        apiKey: "gem-test-key",
      });
    });

    it("resolves stage-specific provider and model overrides independently per role", () => {
      vi.stubEnv("AI_DEFAULT_PROVIDER", "openai");
      vi.stubEnv("AI_DEFAULT_MODEL", "gpt-4o-mini");
      vi.stubEnv("OPENAI_API_KEY", "sk-test-openai");
      vi.stubEnv("GEMINI_API_KEY", "gem-test-key");
      vi.stubEnv("ANTHROPIC_API_KEY", "ant-test-key");

      vi.stubEnv("AI_ROADMAP_PLANNER_PROVIDER", "anthropic");
      vi.stubEnv("AI_ROADMAP_PLANNER_MODEL", "claude-sonnet-4-0");
      vi.stubEnv("AI_ROADMAP_DESIGNER_PROVIDER", "gemini");
      vi.stubEnv("AI_ROADMAP_DESIGNER_MODEL", "gemini-2.5-pro");
      vi.stubEnv("AI_ROADMAP_CRITIC_MODEL", "gpt-4.1-mini");
      vi.stubEnv("AI_ROADMAP_COACH_PROVIDER", "openai");
      vi.stubEnv("AI_ROADMAP_COACH_MODEL", "gpt-4o");

      expect(resolveStageAiTarget("roadmap_planner")).toEqual({
        provider: "anthropic",
        model: "claude-sonnet-4-0",
        apiKey: "ant-test-key",
      });
      expect(resolveStageAiTarget("roadmap_designer")).toEqual({
        provider: "gemini",
        model: "gemini-2.5-pro",
        apiKey: "gem-test-key",
      });
      expect(resolveStageAiTarget("roadmap_critic")).toEqual({
        provider: "openai",
        model: "gpt-4.1-mini",
        apiKey: "sk-test-openai",
      });
      expect(resolveStageAiTarget("roadmap_coach")).toEqual({
        provider: "openai",
        model: "gpt-4o",
        apiKey: "sk-test-openai",
      });
    });

    it("uses the stage provider default model instead of AI_DEFAULT_MODEL when only stage provider differs", () => {
      vi.stubEnv("AI_DEFAULT_PROVIDER", "openai");
      vi.stubEnv("AI_DEFAULT_MODEL", "gpt-4o-mini");
      vi.stubEnv("AI_ROADMAP_PLANNER_PROVIDER", "gemini");
      vi.stubEnv("GEMINI_API_KEY", "gem-test-key");

      expect(resolveStageAiTarget("roadmap_planner")).toEqual({
        provider: "gemini",
        model: DEFAULT_AI_MODELS.gemini,
        apiKey: "gem-test-key",
      });
    });

    it("throws AiConfigurationError when a stage provider override is invalid", () => {
      vi.stubEnv("AI_ROADMAP_CRITIC_PROVIDER", "bad-provider");

      expect(() => resolveStageAiTarget("roadmap_critic")).toThrow(
        AiConfigurationError,
      );
      expect(() => resolveStageAiTarget("roadmap_critic")).toThrow(
        /AI_ROADMAP_CRITIC_PROVIDER/,
      );
    });
  });

  describe("provider body builders", () => {
    it("builds OpenAI chat messages with optional systemPrompt and parameters", () => {
      expect(
        buildOpenAiBody({
          prompt: "Hello",
          systemPrompt: "Be brief",
          temperature: 0.2,
          maxTokens: 256,
        }),
      ).toEqual({
        messages: [
          { role: "system", content: "Be brief" },
          { role: "user", content: "Hello" },
        ],
        temperature: 0.2,
        max_completion_tokens: 256,
      });
    });

    it("builds Gemini contents with optional systemInstruction and generationConfig", () => {
      expect(
        buildGeminiBody({
          prompt: "Hello",
          systemPrompt: "Be brief",
          temperature: 0.4,
          maxTokens: 512,
        }),
      ).toEqual({
        contents: [{ role: "user", parts: [{ text: "Hello" }] }],
        systemInstruction: { role: "system", parts: [{ text: "Be brief" }] },
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 512,
        },
      });
    });

    it("builds Anthropic messages with required max_tokens", () => {
      expect(
        buildAnthropicBody({
          prompt: "Hello",
          systemPrompt: "Be brief",
          temperature: 0.5,
        }),
      ).toEqual({
        messages: [{ role: "user", content: "Hello" }],
        system: "Be brief",
        temperature: 0.5,
        max_tokens: 1024,
      });
    });
  });

  describe("output normalizers", () => {
    it("normalizes OpenAI output", () => {
      expect(
        normalizeOpenAiOutput("gpt-4o-mini", {
          choices: [{ message: { content: "OpenAI reply" } }],
          usage: {
            prompt_tokens: 10,
            completion_tokens: 20,
            total_tokens: 30,
          },
        }),
      ).toEqual({
        text: "OpenAI reply",
        provider: "openai",
        model: "gpt-4o-mini",
        usage: {
          inputTokens: 10,
          outputTokens: 20,
          totalTokens: 30,
        },
      });
    });

    it("normalizes Gemini output and excludes thought parts", () => {
      expect(
        normalizeGeminiOutput("gemini-2.5-flash", {
          candidates: [
            {
              content: {
                parts: [
                  { text: "Internal reasoning", thought: true },
                  { text: "Gemini " },
                  { text: "reply" },
                ],
              },
            },
          ],
          usageMetadata: {
            promptTokenCount: 12,
            candidatesTokenCount: 18,
            totalTokenCount: 30,
          },
        }),
      ).toEqual({
        text: "Gemini reply",
        provider: "gemini",
        model: "gemini-2.5-flash",
        usage: {
          inputTokens: 12,
          outputTokens: 18,
          totalTokens: 30,
        },
      });
    });

    it("normalizes Anthropic output", () => {
      expect(
        normalizeAnthropicOutput("claude-sonnet-4-0", {
          content: [{ type: "text", text: "Anthropic reply" }],
          usage: {
            input_tokens: 15,
            output_tokens: 25,
          },
        }),
      ).toEqual({
        text: "Anthropic reply",
        provider: "anthropic",
        model: "claude-sonnet-4-0",
        usage: {
          inputTokens: 15,
          outputTokens: 25,
          totalTokens: 40,
        },
      });
    });
  });
});
