"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Typography } from "@/components/ui/typography";
import type { RoadmapContent } from "@/features/roadmap/roadmap.schemas";
import { ChallengeEditor } from "./challenge-editor";
import { EditTextField } from "./edit-text-field";

export function RoadmapNodeForm({
  milestone,
  challenge,
  milestones,
  saving,
  error,
  onPatchMilestone,
  onPatchChallenge,
  onSave,
  onCancel,
  onClose,
}: {
  milestone?: RoadmapContent["milestones"][number];
  challenge?: RoadmapContent["challenges"][number];
  milestones: RoadmapContent["milestones"];
  saving: boolean;
  error: string | null;
  onPatchMilestone: (
    values: Partial<RoadmapContent["milestones"][number]>,
  ) => void;
  onPatchChallenge: (
    index: number,
    values: Partial<RoadmapContent["challenges"][number]>,
  ) => void;
  onSave: () => void;
  onCancel: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("Goals.roadmap");

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <Typography
          as="h3"
          variant="unstyled"
          className="text-sm font-semibold text-foreground"
        >
          {milestone ? t("editMilestoneNode") : t("editChallengeNode")}
        </Typography>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onClose}
          aria-label={t("closeDetails")}
        >
          <X />
        </Button>
      </div>
      {error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{t(error)}</AlertDescription>
        </Alert>
      ) : null}
      {milestone ? (
        <>
          <EditTextField
            id="panel-title"
            label={t("fieldTitle")}
            value={milestone.title}
            onChange={(title) => onPatchMilestone({ title })}
          />
          <EditTextField
            id="panel-description"
            label={t("fieldDescription")}
            value={milestone.description}
            multiline
            onChange={(description) => onPatchMilestone({ description })}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <EditTextField
              id="panel-date"
              label={t("fieldTargetDate")}
              type="date"
              value={milestone.targetDate}
              onChange={(targetDate) => onPatchMilestone({ targetDate })}
            />
            <div className="space-y-2">
              <Label htmlFor="panel-estimated-hours">
                {t("fieldEstimatedHours")}
              </Label>
              <Input
                id="panel-estimated-hours"
                type="number"
                min={1}
                max={5000}
                value={milestone.estimatedHours ?? ""}
                onChange={(event) =>
                  onPatchMilestone({
                    estimatedHours: event.target.value
                      ? Number(event.target.value)
                      : undefined,
                  })
                }
              />
            </div>
          </div>
          <EditTextField
            id="panel-topics"
            label={t("fieldTopics")}
            multiline
            required={false}
            value={milestone.topics.join("\n")}
            onChange={(topics) =>
              onPatchMilestone({ topics: topics.split("\n") })
            }
          />
          <EditTextField
            id="panel-competency-goal"
            label={t("fieldCompetencyGoal")}
            required={false}
            value={milestone.competencyGoal ?? ""}
            onChange={(competencyGoal) => onPatchMilestone({ competencyGoal })}
          />
          <EditTextField
            id="panel-why-phase-now"
            label={t("fieldWhyThisPhaseNow")}
            multiline
            required={false}
            value={milestone.whyThisPhaseNow ?? ""}
            onChange={(whyThisPhaseNow) =>
              onPatchMilestone({ whyThisPhaseNow })
            }
          />
          <EditTextField
            id="panel-exit-proof"
            label={t("fieldExitProof")}
            required={false}
            value={milestone.exitProof ?? ""}
            onChange={(exitProof) => onPatchMilestone({ exitProof })}
          />
          {milestones.length > 1 ? (
            <div className="space-y-2">
              <Label>{t("fieldPrerequisites")}</Label>
              <div className="flex flex-wrap gap-3">
                {milestones
                  .filter((other) => other.id !== milestone.id)
                  .map((other, idx) => {
                    const checked = (
                      milestone.prerequisiteMilestoneIds ?? []
                    ).includes(other.id);
                    return (
                      <label
                        key={other.id}
                        className="inline-flex cursor-pointer items-center gap-2 text-xs"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(next) => {
                            const prev =
                              milestone.prerequisiteMilestoneIds ?? [];
                            const updated = next
                              ? [...new Set([...prev, other.id])]
                              : prev.filter((id) => id !== other.id);
                            onPatchMilestone({
                              prerequisiteMilestoneIds: updated,
                            });
                          }}
                        />
                        <span>
                          {other.title ||
                            t("milestoneNumber", { number: idx + 1 })}
                        </span>
                      </label>
                    );
                  })}
              </div>
            </div>
          ) : null}
        </>
      ) : challenge ? (
        <ChallengeEditor
          challenges={[challenge]}
          milestones={milestones}
          onChange={onPatchChallenge}
          singleMode
        />
      ) : null}
      <div className="flex flex-wrap gap-2 border-t border-border pt-3">
        <Button type="submit" size="sm" disabled={saving}>
          {t("saveChanges")}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          {t("cancelEditing")}
        </Button>
      </div>
    </form>
  );
}
