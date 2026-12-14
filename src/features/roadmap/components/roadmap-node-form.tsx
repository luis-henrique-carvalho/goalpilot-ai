"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
          <EditTextField
            id="panel-date"
            label={t("fieldTargetDate")}
            type="date"
            value={milestone.targetDate}
            onChange={(targetDate) => onPatchMilestone({ targetDate })}
          />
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
