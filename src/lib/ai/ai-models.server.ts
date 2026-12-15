import "server-only";

import type {
  AnthropicAiAdapter,
  GeminiAiAdapter,
  OpenAiAiAdapter,
} from "inngest";
import {
  aiProviderSchema,
  type AiInferenceRequest,
  type AiInferenceResult,
  type AiProvider,
} from "./ai.schemas";

export const DEFAULT_AI_PROVIDER: AiProvider = "openai";

export const DEFAULT_ANTHROPIC_MAX_TOKENS = 1024;

export const DEFAULT_AI_MODELS: Record<AiProvider, string> = {
  openai: "gpt-4o-mini",
  gemini: "gemini-2.5-flash",
  anthropic: "claude-3-5-sonnet-latest",
};

export const AI_PROVIDER_API_KEY_ENV: Record<AiProvider, string> = {
  openai: "OPENAI_API_KEY",
  gemini: "GEMINI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
};

export class AiConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiConfigurationError";
  }
}

export interface ResolvedAiTarget {
  provider: AiProvider;
  model: string;
  apiKey: string;
}

/**
 * Resolves the target AI provider from the request or `AI_DEFAULT_PROVIDER`.
 */
export function resolveAiProvider(requestedProvider?: AiProvider): AiProvider {
  if (requestedProvider) {
    return requestedProvider;
  }

  const envProvider = process.env.AI_DEFAULT_PROVIDER?.trim();
  if (!envProvider) {
    return DEFAULT_AI_PROVIDER;
  }

  const parsed = aiProviderSchema.safeParse(envProvider);
  if (!parsed.success) {
    throw new AiConfigurationError(
      `Invalid AI_DEFAULT_PROVIDER "${envProvider}". Expected one of: openai, gemini, anthropic.`,
    );
  }

  return parsed.data;
}

/**
 * Resolves the model name from the request, `AI_DEFAULT_MODEL`, or provider default.
 */
export function resolveAiModelName(
  provider: AiProvider,
  requestedModel?: string,
): string {
  const explicitModel = requestedModel?.trim();
  if (explicitModel) {
    return explicitModel;
  }

  const envModel = process.env.AI_DEFAULT_MODEL?.trim();
  if (envModel) {
    return envModel;
  }

  return DEFAULT_AI_MODELS[provider];
}

/**
 * Reads the required API key for a provider and fails fast when missing.
 */
export function resolveAiProviderApiKey(provider: AiProvider): string {
  const envVar = AI_PROVIDER_API_KEY_ENV[provider];
  const apiKey = process.env[envVar]?.trim();

  if (!apiKey) {
    throw new AiConfigurationError(
      `Missing ${envVar} for AI provider "${provider}".`,
    );
  }

  return apiKey;
}

export const AI_STAGE_ROLES = [
  "roadmap_planner",
  "roadmap_designer",
  "roadmap_critic",
  "roadmap_coach",
] as const;

export type AiStageRole = (typeof AI_STAGE_ROLES)[number];

const STAGE_ENV_VARS: Record<AiStageRole, { provider: string; model: string }> =
  {
    roadmap_planner: {
      provider: "AI_ROADMAP_PLANNER_PROVIDER",
      model: "AI_ROADMAP_PLANNER_MODEL",
    },
    roadmap_designer: {
      provider: "AI_ROADMAP_DESIGNER_PROVIDER",
      model: "AI_ROADMAP_DESIGNER_MODEL",
    },
    roadmap_critic: {
      provider: "AI_ROADMAP_CRITIC_PROVIDER",
      model: "AI_ROADMAP_CRITIC_MODEL",
    },
    roadmap_coach: {
      provider: "AI_ROADMAP_COACH_PROVIDER",
      model: "AI_ROADMAP_COACH_MODEL",
    },
  };

/**
 * Resolves provider, model, and API key for an inference request.
 */
export function resolveAiTarget(input?: {
  provider?: AiProvider;
  model?: string;
}): ResolvedAiTarget {
  const provider = resolveAiProvider(input?.provider);
  const model = resolveAiModelName(provider, input?.model);
  const apiKey = resolveAiProviderApiKey(provider);

  return { provider, model, apiKey };
}

/**
 * Resolves provider, model, and API key for a dedicated Roadmap/Coach stage role,
 * checking `AI_ROADMAP_<ROLE>_PROVIDER` / `AI_ROADMAP_<ROLE>_MODEL` and falling back
 * to `resolveAiTarget()`.
 */
export function resolveStageAiTarget(
  stage: AiStageRole,
  input?: {
    provider?: AiProvider;
    model?: string;
  },
): ResolvedAiTarget {
  const envKeys = STAGE_ENV_VARS[stage];
  const stageEnvProvider = process.env[envKeys.provider]?.trim();
  const stageEnvModel = process.env[envKeys.model]?.trim();

  let explicitStageProvider: AiProvider | undefined = input?.provider;
  if (!explicitStageProvider && stageEnvProvider) {
    const parsed = aiProviderSchema.safeParse(stageEnvProvider);
    if (!parsed.success) {
      throw new AiConfigurationError(
        `Invalid ${envKeys.provider} "${stageEnvProvider}". Expected one of: openai, gemini, anthropic.`,
      );
    }
    explicitStageProvider = parsed.data;
  }

  if (!explicitStageProvider && !stageEnvModel) {
    return resolveAiTarget(input);
  }

  const defaultProvider = resolveAiProvider();
  const provider = explicitStageProvider ?? defaultProvider;
  const explicitModel = input?.model?.trim() || stageEnvModel;
  const model = explicitModel
    ? explicitModel
    : explicitStageProvider && explicitStageProvider !== defaultProvider
      ? DEFAULT_AI_MODELS[provider]
      : resolveAiModelName(provider);
  const apiKey = resolveAiProviderApiKey(provider);

  return { provider, model, apiKey };
}

export function buildOpenAiBody(
  request: AiInferenceRequest,
): OpenAiAiAdapter["~types"]["input"] {
  const messages: OpenAiAiAdapter["~types"]["input"]["messages"] = [];
  if (request.systemPrompt) {
    messages.push({ role: "system", content: request.systemPrompt });
  }
  messages.push({ role: "user", content: request.prompt });

  return {
    messages,
    ...(request.temperature !== undefined
      ? { temperature: request.temperature }
      : {}),
    ...(request.maxTokens !== undefined
      ? { max_completion_tokens: request.maxTokens }
      : {}),
  };
}

export function buildGeminiBody(
  request: AiInferenceRequest,
): GeminiAiAdapter["~types"]["input"] {
  const hasGenerationConfig =
    request.temperature !== undefined || request.maxTokens !== undefined;

  return {
    contents: [{ role: "user", parts: [{ text: request.prompt }] }],
    ...(request.systemPrompt
      ? {
          systemInstruction: {
            role: "system",
            parts: [{ text: request.systemPrompt }],
          },
        }
      : {}),
    ...(hasGenerationConfig
      ? {
          generationConfig: {
            ...(request.temperature !== undefined
              ? { temperature: request.temperature }
              : {}),
            ...(request.maxTokens !== undefined
              ? { maxOutputTokens: request.maxTokens }
              : {}),
          },
        }
      : {}),
  };
}

export function buildAnthropicBody(
  request: AiInferenceRequest,
): AnthropicAiAdapter["~types"]["input"] {
  return {
    messages: [{ role: "user", content: request.prompt }],
    max_tokens: request.maxTokens ?? DEFAULT_ANTHROPIC_MAX_TOKENS,
    ...(request.systemPrompt ? { system: request.systemPrompt } : {}),
    ...(request.temperature !== undefined
      ? { temperature: request.temperature }
      : {}),
  };
}

type OpenAiOutputLike = {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
};

export function normalizeOpenAiOutput(
  model: string,
  output: OpenAiOutputLike,
): AiInferenceResult {
  const text = output.choices?.[0]?.message?.content ?? "";
  return {
    text,
    provider: "openai",
    model,
    usage: {
      inputTokens: output.usage?.prompt_tokens ?? null,
      outputTokens: output.usage?.completion_tokens ?? null,
      totalTokens: output.usage?.total_tokens ?? null,
    },
  };
}

type GeminiOutputLike = {
  candidates?: Array<{
    content?: {
      parts?: Array<
        GeminiAiAdapter.Part | { text?: string; thought?: boolean }
      >;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
};

export function normalizeGeminiOutput(
  model: string,
  output: GeminiOutputLike,
): AiInferenceResult {
  const parts = output.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .filter(
      (part): part is { text: string; thought?: boolean } =>
        "text" in part &&
        typeof part.text === "string" &&
        !("thought" in part && part.thought),
    )
    .map((part) => part.text)
    .join("");

  return {
    text,
    provider: "gemini",
    model,
    usage: {
      inputTokens: output.usageMetadata?.promptTokenCount ?? null,
      outputTokens: output.usageMetadata?.candidatesTokenCount ?? null,
      totalTokens: output.usageMetadata?.totalTokenCount ?? null,
    },
  };
}

type AnthropicOutputLike = {
  content?: Array<{
    type: string;
    text?: string;
  }>;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
  };
};

export function normalizeAnthropicOutput(
  model: string,
  output: AnthropicOutputLike,
): AiInferenceResult {
  const blocks = output.content ?? [];
  const text = blocks
    .filter((block) => block.type === "text" && typeof block.text === "string")
    .map((block) => block.text ?? "")
    .join("");
  const inputTokens = output.usage?.input_tokens ?? null;
  const outputTokens = output.usage?.output_tokens ?? null;
  const totalTokens =
    inputTokens !== null && outputTokens !== null
      ? inputTokens + outputTokens
      : null;

  return {
    text,
    provider: "anthropic",
    model,
    usage: {
      inputTokens,
      outputTokens,
      totalTokens,
    },
  };
}
