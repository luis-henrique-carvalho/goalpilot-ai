import { describe, expect, it } from "vitest";
import {
  AI_INFER_EVENT,
  AI_PROVIDERS,
  aiInferenceEventDataSchema,
  aiInferenceRequestSchema,
} from "./ai.schemas";

describe("ai.schemas", () => {
  it("exports the canonical event name and supported providers", () => {
    expect(AI_INFER_EVENT).toBe("app/ai.infer");
    expect(AI_PROVIDERS).toEqual(["openai", "gemini", "anthropic"]);
  });

  it("accepts a minimal valid inference request and trims string fields", () => {
    const parsed = aiInferenceRequestSchema.safeParse({
      prompt: "  Summarize this note.  ",
      systemPrompt: "  Be concise.  ",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        prompt: "Summarize this note.",
        systemPrompt: "Be concise.",
      });
    }
  });

  it("accepts all optional provider, model, temperature, maxTokens, and metadata fields", () => {
    const parsed = aiInferenceRequestSchema.safeParse({
      prompt: "Explain durable execution.",
      provider: "gemini",
      model: "gemini-2.5-flash",
      temperature: 0.7,
      maxTokens: 1024,
      metadata: {
        traceId: "trace_123",
        attempt: 1,
        dryRun: false,
      },
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.provider).toBe("gemini");
      expect(parsed.data.model).toBe("gemini-2.5-flash");
      expect(parsed.data.temperature).toBe(0.7);
      expect(parsed.data.maxTokens).toBe(1024);
      expect(parsed.data.metadata).toEqual({
        traceId: "trace_123",
        attempt: 1,
        dryRun: false,
      });
    }
  });

  it("rejects empty or whitespace-only prompts", () => {
    expect(aiInferenceRequestSchema.safeParse({ prompt: "" }).success).toBe(
      false,
    );
    expect(
      aiInferenceRequestSchema.safeParse({ prompt: "   \n\t " }).success,
    ).toBe(false);
  });

  it("rejects unsupported providers and empty model overrides", () => {
    expect(
      aiInferenceRequestSchema.safeParse({
        prompt: "Hello",
        provider: "deepseek",
      }).success,
    ).toBe(false);

    expect(
      aiInferenceRequestSchema.safeParse({
        prompt: "Hello",
        model: "   ",
      }).success,
    ).toBe(false);
  });

  it("enforces temperature and maxTokens bounds", () => {
    expect(
      aiInferenceRequestSchema.safeParse({
        prompt: "Hello",
        temperature: -0.1,
      }).success,
    ).toBe(false);

    expect(
      aiInferenceRequestSchema.safeParse({
        prompt: "Hello",
        temperature: 2.1,
      }).success,
    ).toBe(false);

    expect(
      aiInferenceRequestSchema.safeParse({
        prompt: "Hello",
        temperature: 0,
      }).success,
    ).toBe(true);

    expect(
      aiInferenceRequestSchema.safeParse({
        prompt: "Hello",
        temperature: 2,
      }).success,
    ).toBe(true);

    expect(
      aiInferenceRequestSchema.safeParse({
        prompt: "Hello",
        maxTokens: 0,
      }).success,
    ).toBe(false);

    expect(
      aiInferenceRequestSchema.safeParse({
        prompt: "Hello",
        maxTokens: 12.5,
      }).success,
    ).toBe(false);

    expect(
      aiInferenceRequestSchema.safeParse({
        prompt: "Hello",
        maxTokens: 32769,
      }).success,
    ).toBe(false);
  });

  it("validates event data with optional server-attached userId", () => {
    const parsed = aiInferenceEventDataSchema.safeParse({
      prompt: "Hello",
      userId: "user_123",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.userId).toBe("user_123");
    }

    expect(
      aiInferenceEventDataSchema.safeParse({
        prompt: "Hello",
        userId: "   ",
      }).success,
    ).toBe(false);
  });
});
