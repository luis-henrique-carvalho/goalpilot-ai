import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import enGoals from "../../../../messages/en/goals.json";
import ptBrGoals from "../../../../messages/pt-BR/goals.json";
import type { DiagnosticDraft } from "@/features/goals/goals.schemas";

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { DiagnosticCoachPanel } from "./diagnostic-coach-panel";

function renderPanel(ui: ReactNode, locale: "en" | "pt-BR" = "en") {
  const goalsMessages = locale === "pt-BR" ? ptBrGoals : enGoals;
  return render(
    <NextIntlClientProvider locale={locale} messages={{ Goals: goalsMessages }}>
      {ui}
    </NextIntlClientProvider>,
  );
}

const sampleDraft: DiagnosticDraft = {
  weeklyMinutes: 150,
  timezone: "America/Sao_Paulo",
};

describe("DiagnosticCoachPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends active locale and draft to POST /api/diagnostic, appends Coach reply, and forwards draftUpdates", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          reply: "Ótimo! Qual é o seu nível atual em fotografia?",
          draftUpdates: {
            outcome: "Montar portfólio com 10 retratos",
            firstChallenge: "Fotografar 1 retrato em luz natural",
            baselineStatus: "pending",
          },
          feasibilityNote: "Com 150 min/semana, mire em pelo menos 6 semanas.",
          readyToConfirm: false,
          meta: {
            provider: "openai",
            model: "gpt-4o-mini",
            durationMs: 120,
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const onCoachResult = vi.fn();

    renderPanel(
      <DiagnosticCoachPanel
        locale="pt-BR"
        draft={sampleDraft}
        onCoachResult={onCoachResult}
      />,
      "pt-BR",
    );

    expect(screen.getByText(ptBrGoals.coach.initialGreeting)).toBeTruthy();

    const input = screen.getByLabelText(ptBrGoals.coach.inputLabel);
    fireEvent.change(input, {
      target: { value: "Quero aprender fotografia de retratos" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: ptBrGoals.coach.sendButton }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/diagnostic");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      messages: [
        { role: "assistant", content: ptBrGoals.coach.initialGreeting },
        {
          role: "user",
          content: "Quero aprender fotografia de retratos",
        },
      ],
      draft: sampleDraft,
      locale: "pt-BR",
    });

    expect(
      await screen.findByText("Ótimo! Qual é o seu nível atual em fotografia?"),
    ).toBeTruthy();
    expect(onCoachResult).toHaveBeenCalledWith({
      draftUpdates: {
        outcome: "Montar portfólio com 10 retratos",
        firstChallenge: "Fotografar 1 retrato em luz natural",
        baselineStatus: "pending",
      },
      feasibilityNote: "Com 150 min/semana, mire em pelo menos 6 semanas.",
      readyToConfirm: false,
    });
  });

  it("preserves transcript on 503 AI_UNAVAILABLE and recovers cleanly on Retry", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: false, errorCode: "AI_UNAVAILABLE" }),
          { status: 503, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            reply: "Great, let us pick a target date and first Challenge.",
            draftUpdates: {
              outcome: "Speak conversational Japanese",
            },
            readyToConfirm: false,
            meta: {
              provider: "openai",
              model: "gpt-4o-mini",
              durationMs: 95,
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const onCoachResult = vi.fn();
    renderPanel(
      <DiagnosticCoachPanel
        locale="en"
        draft={sampleDraft}
        onCoachResult={onCoachResult}
      />,
      "en",
    );

    const input = screen.getByLabelText("Message to Coach");
    fireEvent.change(input, {
      target: { value: "I want to learn Japanese" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(
      await screen.findByText("Coach is temporarily unavailable"),
    ).toBeTruthy();
    expect(screen.getAllByText("I want to learn Japanese")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(
      await screen.findByText(
        "Great, let us pick a target date and first Challenge.",
      ),
    ).toBeTruthy();
    expect(screen.getAllByText("I want to learn Japanese")).toHaveLength(1);
    expect(screen.queryByText("Coach is temporarily unavailable")).toBeNull();
    expect(onCoachResult).toHaveBeenCalledWith({
      draftUpdates: { outcome: "Speak conversational Japanese" },
      feasibilityNote: undefined,
      readyToConfirm: false,
    });
  });

  it("renders a /billing upgrade CTA when POST /api/diagnostic returns 403 FORBIDDEN", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: false, errorCode: "FORBIDDEN" }), {
        status: 403,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    renderPanel(
      <DiagnosticCoachPanel
        locale="en"
        draft={sampleDraft}
        onCoachResult={vi.fn()}
      />,
      "en",
    );

    fireEvent.change(screen.getByLabelText("Message to Coach"), {
      target: { value: "Help me set a study goal" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText(enGoals.coach.errorForbidden)).toBeTruthy();
    const billingLink = screen.getByText("Upgrade in Billing").closest("a");
    expect(billingLink?.getAttribute("href")).toBe("/billing");
  });

  it("enforces maxLength=4000 on composer textarea and hides Retry on 400 INVALID_INPUT", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: false, errorCode: "INVALID_INPUT" }), {
        status: 400,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    renderPanel(
      <DiagnosticCoachPanel
        locale="en"
        draft={sampleDraft}
        onCoachResult={vi.fn()}
      />,
      "en",
    );

    const textarea = screen.getByLabelText(
      enGoals.coach.inputLabel,
    ) as HTMLTextAreaElement;
    expect(textarea.maxLength).toBe(4000);
    expect(textarea.getAttribute("maxlength")).toBe("4000");

    fireEvent.change(textarea, {
      target: { value: "Help me refine my goal" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: enGoals.coach.sendButton }),
    );

    expect(
      await screen.findByText(enGoals.coach.errorInvalidInput),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: enGoals.coach.retryButton }),
    ).toBeNull();
  });
});
