"use client";

import { BotIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageHeader,
} from "@/components/ui/message";
import { MessageScrollerItem } from "@/components/ui/message-scroller";
import { Spinner } from "@/components/ui/spinner";

interface DiagnosticCoachThinkingItemProps {
  coachLabel: string;
  loadingLabel: string;
}

/**
 * Displays an inline Coach loading row while waiting for a Diagnostic turn response.
 */
export function DiagnosticCoachThinkingItem({
  coachLabel,
  loadingLabel,
}: DiagnosticCoachThinkingItemProps) {
  return (
    <MessageScrollerItem messageId="coach-thinking">
      <Message align="start">
        <MessageAvatar>
          <Avatar size="sm">
            <AvatarFallback>
              <BotIcon className="size-3.5" aria-hidden="true" />
            </AvatarFallback>
          </Avatar>
        </MessageAvatar>
        <MessageContent>
          <MessageHeader>{coachLabel}</MessageHeader>
          <Bubble variant="muted" align="start">
            <BubbleContent className="flex items-center gap-2">
              <Spinner aria-hidden="true" />
              <span className="shimmer text-muted-foreground">
                {loadingLabel}
              </span>
            </BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    </MessageScrollerItem>
  );
}
