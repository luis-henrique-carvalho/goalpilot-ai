import { z } from "zod";

export const AI_INFER_EVENT = "app/ai.infer" as const;

export const AI_PROVIDERS = ["openai", "gemini", "anthropic"] as const;

export type AiProvider = (typeof AI_PROVIDERS)[number];

export const aiProviderSchema = z.enum(AI_PROVIDERS);

export const aiMetadataValueSchema = z.union([
  z.string(),
  z.number().finite(),
  z.boolean(),
]);

export const aiInferenceRequestSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(1, "Prompt is required.")
    .max(100_000, "Prompt exceeds maximum length."),
  systemPrompt: z
    .string()
    .trim()
    .min(1, "System prompt cannot be empty when provided.")
    .max(32_000, "System prompt exceeds maximum length.")
    .optional(),
  provider: aiProviderSchema.optional(),
  model: z
    .string()
    .trim()
    .min(1, "Model identifier cannot be empty when provided.")
    .max(200, "Model identifier exceeds maximum length.")
    .optional(),
  maxTokens: z
    .number()
    .int("maxTokens must be an integer.")
    .min(1, "maxTokens must be at least 1.")
    .max(32_768, "maxTokens cannot exceed 32768.")
    .optional(),
  temperature: z
    .number()
    .finite("temperature must be a finite number.")
    .min(0, "temperature must be at least 0.")
    .max(2, "temperature cannot exceed 2.")
    .optional(),
  metadata: z.record(z.string(), aiMetadataValueSchema).optional(),
});

export type AiInferenceRequest = z.infer<typeof aiInferenceRequestSchema>;

export const aiInferenceEventDataSchema = aiInferenceRequestSchema.extend({
  userId: z.string().trim().min(1).optional(),
});

export type AiInferenceEventData = z.infer<typeof aiInferenceEventDataSchema>;

export interface AiTokenUsage {
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
}

export interface AiInferenceResult {
  text: string;
  provider: AiProvider;
  model: string;
  usage: AiTokenUsage;
}
