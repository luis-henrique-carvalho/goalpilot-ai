"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type {
  RoadmapContent,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import { normalizeRoadmapContent } from "./roadmap-draft-helpers";
import { RoadmapNodeDetails } from "./roadmap-node-details";
import { RoadmapNodeForm } from "./roadmap-node-form";
import { RemoveDialog } from "./roadmap-remove-dialog";

export type NodeSelection = { type: "milestone" | "challenge"; id: string };

export function RoadmapDraftPanel({
  proposal,
  selection,
  locale,
  masteredTopics,
  highlightedNodeIds = [],
  onToggleMastery,
  masteryPending,
  isPro,
  isViewingActive = false,
  localToday,
  content,
  editing,
  setEditing,
  error = null,
  onChange,
  onSave,
  onCancelEdit,
  onClose,
  onSelectNode,
  onAdd,
  onRemove,
}: {
  proposal: RoadmapProposalDTO;
  selection: NodeSelection;
  locale: string;
  masteredTopics: string[];
  highlightedNodeIds?: readonly string[];
  onToggleMastery?: (topic: string, mastered: boolean) => void;
  masteryPending: boolean;
  isPro: boolean;
  isViewingActive?: boolean;
  localToday: string | null;
  content: RoadmapContent;
  editing: boolean;
  setEditing: (value: boolean) => void;
  error?: string | null;
  onChange: (value: RoadmapContent) => void;
  onSave: () => void;
  onCancelEdit: () => void;
  onClose: () => void;
  onSelectNode?: (type: "milestone" | "challenge", id: string) => void;
  onAdd: (id: string) => void;
  onRemove: (value: RoadmapContent) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const [removeOpen, setRemoveOpen] = useState(false);

  const sortedMilestones = [...content.milestones].sort((a, b) =>
    a.targetDate.localeCompare(b.targetDate),
  );
  const milestoneIndex =
    selection.type === "milestone"
      ? sortedMilestones.findIndex((x) => x.id === selection.id)
      : -1;
  const m =
    selection.type === "milestone"
      ? content.milestones.find((x) => x.id === selection.id)
      : undefined;
  const c =
    selection.type === "challenge"
      ? content.challenges.find((x) => x.id === selection.id)
      : undefined;

  if (!m && !c) return null;

  const canEditDraft = isPro && !isViewingActive;
  const canRemoveCurrentNode = Boolean(
    c || (m && content.milestones.length > 1),
  );

  const patchMilestone = (values: Partial<NonNullable<typeof m>>) =>
    onChange({
      ...content,
      milestones: content.milestones.map((x) =>
        x.id === selection.id ? { ...x, ...values } : x,
      ),
    });

  const patchChallenge = (_: number, values: Partial<NonNullable<typeof c>>) =>
    onChange({
      ...content,
      challenges: content.challenges.map((x) =>
        x.id === selection.id ? { ...x, ...values } : x,
      ),
    });

  return (
    <div className="space-y-4">
      {!editing || !canEditDraft ? (
        <>
          <RoadmapNodeDetails
            selectedMilestone={m}
            milestoneIndex={milestoneIndex >= 0 ? milestoneIndex : 0}
            allMilestones={sortedMilestones}
            milestoneChallenges={
              m
                ? content.challenges.filter((item) => item.milestoneId === m.id)
                : []
            }
            selectedChallenge={c}
            challengeMilestoneTitle={
              content.milestones.find((x) => x.id === c?.milestoneId)?.title
            }
            locale={locale}
            masteredTopics={masteredTopics}
            isHighlighted={highlightedNodeIds.includes(selection.id)}
            onToggleMastery={onToggleMastery}
            masteryPending={masteryPending}
            onSelectNode={onSelectNode}
          />
          {error ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{t(error)}</AlertDescription>
            </Alert>
          ) : null}
          {isViewingActive && isPro ? (
            <Alert>
              <AlertDescription className="text-xs">
                {t("activeImmutableHint")}
              </AlertDescription>
            </Alert>
          ) : null}
          {canEditDraft ? (
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              <Button type="button" size="sm" onClick={() => setEditing(true)}>
                <Pencil data-icon="inline-start" />
                {m ? t("editMilestoneNode") : t("editChallengeNode")}
              </Button>
              {m ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const id = crypto.randomUUID();
                    onChange({
                      ...content,
                      challenges: [
                        ...content.challenges,
                        {
                          id,
                          milestoneId: m.id,
                          title: "",
                          date: localToday ?? proposal.weekStart,
                          durationMinutes: 30,
                          instructions: "",
                          completionCriterion: "",
                        },
                      ],
                    });
                    onAdd(id);
                    setEditing(true);
                  }}
                  disabled={content.challenges.length >= 30}
                >
                  <Plus data-icon="inline-start" />
                  {t("addChallenge")}
                </Button>
              ) : null}
              {canRemoveCurrentNode ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setRemoveOpen(true)}
                >
                  <Trash2 data-icon="inline-start" />
                  {t("confirmRemove")}
                </Button>
              ) : null}
            </div>
          ) : null}
        </>
      ) : (
        <RoadmapNodeForm
          milestone={m}
          challenge={c}
          milestones={content.milestones}
          saving={masteryPending}
          error={error}
          onPatchMilestone={patchMilestone}
          onPatchChallenge={patchChallenge}
          onSave={onSave}
          onCancel={onCancelEdit}
          onClose={onClose}
        />
      )}
      <RemoveDialog
        removeOpen={removeOpen}
        setRemoveOpen={setRemoveOpen}
        onRemove={(next) => onRemove(normalizeRoadmapContent(next))}
        content={content}
        selection={selection}
      />
    </div>
  );
}
