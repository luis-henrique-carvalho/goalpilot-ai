"use client";

import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EditTextField } from "@/features/roadmap/components/edit-text-field";
import type { RoadmapContent } from "@/features/roadmap/roadmap.schemas";

type Milestone = RoadmapContent["milestones"][number];

export function RoadmapEditorMilestoneFieldset({
  item,
  index,
  milestones,
  topicsText,
  onPatch,
  onChangeTopics,
  onRequestRemove,
}: {
  item: Milestone;
  index: number;
  milestones: Milestone[];
  topicsText: string;
  onPatch: (values: Partial<Milestone>) => void;
  onChangeTopics: (value: string) => void;
  onRequestRemove: () => void;
}) {
  const t = useTranslations("Goals.roadmap");

  return (
    <fieldset className="space-y-3 rounded-lg border p-4">
      <legend className="px-1 font-medium">
        {t("milestoneNumber", { number: index + 1 })}
      </legend>
      <EditTextField
        id={`milestone-title-${item.id}`}
        label={t("fieldTitle")}
        value={item.title}
        onChange={(title) => onPatch({ title })}
      />
      <EditTextField
        id={`milestone-description-${item.id}`}
        label={t("fieldDescription")}
        multiline
        value={item.description}
        onChange={(description) => onPatch({ description })}
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <EditTextField
          id={`milestone-date-${item.id}`}
          label={t("fieldTargetDate")}
          type="date"
          value={item.targetDate}
          onChange={(targetDate) => onPatch({ targetDate })}
        />
        <div className="space-y-2">
          <Label htmlFor={`milestone-hours-${item.id}`}>
            {t("fieldEstimatedHours")}
          </Label>
          <Input
            id={`milestone-hours-${item.id}`}
            type="number"
            min={1}
            max={5000}
            value={item.estimatedHours ?? ""}
            onChange={(event) =>
              onPatch({
                estimatedHours: event.target.value
                  ? Number(event.target.value)
                  : undefined,
              })
            }
          />
        </div>
      </div>
      <EditTextField
        id={`milestone-topics-${item.id}`}
        label={t("fieldTopics")}
        multiline
        required={false}
        value={topicsText}
        onChange={onChangeTopics}
      />
      <EditTextField
        id={`milestone-goal-${item.id}`}
        label={t("fieldCompetencyGoal")}
        required={false}
        value={item.competencyGoal ?? ""}
        onChange={(competencyGoal) => onPatch({ competencyGoal })}
      />
      <EditTextField
        id={`milestone-why-${item.id}`}
        label={t("fieldWhyThisPhaseNow")}
        multiline
        required={false}
        value={item.whyThisPhaseNow ?? ""}
        onChange={(whyThisPhaseNow) => onPatch({ whyThisPhaseNow })}
      />
      <EditTextField
        id={`milestone-exit-${item.id}`}
        label={t("fieldExitProof")}
        required={false}
        value={item.exitProof ?? ""}
        onChange={(exitProof) => onPatch({ exitProof })}
      />
      {milestones.length > 1 ? (
        <div className="space-y-2">
          <Label>{t("fieldPrerequisites")}</Label>
          <div className="flex flex-wrap gap-3">
            {milestones
              .filter((other) => other.id !== item.id)
              .map((other, otherIdx) => {
                const checked = (item.prerequisiteMilestoneIds ?? []).includes(
                  other.id,
                );
                return (
                  <label
                    key={other.id}
                    className="inline-flex cursor-pointer items-center gap-2 text-xs"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(next) => {
                        const prev = item.prerequisiteMilestoneIds ?? [];
                        const updated = next
                          ? [...new Set([...prev, other.id])]
                          : prev.filter((id) => id !== other.id);
                        onPatch({ prerequisiteMilestoneIds: updated });
                      }}
                    />
                    <span>
                      {other.title ||
                        t("milestoneNumber", { number: otherIdx + 1 })}
                    </span>
                  </label>
                );
              })}
          </div>
        </div>
      ) : null}
      {milestones.length > 1 ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="text-destructive hover:text-destructive"
          onClick={onRequestRemove}
        >
          <Trash2 data-icon="inline-start" />
          {t("removeMilestone", { number: index + 1 })}
        </Button>
      ) : null}
    </fieldset>
  );
}
