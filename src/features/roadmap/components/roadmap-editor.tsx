"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChallengeEditor } from "@/features/roadmap/components/challenge-editor";
import type {
  RoadmapContent,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import {
  cloneRoadmapContent,
  normalizeRoadmapContent,
} from "./roadmap-draft-helpers";
import { RoadmapEditorMilestoneFieldset } from "./roadmap-editor-milestone-fieldset";
import { RemoveDialog } from "./roadmap-remove-dialog";

type RemoveTarget =
  { type: "challenge"; index: number } | { type: "milestone"; id: string };

function appendEmptyMilestone(
  current: RoadmapContent,
  id: string,
  fallbackDate: string,
): RoadmapContent {
  const lastMilestone = current.milestones[current.milestones.length - 1];
  return {
    ...current,
    milestones: [
      ...current.milestones,
      {
        id,
        title: "",
        description: "",
        targetDate: lastMilestone?.targetDate ?? fallbackDate,
        topics: [],
      },
    ],
  };
}

function appendEmptyChallenge(
  current: RoadmapContent,
  fallbackDate: string,
): RoadmapContent {
  return {
    ...current,
    challenges: [
      ...current.challenges,
      {
        id: crypto.randomUUID(),
        milestoneId: current.milestones[0].id,
        title: "",
        date: fallbackDate,
        durationMinutes: 30,
        instructions: "",
        completionCriterion: "",
      },
    ],
  };
}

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
  const [content, setContent] = useState<RoadmapContent>(() =>
    cloneRoadmapContent(proposal),
  );
  const [removeTarget, setRemoveTarget] = useState<RemoveTarget | null>(null);
  const [topicsById, setTopicsById] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      proposal.milestones.map((item) => [item.id, item.topics.join("\n")]),
    ),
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

  const removeSelection =
    removeTarget?.type === "milestone"
      ? { type: "milestone" as const, id: removeTarget.id }
      : removeTarget?.type === "challenge" &&
          content.challenges[removeTarget.index]
        ? {
            type: "challenge" as const,
            id: content.challenges[removeTarget.index].id,
          }
        : null;

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(
          normalizeRoadmapContent({
            ...content,
            milestones: content.milestones.map((item) => ({
              ...item,
              topics: (topicsById[item.id] ?? "")
                .split("\n")
                .map((topic) => topic.trim())
                .filter(Boolean),
            })),
          }),
        );
      }}
    >
      <Card>
        <CardHeader>
          <CardTitle>{t("editMilestones")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {content.milestones.map((item, index) => (
            <RoadmapEditorMilestoneFieldset
              key={item.id}
              item={item}
              index={index}
              milestones={content.milestones}
              topicsText={topicsById[item.id] ?? ""}
              onPatch={(values) => milestone(index, values)}
              onChangeTopics={(value) =>
                setTopicsById((current) => ({ ...current, [item.id]: value }))
              }
              onRequestRemove={() =>
                setRemoveTarget({ type: "milestone", id: item.id })
              }
            />
          ))}
          <Button
            type="button"
            variant="outline"
            disabled={content.milestones.length >= 40}
            onClick={() => {
              const id = crypto.randomUUID();
              setContent((current) =>
                appendEmptyMilestone(
                  current,
                  id,
                  localToday ?? proposal.weekStart,
                ),
              );
              setTopicsById((current) => ({ ...current, [id]: "" }));
            }}
          >
            <Plus data-icon="inline-start" />
            {t("addMilestone")}
          </Button>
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
            onRemove={(index) => setRemoveTarget({ type: "challenge", index })}
          />
          <Button
            type="button"
            variant="outline"
            disabled={
              content.challenges.length >= 30 || !content.milestones.length
            }
            onClick={() =>
              setContent((current) =>
                appendEmptyChallenge(current, localToday ?? proposal.weekStart),
              )
            }
          >
            {t("addChallenge")}
          </Button>
        </CardContent>
      </Card>
      {removeSelection ? (
        <RemoveDialog
          removeOpen
          setRemoveOpen={(open) => {
            if (!open) setRemoveTarget(null);
          }}
          selection={removeSelection}
          content={content}
          onRemove={(value) => {
            setContent(value);
            if (removeSelection.type === "milestone") {
              setTopicsById((current) => {
                const next = { ...current };
                delete next[removeSelection.id];
                return next;
              });
            }
            setRemoveTarget(null);
          }}
        />
      ) : null}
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
