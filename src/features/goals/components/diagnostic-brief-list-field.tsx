"use client";

import { XIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export interface DiagnosticBriefListFieldProps {
  id: string;
  name: string;
  label: string;
  placeholder: string;
  items: readonly string[];
  value: string;
  disabled?: boolean;
  getRemoveAriaLabel: (item: string) => string;
  onFocus: () => void;
  onChange: (rawValue: string) => void;
  onBlur: () => void;
  onRemoveItem: (item: string) => void;
}

/**
 * Comma-separated text input paired with removable tag chips for a Diagnostic Brief list field.
 */
export function DiagnosticBriefListField({
  id,
  name,
  label,
  placeholder,
  items,
  value,
  disabled = false,
  getRemoveAriaLabel,
  onFocus,
  onChange,
  onBlur,
  onRemoveItem,
}: DiagnosticBriefListFieldProps) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        name={name}
        type="text"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onFocus={onFocus}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
      />
      {items.length > 0 ? (
        <div className="flex min-w-0 flex-wrap gap-1.5 pt-1">
          {items.map((item) => (
            <Badge
              key={item}
              variant="secondary"
              className="h-auto max-w-full gap-1 py-0.5 pr-1 text-left break-words whitespace-normal"
            >
              <span className="min-w-0 break-words">{item}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                disabled={disabled}
                aria-label={getRemoveAriaLabel(item)}
                onClick={() => onRemoveItem(item)}
                className="size-5 shrink-0 rounded-full"
              >
                <XIcon aria-hidden="true" />
              </Button>
            </Badge>
          ))}
        </div>
      ) : null}
    </Field>
  );
}
