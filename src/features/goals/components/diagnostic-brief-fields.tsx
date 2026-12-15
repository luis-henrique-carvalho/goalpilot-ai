"use client";

import { useState } from "react";
import { ChevronDownIcon, FileTextIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Typography } from "@/components/ui/typography";
import { DiagnosticBriefListField } from "@/features/goals/components/diagnostic-brief-list-field";
import {
  DIAGNOSTIC_BRIEF_LIST_KEYS,
  MAX_DIAGNOSTIC_BRIEF_ITEMS,
  MAX_DIAGNOSTIC_BRIEF_ITEM_LENGTH,
  MAX_DIAGNOSTIC_BRIEF_NOTES_LENGTH,
  normalizeDiagnosticBrief,
  type DiagnosticBrief,
} from "@/features/goals/goals.schemas";
import { cn } from "@/lib/utils";

type DiagnosticBriefListKey = (typeof DIAGNOSTIC_BRIEF_LIST_KEYS)[number];
type EditableBriefFieldKey = DiagnosticBriefListKey | "notes";

interface EditingFieldDraft {
  key: EditableBriefFieldKey;
  text: string;
  syncedSerialized: string;
}

export interface DiagnosticBriefFieldsProps {
  value: DiagnosticBrief | null | undefined;
  onChange: (next: DiagnosticBrief | null) => void;
  idPrefix?: string;
  disabled?: boolean;
  defaultOpen?: boolean;
}

function createEmptyBrief(): DiagnosticBrief {
  return {
    toolsOrStack: [],
    blockers: [],
    studyPreferences: [],
    constraints: [],
    notes: null,
  };
}

function parseCommaSeparatedItems(raw: string): string[] {
  const seen = new Set<string>();
  const items: string[] = [];
  for (const part of raw.split(",")) {
    const trimmed = part.trim().slice(0, MAX_DIAGNOSTIC_BRIEF_ITEM_LENGTH);
    if (trimmed.length > 0 && !seen.has(trimmed)) {
      seen.add(trimmed);
      items.push(trimmed);
      if (items.length >= MAX_DIAGNOSTIC_BRIEF_ITEMS) {
        break;
      }
    }
  }
  return items;
}

function isBriefEmpty(brief: DiagnosticBrief): boolean {
  return (
    brief.toolsOrStack.length === 0 &&
    brief.blockers.length === 0 &&
    brief.studyPreferences.length === 0 &&
    brief.constraints.length === 0 &&
    (brief.notes === null || brief.notes.trim().length === 0)
  );
}

function countBriefDetails(brief: DiagnosticBrief | null): number {
  if (!brief) {
    return 0;
  }
  return (
    brief.toolsOrStack.length +
    brief.blockers.length +
    brief.studyPreferences.length +
    brief.constraints.length +
    (brief.notes ? 1 : 0)
  );
}

function toDisplayBrief(
  value: DiagnosticBrief | null | undefined,
): DiagnosticBrief | null {
  if (!value) {
    return null;
  }
  const normalized = normalizeDiagnosticBrief(value);
  if (!normalized) {
    return null;
  }
  return {
    ...normalized,
    notes: value.notes && value.notes.trim().length > 0 ? value.notes : null,
  };
}

function useDiagnosticBriefEditor(
  value: DiagnosticBrief | null | undefined,
  onChange: (next: DiagnosticBrief | null) => void,
  defaultOpen: boolean,
) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [editingField, setEditingField] = useState<EditingFieldDraft | null>(
    null,
  );

  const brief = toDisplayBrief(value);
  const normalizedPreview = normalizeDiagnosticBrief(value);
  const totalDetails = countBriefDetails(normalizedPreview);
  const hasContent = normalizedPreview !== null;

  function emitBrief(next: DiagnosticBrief) {
    onChange(isBriefEmpty(next) ? null : next);
  }

  function handleListFocus(
    key: DiagnosticBriefListKey,
    serializedProp: string,
  ) {
    setEditingField({
      key,
      text: serializedProp,
      syncedSerialized: serializedProp,
    });
  }

  function handleListChange(key: DiagnosticBriefListKey, rawText: string) {
    const items = parseCommaSeparatedItems(rawText);
    setEditingField({ key, text: rawText, syncedSerialized: items.join(", ") });
    const base = brief ?? createEmptyBrief();
    emitBrief({ ...base, [key]: items });
  }

  function handleRemoveItem(key: DiagnosticBriefListKey, itemToRemove: string) {
    setEditingField(null);
    const base = brief ?? createEmptyBrief();
    emitBrief({
      ...base,
      [key]: base[key].filter((item) => item !== itemToRemove),
    });
  }

  function handleNotesChange(rawText: string) {
    const clamped = rawText.slice(0, MAX_DIAGNOSTIC_BRIEF_NOTES_LENGTH);
    const nextNotes = clamped.trim().length > 0 ? clamped : null;
    setEditingField({
      key: "notes",
      text: clamped,
      syncedSerialized: nextNotes ?? "",
    });
    emitBrief({ ...(brief ?? createEmptyBrief()), notes: nextNotes });
  }

  function handleNotesBlur() {
    setEditingField(null);
    const currentNotes = brief?.notes ?? "";
    const trimmed = currentNotes.trim();
    if (trimmed !== currentNotes) {
      emitBrief({
        ...(brief ?? createEmptyBrief()),
        notes: trimmed.length > 0 ? trimmed : null,
      });
    }
  }

  function handleClear() {
    setEditingField(null);
    onChange(null);
  }

  const currentNotesProp = brief?.notes ?? "";
  const displayedNotes =
    editingField?.key === "notes" &&
    editingField.syncedSerialized === currentNotesProp
      ? editingField.text
      : currentNotesProp;

  return {
    isOpen,
    setIsOpen,
    brief,
    normalizedPreview,
    totalDetails,
    hasContent,
    editingField,
    setEditingField,
    currentNotesProp,
    displayedNotes,
    handleListFocus,
    handleListChange,
    handleRemoveItem,
    handleNotesChange,
    handleNotesBlur,
    handleClear,
  };
}

/**
 * Compact, collapsible editor for optional Diagnostic Brief context
 * (tools/stack, blockers, study preferences, practical constraints, and notes).
 */
export function DiagnosticBriefFields({
  value,
  onChange,
  idPrefix = "goal-diagnostic-brief",
  disabled = false,
  defaultOpen = false,
}: DiagnosticBriefFieldsProps) {
  const t = useTranslations("Goals.brief");
  const {
    isOpen,
    setIsOpen,
    brief,
    normalizedPreview,
    totalDetails,
    hasContent,
    editingField,
    setEditingField,
    currentNotesProp,
    displayedNotes,
    handleListFocus,
    handleListChange,
    handleRemoveItem,
    handleNotesChange,
    handleNotesBlur,
    handleClear,
  } = useDiagnosticBriefEditor(value, onChange, defaultOpen);

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
      className="flex min-w-0 flex-col rounded-lg border border-border"
    >
      <CollapsibleTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            className="h-auto min-h-11 w-full min-w-0 justify-between gap-2 rounded-lg px-3 py-2.5 text-left whitespace-normal"
          >
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <FileTextIcon
                className="shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="min-w-0 text-sm font-medium break-words">
                {t("title")}
              </span>
              <Badge
                variant={hasContent ? "secondary" : "outline"}
                className="shrink-0"
              >
                {hasContent
                  ? t("itemsCount", { count: totalDetails })
                  : t("optionalBadge")}
              </Badge>
            </span>
            <ChevronDownIcon
              className={cn(
                "shrink-0 text-muted-foreground transition-transform duration-200",
                isOpen && "rotate-180",
              )}
              aria-hidden="true"
            />
          </Button>
        }
      />

      {!isOpen && normalizedPreview ? (
        <div className="flex min-w-0 flex-col gap-1.5 px-3 pb-3">
          <div className="flex min-w-0 flex-wrap gap-1.5">
            {DIAGNOSTIC_BRIEF_LIST_KEYS.flatMap((key) =>
              normalizedPreview[key].map((item) => (
                <Badge
                  key={`${key}:${item}`}
                  variant="secondary"
                  className="h-auto max-w-full text-left break-words whitespace-normal"
                >
                  {t(`categories.${key}`)}: {item}
                </Badge>
              )),
            )}
          </div>
          {normalizedPreview.notes ? (
            <Typography
              variant="muted"
              className="min-w-0 text-xs leading-snug break-words"
            >
              {normalizedPreview.notes}
            </Typography>
          ) : null}
        </div>
      ) : null}

      <CollapsibleContent className="min-w-0">
        <Separator />
        <div className="flex min-w-0 flex-col gap-4 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Typography variant="muted" className="min-w-0 text-xs break-words">
              {t("description")} {t("listHint")}
            </Typography>
            {hasContent ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={handleClear}
              >
                {t("clearButton")}
              </Button>
            ) : null}
          </div>

          <FieldGroup>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {DIAGNOSTIC_BRIEF_LIST_KEYS.map((key) => {
                const items = brief?.[key] ?? [];
                const serializedProp = items.join(", ");
                const inputValue =
                  editingField?.key === key &&
                  editingField.syncedSerialized === serializedProp
                    ? editingField.text
                    : serializedProp;

                return (
                  <DiagnosticBriefListField
                    key={key}
                    id={`${idPrefix}-${key}`}
                    name={key}
                    label={t(`fields.${key}.label`)}
                    placeholder={t(`fields.${key}.placeholder`)}
                    items={items}
                    value={inputValue}
                    disabled={disabled}
                    getRemoveAriaLabel={(item) =>
                      t("removeItemAriaLabel", { item })
                    }
                    onFocus={() => handleListFocus(key, serializedProp)}
                    onChange={(raw) => handleListChange(key, raw)}
                    onBlur={() => setEditingField(null)}
                    onRemoveItem={(item) => handleRemoveItem(key, item)}
                  />
                );
              })}
            </div>

            <Field>
              <FieldLabel htmlFor={`${idPrefix}-notes`}>
                {t("fields.notes.label")}
              </FieldLabel>
              <Textarea
                id={`${idPrefix}-notes`}
                name="diagnosticNotes"
                value={displayedNotes}
                placeholder={t("fields.notes.placeholder")}
                maxLength={MAX_DIAGNOSTIC_BRIEF_NOTES_LENGTH}
                disabled={disabled}
                onFocus={() =>
                  setEditingField({
                    key: "notes",
                    text: currentNotesProp,
                    syncedSerialized: currentNotesProp,
                  })
                }
                onChange={(event) => handleNotesChange(event.target.value)}
                onBlur={handleNotesBlur}
              />
              <FieldDescription>{t("fields.notes.hint")}</FieldDescription>
            </Field>
          </FieldGroup>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
