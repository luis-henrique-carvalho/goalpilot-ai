"use client";

import { BotIcon, UserIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageHeader,
} from "@/components/ui/message";
import { MessageScrollerItem } from "@/components/ui/message-scroller";
import type { DiagnosticMessageRole } from "@/features/goals/goals.schemas";

interface DiagnosticCoachMessageItemProps {
  id: string;
  role: DiagnosticMessageRole;
  content: string;
  senderLabel: string;
}

/**
 * Renders a single Diagnostic conversation turn using Shadcn Message and Bubble primitives.
 */
export function DiagnosticCoachMessageItem({
  id,
  role,
  content,
  senderLabel,
}: DiagnosticCoachMessageItemProps) {
  const isUser = role === "user";

  return (
    <MessageScrollerItem messageId={id} scrollAnchor={isUser}>
      <Message align={isUser ? "end" : "start"}>
        <MessageAvatar>
          <Avatar size="sm">
            <AvatarFallback>
              {isUser ? (
                <UserIcon className="size-3.5" aria-hidden="true" />
              ) : (
                <BotIcon className="size-3.5" aria-hidden="true" />
              )}
            </AvatarFallback>
          </Avatar>
        </MessageAvatar>
        <MessageContent>
          <MessageHeader>{senderLabel}</MessageHeader>
          <Bubble
            variant={isUser ? "default" : "muted"}
            align={isUser ? "end" : "start"}
          >
            <BubbleContent>
              <span className="whitespace-pre-wrap break-words">{content}</span>
            </BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    </MessageScrollerItem>
  );
}
