import "server-only";

import { generateText, Output } from "ai";
import { z } from "zod";
import type { DiagnosticLocale } from "@/features/goals/goals.schemas";
import { resolveAiTarget } from "@/lib/ai/ai-models.server";
import { createLanguageModel } from "@/lib/ai/ai-sdk.server";
import { logger } from "@/lib/observability/logger.server";

const SUGGESTION_TIMEOUT_MS = 10_000;

const suggestionOutputSchema = z.object({
  successCriterion: z.string().trim().min(1).max(300),
});

export interface SuggestGoalCriterionParams {
  outcome: string;
  currentLevel?: string | null;
  locale: DiagnosticLocale;
}

export interface SuggestGoalCriterionResult {
  successCriterion: string;
  source: "ai" | "fallback";
}

export function buildFallbackGoalCriterion(
  outcome: string,
  locale: DiagnosticLocale,
): string {
  const cleanOutcome = outcome.trim() || "your goal";
  if (locale === "pt-BR") {
    return `Executar uma entrega prática completa de "${cleanOutcome}" sem apoio externo em condições reais`.slice(
      0,
      300,
    );
  }
  return `Complete an unassisted practical demonstration of "${cleanOutcome}" under realistic conditions`.slice(
    0,
    300,
  );
}

function buildCriterionPrompt(params: SuggestGoalCriterionParams): string {
  const lang = params.locale === "pt-BR" ? "Brazilian Portuguese" : "English";
  const levelLine = params.currentLevel
    ? `Starting level: ${params.currentLevel}.`
    : "";
  return [
    `Write one concise, observable final proof (success criterion) in ${lang} for this learning goal.`,
    `Goal: ${params.outcome}.`,
    levelLine,
    "Make it concrete, testable without external help, and <= 180 characters.",
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * Generates a concise observable success criterion using the configured AI provider,
 * falling back deterministically when AI keys or upstream inference are unavailable.
 */
export async function suggestGoalCriterionWithAi(
  params: SuggestGoalCriterionParams,
): Promise<SuggestGoalCriterionResult> {
  if (process.env.PLAYWRIGHT_TEST === "1" && process.env.E2E_LIVE_AI !== "1") {
    return {
      successCriterion: buildFallbackGoalCriterion(
        params.outcome,
        params.locale,
      ),
      source: "fallback",
    };
  }

  try {
    const target = resolveAiTarget();
    const model = createLanguageModel(
      target.provider,
      target.model,
      target.apiKey,
    );
    const result = await generateText({
      model,
      prompt: buildCriterionPrompt(params),
      abortSignal: AbortSignal.timeout(SUGGESTION_TIMEOUT_MS),
      output: Output.object({ schema: suggestionOutputSchema }),
    });
    const text = result.output.successCriterion.trim();
    if (text.length > 0) {
      return { successCriterion: text, source: "ai" };
    }
  } catch (error) {
    logger.warn(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
        locale: params.locale,
      },
      "Using deterministic fallback for goal criterion suggestion",
    );
  }

  return {
    successCriterion: buildFallbackGoalCriterion(params.outcome, params.locale),
    source: "fallback",
  };
}
