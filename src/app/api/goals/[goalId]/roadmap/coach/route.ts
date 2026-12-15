import { NextResponse } from "next/server";
import { hasActiveProSubscription } from "@/features/billing/server/billing-queries.server";
import {
  roadmapCoachRequestBodySchema,
  roadmapCoachRouteParamsSchema,
} from "@/features/roadmap/roadmap-coach.schemas";
import {
  adjustRoadmapWithCoach,
  RoadmapCoachError,
} from "@/features/roadmap/server/roadmap-coach.server";
import { RoadmapError } from "@/features/roadmap/server/roadmap-persistence.server";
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

function mapCoachDomainError(error: unknown): Response | null {
  if (error instanceof RoadmapCoachError || error instanceof RoadmapError) {
    if (error.code === "NOT_FOUND") {
      return NextResponse.json(
        { ok: false, errorCode: "NOT_FOUND" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { ok: false, errorCode: error.code },
      { status: 422 },
    );
  }
  return null;
}

async function parseAndValidateRequest(
  req: Request,
  context: { params: Promise<{ goalId: string }> },
): Promise<
  | {
      ok: true;
      goalId: string;
      body: ReturnType<typeof roadmapCoachRequestBodySchema.parse>;
    }
  | { ok: false; response: Response }
> {
  const rawParams = await context.params;
  const parsedParams = roadmapCoachRouteParamsSchema.safeParse(rawParams);
  if (!parsedParams.success) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          errorCode: "INVALID_INPUT",
          fieldErrors: parsedParams.error.flatten().fieldErrors,
        },
        { status: 400 },
      ),
    };
  }

  const rawJson = await parseRequestJson(req);
  if (!rawJson.ok) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, errorCode: "INVALID_JSON" },
        { status: 400 },
      ),
    };
  }

  const parsedBody = roadmapCoachRequestBodySchema.safeParse(rawJson.data);
  if (!parsedBody.success) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          errorCode: "INVALID_INPUT",
          fieldErrors: parsedBody.error.flatten().fieldErrors,
        },
        { status: 400 },
      ),
    };
  }

  return {
    ok: true,
    goalId: parsedParams.data.goalId,
    body: parsedBody.data,
  };
}

async function handlePost(
  req: Request,
  context: { params: Promise<{ goalId: string }> },
): Promise<Response> {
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
      "Rejected roadmap coach turn without active Pro subscription",
    );
    return NextResponse.json(
      { ok: false, errorCode: "FORBIDDEN" },
      { status: 403 },
    );
  }

  const input = await parseAndValidateRequest(req, context);
  if (!input.ok) {
    return input.response;
  }

  if (input.body.locale) {
    updateCorrelationContext({ locale: input.body.locale });
  }

  try {
    const result = await adjustRoadmapWithCoach({
      userId: session.user.id,
      goalId: input.goalId,
      ...(input.body.proposalId ? { proposalId: input.body.proposalId } : {}),
      prompt: input.body.prompt,
      scope: input.body.scope,
      currentContent: input.body.currentContent,
      history: input.body.history,
      ...(input.body.locale ? { locale: input.body.locale } : {}),
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    const domainResponse = mapCoachDomainError(error);
    if (domainResponse) {
      return domainResponse;
    }

    return NextResponse.json(
      { ok: false, errorCode: "AI_UNAVAILABLE" },
      { status: 503 },
    );
  }
}

/**
 * Authenticated, Pro-gated synchronous Roadmap Coach endpoint.
 * POST /api/goals/[goalId]/roadmap/coach
 */
export const POST = withObservability(handlePost, {
  route: "/api/goals/[goalId]/roadmap/coach",
  source: "api.roadmap.coach",
});
