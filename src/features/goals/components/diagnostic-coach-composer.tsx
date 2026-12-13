"use client";

import { type FormEvent, type KeyboardEvent } from "react";
import { SendHorizontalIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";

interface DiagnosticCoachComposerProps {
  value: string;
  isLoading: boolean;
  onChange: (nextValue: string) => void;
  onSubmit: () => void;
}

/**
 * Accessible IME-safe composer form for sending messages to the Diagnostic Coach.
 */
export function DiagnosticCoachComposer({
  value,
  isLoading,
  onChange,
  onSubmit,
}: DiagnosticCoachComposerProps) {
  const t = useTranslations("Goals.coach");

  function handleFormSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    onSubmit();
  }

  function handleTextareaKeyDown(
    event: KeyboardEvent<HTMLTextAreaElement>,
  ): void {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      onSubmit();
    }
  }

  return (
    <form onSubmit={handleFormSubmit} className="w-full" noValidate>
      <FieldGroup className="gap-2">
        <Field>
          <FieldLabel htmlFor="diagnostic-coach-input">
            {t("inputLabel")}
          </FieldLabel>
          <InputGroup>
            <InputGroupTextarea
              id="diagnostic-coach-input"
              name="diagnosticMessage"
              rows={2}
              maxLength={4000}
              value={value}
              placeholder={t("inputPlaceholder")}
              disabled={isLoading}
              onChange={(event) => onChange(event.target.value)}
              onKeyDown={handleTextareaKeyDown}
            />
            <InputGroupAddon align="block-end" className="justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={isLoading || value.trim().length === 0}
              >
                {isLoading ? (
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <SendHorizontalIcon
                    data-icon="inline-start"
                    aria-hidden="true"
                  />
                )}
                <span>{isLoading ? t("sendingButton") : t("sendButton")}</span>
              </Button>
            </InputGroupAddon>
          </InputGroup>
          <FieldDescription>{t("inputHint")}</FieldDescription>
        </Field>
      </FieldGroup>
    </form>
  );
}
