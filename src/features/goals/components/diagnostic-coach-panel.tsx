"use client";

import { useRef, useState } from "react";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  SparklesIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { Separator } from "@/components/ui/separator";
import { Typography } from "@/components/ui/typography";
import { DiagnosticCoachComposer } from "@/features/goals/components/diagnostic-coach-composer";
import { DiagnosticCoachErrorAlert } from "@/features/goals/components/diagnostic-coach-error-alert";
import { DiagnosticCoachMessageItem } from "@/features/goals/components/diagnostic-coach-message-item";
import { DiagnosticCoachThinkingItem } from "@/features/goals/components/diagnostic-coach-thinking-item";
import {
  defaultRequestDiagnosticTurn,
  DiagnosticCoachRequestError,
  type DiagnosticCoachErrorCode,
  type DiagnosticTurnFetcher,
} from "@/features/goals/diagnostic-coach-client";
import type {
  DiagnosticCoachDraftUpdates,
  DiagnosticDraft,
  DiagnosticLocale,
  DiagnosticMessageRole,
  DiagnosticTurnRequest,
} from "@/features/goals/goals.schemas";
import { cn } from "@/lib/utils";

interface ChatMessageItem {
  id: string;
  role: DiagnosticMessageRole;
  content: string;
}

export interface DiagnosticCoachTurnOutcome {
  draftUpdates: DiagnosticCoachDraftUpdates;
  feasibilityNote?: string;
  readyToConfirm: boolean;
}

export interface DiagnosticCoachPanelProps {
  locale: DiagnosticLocale;
  draft: DiagnosticDraft;
  onCoachResult: (outcome: DiagnosticCoachTurnOutcome) => void;
  feasibilityNote?: string | null;
  readyToConfirm?: boolean;
  requestTurn?: DiagnosticTurnFetcher;
  className?: string;
}

/**
 * Interactive turn-by-turn AI Coach panel for the Learning Goal Diagnostic.
 * Stores transcript strictly in browser memory and degrades gracefully to manual summary editing on error.
 */
export function DiagnosticCoachPanel({
  locale,
  draft,
  onCoachResult,
  feasibilityNote = null,
  readyToConfirm = false,
  requestTurn = defaultRequestDiagnosticTurn,
  className,
}: DiagnosticCoachPanelProps) {
  const t = useTranslations("Goals.coach");
  const messageIdCounterRef = useRef(0);
  const [messages, setMessages] = useState<ChatMessageItem[]>(() => [
    {
      id: "coach-greeting",
      role: "assistant",
      content: t("initialGreeting"),
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorCode, setErrorCode] = useState<DiagnosticCoachErrorCode | null>(
    null,
  );
  const [pendingRetryTranscript, setPendingRetryTranscript] = useState<
    ChatMessageItem[] | null
  >(null);

  function nextMessageId(prefix: "user" | "coach"): string {
    messageIdCounterRef.current += 1;
    return `${prefix}-${messageIdCounterRef.current}`;
  }

  async function dispatchTurn(transcript: ChatMessageItem[]): Promise<void> {
    setIsLoading(true);
    setErrorCode(null);
    setPendingRetryTranscript(transcript);

    const payload: DiagnosticTurnRequest = {
      messages: transcript
        .slice(-40)
        .map(({ role, content }) => ({ role, content })),
      draft,
      locale,
    };

    try {
      const response = await requestTurn(payload);
      setMessages((prev) => [
        ...prev,
        {
          id: nextMessageId("coach"),
          role: "assistant",
          content: response.reply,
        },
      ]);
      setPendingRetryTranscript(null);
      onCoachResult({
        draftUpdates: response.draftUpdates,
        feasibilityNote: response.feasibilityNote,
        readyToConfirm: response.readyToConfirm,
      });
    } catch (error) {
      const resolvedCode =
        error instanceof DiagnosticCoachRequestError
          ? error.errorCode
          : "AI_UNAVAILABLE";
      setErrorCode(resolvedCode);
    } finally {
      setIsLoading(false);
    }
  }

  function handleSendMessage(): void {
    const trimmed = inputValue.trim();
    if (!trimmed || isLoading) {
      return;
    }

    const userMessage: ChatMessageItem = {
      id: nextMessageId("user"),
      role: "user",
      content: trimmed,
    };
    const nextTranscript = [...messages, userMessage];
    setMessages(nextTranscript);
    setInputValue("");
    void dispatchTurn(nextTranscript);
  }

  function handleRetry(): void {
    if (!pendingRetryTranscript || isLoading) {
      return;
    }
    void dispatchTurn(pendingRetryTranscript);
  }

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader className="has-data-[slot=card-action]:grid-cols-1 sm:has-data-[slot=card-action]:grid-cols-[1fr_auto]">
        <div className="flex min-w-0 items-center gap-2">
          <SparklesIcon
            className="size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <CardTitle className="min-w-0 break-words">{t("title")}</CardTitle>
        </div>
        {readyToConfirm ? (
          <CardAction className="order-last col-start-1 row-auto justify-self-start pt-1 sm:order-none sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:justify-self-end sm:pt-0">
            <Badge
              variant="secondary"
              className="h-auto max-w-full whitespace-normal text-left"
            >
              <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
              <span>{t("readyToConfirmBadge")}</span>
            </Badge>
          </CardAction>
        ) : null}
        <CardDescription className="min-w-0 break-words">
          {t("subtitle")}
        </CardDescription>
      </CardHeader>

      <Separator />

      <CardContent className="flex flex-col gap-4 pt-4">
        <div className="h-72 sm:h-88 lg:h-104">
          <MessageScrollerProvider autoScroll>
            <MessageScroller>
              <MessageScrollerViewport aria-label={t("title")}>
                <MessageScrollerContent className="pe-2 pb-2">
                  {messages.map((message) => (
                    <DiagnosticCoachMessageItem
                      key={message.id}
                      id={message.id}
                      role={message.role}
                      content={message.content}
                      senderLabel={
                        message.role === "assistant"
                          ? t("coachName")
                          : t("learnerName")
                      }
                    />
                  ))}
                  {isLoading ? (
                    <DiagnosticCoachThinkingItem
                      coachLabel={t("coachName")}
                      loadingLabel={t("loadingLabel")}
                    />
                  ) : null}
                </MessageScrollerContent>
              </MessageScrollerViewport>
              <MessageScrollerButton />
            </MessageScroller>
          </MessageScrollerProvider>
        </div>

        {feasibilityNote ? (
          <Alert>
            <AlertTriangleIcon aria-hidden="true" />
            <AlertTitle>{t("feasibilityNoteLabel")}</AlertTitle>
            <AlertDescription>{feasibilityNote}</AlertDescription>
          </Alert>
        ) : null}

        {readyToConfirm && !errorCode ? (
          <Alert>
            <CheckCircle2Icon aria-hidden="true" />
            <AlertTitle>{t("readyToConfirmBadge")}</AlertTitle>
            <AlertDescription>{t("readyToConfirmHint")}</AlertDescription>
          </Alert>
        ) : null}

        <DiagnosticCoachErrorAlert
          errorCode={errorCode}
          isRetrying={isLoading}
          onRetry={handleRetry}
        />
      </CardContent>

      <CardFooter className="mt-2 flex-col items-stretch gap-3">
        <DiagnosticCoachComposer
          value={inputValue}
          isLoading={isLoading}
          onChange={setInputValue}
          onSubmit={handleSendMessage}
        />
        <Typography variant="muted" className="text-xs">
          {t("manualFallbackHint")}
        </Typography>
      </CardFooter>
    </Card>
  );
}
