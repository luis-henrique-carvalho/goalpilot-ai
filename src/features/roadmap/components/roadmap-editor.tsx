"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EditTextField } from "@/features/roadmap/components/edit-text-field";
import { RemoveDialog } from "./roadmap-remove-dialog";
import { ChallengeEditor } from "@/features/roadmap/components/challenge-editor";
import type {
  RoadmapContent,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";

export function RoadmapEditor({
  proposal,
  saving,
  onSave,
  onCancel,
  localToday,
}: {
  proposal: RoadmapProposalDTO;
  localToday: string | null;
  saving: boolean;
  onSave: (content: RoadmapContent) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const [content, setContent] = useState<RoadmapContent>(() => ({
    milestones: proposal.milestones.map((item) => ({
      ...item,
      topics: [...item.topics],
    })),
    challenges: proposal.challenges.map((item) => ({ ...item })),
  }));
  const [removeIndex, setRemoveIndex] = useState<number | null>(null);
  const [topics, setTopics] = useState(() =>
    proposal.milestones.map((item) => item.topics.join("\n")),
  );
  function milestone(
    index: number,
    values: Partial<RoadmapContent["milestones"][number]>,
  ) {
    setContent((current) => ({
      ...current,
      milestones: current.milestones.map((item, i) =>
        i === index ? { ...item, ...values } : item,
      ),
    }));
  }
  function challenge(
    index: number,
    values: Partial<RoadmapContent["challenges"][number]>,
  ) {
    setContent((current) => ({
      ...current,
      challenges: current.challenges.map((item, i) =>
        i === index ? { ...item, ...values } : item,
      ),
    }));
  }
  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({
          ...content,
          milestones: content.milestones.map((item, index) => ({
            ...item,
            topics: topics[index]
              .split("\n")
              .map((topic) => topic.trim())
              .filter(Boolean),
          })),
        });
      }}
    >
      <Card>
        <CardHeader>
          <CardTitle>{t("editMilestones")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {content.milestones.map((item, index) => (
            <fieldset key={item.id} className="space-y-3 rounded-lg border p-4">
              <legend className="px-1 font-medium">
                {t("milestoneNumber", { number: index + 1 })}
              </legend>
              <EditTextField
                id={`milestone-title-${item.id}`}
                label={t("fieldTitle")}
                value={item.title}
                onChange={(value) => milestone(index, { title: value })}
              />
              <EditTextField
                id={`milestone-description-${item.id}`}
                label={t("fieldDescription")}
                multiline
                value={item.description}
                onChange={(value) => milestone(index, { description: value })}
              />
              <EditTextField
                id={`milestone-date-${item.id}`}
                label={t("fieldTargetDate")}
                type="date"
                value={item.targetDate}
                onChange={(value) => milestone(index, { targetDate: value })}
              />
              <EditTextField
                id={`milestone-topics-${item.id}`}
                label={t("fieldTopics")}
                multiline
                required={false}
                value={topics[index]}
                onChange={(value) =>
                  setTopics((current) =>
                    current.map((old, i) => (i === index ? value : old)),
                  )
                }
              />
            </fieldset>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("editChallenges")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <ChallengeEditor
            challenges={content.challenges}
            milestones={content.milestones}
            onChange={challenge}
            onRemove={setRemoveIndex}
          />
          <Button
            type="button"
            variant="outline"
            disabled={
              content.challenges.length >= 30 || !content.milestones.length
            }
            onClick={() =>
              setContent((current) => ({
                ...current,
                challenges: [
                  ...current.challenges,
                  {
                    id: crypto.randomUUID(),
                    milestoneId: current.milestones[0].id,
                    title: "",
                    date: localToday ?? proposal.weekStart,
                    durationMinutes: 30,
                    instructions: "",
                    completionCriterion: "",
                  },
                ],
              }))
            }
          >
            {t("addChallenge")}
          </Button>
        </CardContent>
      </Card>
      {removeIndex !== null && content.challenges[removeIndex] && (
        <RemoveDialog
          removeOpen
          setRemoveOpen={(open) => {
            if (!open) setRemoveIndex(null);
          }}
          selection={{
            type: "challenge",
            id: content.challenges[removeIndex].id,
          }}
          content={content}
          onRemove={(value) => {
            setContent(value);
            setRemoveIndex(null);
          }}
        />
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? t("saving") : t("saveChanges")}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={saving}
          onClick={onCancel}
        >
          {t("cancelEditing")}
        </Button>
      </div>
    </form>
  );
}
