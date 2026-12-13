"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  COMMON_TIMEZONES,
  STUDY_SCHEDULE_DAYS,
  formatMinutesAsHours,
} from "@/features/goals/goal-date-utils";
import {
  calculateWeeklyMinutes,
  type DailyMinutesFields,
  type StudyScheduleInput,
} from "@/features/goals/goals.schemas";

interface StudyScheduleFieldsProps {
  schedule: StudyScheduleInput;
  errors: {
    timezone?: string;
    weeklyMinutes?: string;
  };
  onChange: (next: StudyScheduleInput) => void;
  idPrefix?: string;
  isPrefilled?: boolean;
}

/**
 * Editable Monday–Sunday Study Schedule minute inputs and IANA timezone selector.
 */
export function StudyScheduleFields({
  schedule,
  errors,
  onChange,
  idPrefix,
  isPrefilled = false,
}: StudyScheduleFieldsProps) {
  const t = useTranslations("Goals.schedule");

  const weeklyMinutes = calculateWeeklyMinutes(schedule);
  const weeklyHours = formatMinutesAsHours(weeklyMinutes);
  const matchedPreset = COMMON_TIMEZONES.includes(
    schedule.timezone as (typeof COMMON_TIMEZONES)[number],
  )
    ? schedule.timezone
    : "";
  const timezoneInputId = idPrefix ? `${idPrefix}-timezone` : "goal-timezone";
  const timezonePresetId = idPrefix
    ? `${idPrefix}-timezone-preset`
    : "goal-timezone-preset";

  function handleDayChange(field: keyof DailyMinutesFields, rawValue: string) {
    const parsed = rawValue === "" ? 0 : Number.parseInt(rawValue, 10);
    const clamped = Number.isNaN(parsed)
      ? 0
      : Math.max(0, Math.min(720, parsed));
    onChange({
      ...schedule,
      [field]: clamped,
    });
  }

  return (
    <FieldSet>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FieldLegend>{t("legend")}</FieldLegend>
        <div className="flex flex-wrap items-center gap-2">
          {isPrefilled ? (
            <Badge variant="outline">{t("prefilledBadge")}</Badge>
          ) : null}
          <Badge variant={weeklyMinutes > 0 ? "secondary" : "outline"}>
            {t("weeklyTotal", { hours: weeklyHours, minutes: weeklyMinutes })}
          </Badge>
        </div>
      </div>
      <FieldDescription>{t("description")}</FieldDescription>
      {isPrefilled ? (
        <FieldDescription>{t("prefilledHint")}</FieldDescription>
      ) : null}

      <FieldGroup>
        <Field data-invalid={Boolean(errors.weeklyMinutes)}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-7">
            {STUDY_SCHEDULE_DAYS.map(({ field, dayKey }) => {
              const inputId = `${idPrefix ?? "study-schedule"}-${dayKey}`;
              return (
                <div key={field} className="flex flex-col gap-1.5">
                  <FieldLabel htmlFor={inputId}>
                    {t(`days.${dayKey}`)}
                  </FieldLabel>
                  <Input
                    id={inputId}
                    name={field}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={720}
                    step={5}
                    value={schedule[field]}
                    aria-invalid={Boolean(errors.weeklyMinutes)}
                    onChange={(event) =>
                      handleDayChange(field, event.target.value)
                    }
                  />
                </div>
              );
            })}
          </div>
          {errors.weeklyMinutes ? (
            <FieldError>{errors.weeklyMinutes}</FieldError>
          ) : null}
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field data-invalid={Boolean(errors.timezone)}>
            <FieldLabel htmlFor={timezoneInputId}>
              {t("timezoneLabel")}
            </FieldLabel>
            <Input
              id={timezoneInputId}
              name="timezone"
              type="text"
              value={schedule.timezone}
              placeholder={t("timezonePlaceholder")}
              aria-invalid={Boolean(errors.timezone)}
              onChange={(event) =>
                onChange({ ...schedule, timezone: event.target.value })
              }
            />
            <FieldDescription>{t("timezoneHint")}</FieldDescription>
            {errors.timezone ? (
              <FieldError>{errors.timezone}</FieldError>
            ) : null}
          </Field>

          <Field>
            <FieldLabel htmlFor={timezonePresetId}>
              {t("timezonePresetLabel")}
            </FieldLabel>
            <Select
              value={matchedPreset}
              onValueChange={(value) => {
                if (typeof value === "string" && value.length > 0) {
                  onChange({ ...schedule, timezone: value });
                }
              }}
            >
              <SelectTrigger id={timezonePresetId} className="w-full">
                <SelectValue placeholder={t("timezonePresetPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {COMMON_TIMEZONES.map((zone) => (
                    <SelectItem key={zone} value={zone}>
                      {zone}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        </div>
      </FieldGroup>
    </FieldSet>
  );
}
