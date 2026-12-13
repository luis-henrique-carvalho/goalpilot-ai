import { NextResponse } from "next/server";
import { hasActiveProSubscription } from "@/features/billing/server/billing-queries.server";
import { diagnosticTurnRequestSchema } from "@/features/goals/goals.schemas";
import { runDiagnosticCoachTurn } from "@/features/goals/server/diagnostic-ai.server";
import { getCurrentSession } from "@/lib/auth/session.server";
import { withObservability } from "@/lib/observability/api-route.server";
import { updateCorrelationContext } from "@/lib/observability/context.server";
import { logger } from "@/lib/observability/logger.server";

async function parseRequestJson(
  req: Request,
): Promise<{ ok: true; data: unknown } | { ok: false }> {
  try {
    return { ok: true, data: await req.json() };
  } catch {
    return { ok: false };
  }
}

async function handlePost(req: Request): Promise<Response> {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, errorCode: "UNAUTHORIZED" },
      { status: 401 },
    );
  }

  updateCorrelationContext({ userId: session.user.id });

  const isPro = await hasActiveProSubscription(session.user.id);
  if (!isPro) {
    logger.warn(
      { userId: session.user.id },
      "Rejected diagnostic turn without active Pro subscription",
    );
    return NextResponse.json(
      { ok: false, errorCode: "FORBIDDEN" },
      { status: 403 },
    );
  }

  const rawJson = await parseRequestJson(req);
  if (!rawJson.ok) {
    return NextResponse.json(
      { ok: false, errorCode: "INVALID_JSON" },
      { status: 400 },
    );
  }

  const parsed = diagnosticTurnRequestSchema.safeParse(rawJson.data);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "INVALID_INPUT",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  updateCorrelationContext({ locale: parsed.data.locale });

  try {
    const result = await runDiagnosticCoachTurn({
      userId: session.user.id,
      messages: parsed.data.messages,
      draft: parsed.data.draft,
      locale: parsed.data.locale,
    });
    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { ok: false, errorCode: "AI_UNAVAILABLE" },
      { status: 503 },
    );
  }
}

/**
 * Authenticated, Pro-gated synchronous Diagnostic Coach endpoint.
 * POST /api/diagnostic
 */
export const POST = withObservability(handlePost, {
  route: "/api/diagnostic",
  source: "api.diagnostic",
});
