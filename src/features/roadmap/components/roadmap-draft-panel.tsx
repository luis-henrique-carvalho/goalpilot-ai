"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EditTextField } from "./edit-text-field";
import { ChallengeEditor } from "./challenge-editor";
import { RemoveDialog } from "./roadmap-remove-dialog";
import { RoadmapNodeDetails } from "./roadmap-node-details";

import type {
  RoadmapContent,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";

export type NodeSelection = { type: "milestone" | "challenge"; id: string };
export function RoadmapDraftPanel({
  proposal,
  selection,
  view,
  locale,
  masteredTopics,
  onToggleMastery,
  masteryPending,
  isPro,
  localToday,
  content,
  editing,
  setEditing,
  onChange,
  onSave,
  onCancelEdit,
  onClose,
  onAdd,
  onRemove,
}: {
  proposal: RoadmapProposalDTO;
  selection: NodeSelection;
  view: "map" | "list";
  locale: string;
  masteredTopics: string[];
  onToggleMastery?: (topic: string, mastered: boolean) => void;
  masteryPending: boolean;
  isPro: boolean;
  localToday: string | null;
  content: RoadmapContent;
  editing: boolean;
  setEditing: (value: boolean) => void;
  onChange: (value: RoadmapContent) => void;
  onSave: () => void;
  onCancelEdit: () => void;
  onClose: () => void;
  onAdd: (id: string) => void;
  onRemove: (value: RoadmapContent) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const [removeOpen, setRemoveOpen] = useState(false);
  const m =
    selection.type === "milestone"
      ? content.milestones.find((x) => x.id === selection.id)
      : undefined;
  const c =
    selection.type === "challenge"
      ? content.challenges.find((x) => x.id === selection.id)
      : undefined;
  if (!m && !c) return null;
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
    <aside
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 max-h-[70vh] overflow-y-auto rounded-t-xl border bg-card p-4 shadow-lg md:inset-x-auto md:top-4 md:bottom-auto md:rounded-lg",
        view === "list"
          ? "md:sticky md:z-auto md:w-full"
          : "md:absolute md:right-4 md:w-96",
      )}
      aria-label={t("nodeDetails")}
    >
      {!editing ? (
        <>
          <RoadmapNodeDetails
            selectedMilestone={m}
            selectedChallenge={c}
            challengeMilestoneTitle={
              content.milestones.find((x) => x.id === c?.milestoneId)?.title
            }
            locale={locale}
            masteredTopics={masteredTopics}
            onToggleMastery={onToggleMastery}
            masteryPending={masteryPending}
            onClose={onClose}
            embedded
          />
          {isPro && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={() => setEditing(true)}>
                {m ? t("editMilestoneNode") : t("editChallengeNode")}
              </Button>
              {m && (
                <Button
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
                  {t("addChallenge")}
                </Button>
              )}
              {c && (
                <Button variant="outline" onClick={() => setRemoveOpen(true)}>
                  {t("confirmRemove")}
                </Button>
              )}
            </div>
          )}
        </>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            onSave();
          }}
        >
          {m ? (
            <>
              <EditTextField
                id="panel-title"
                label={t("fieldTitle")}
                value={m.title}
                onChange={(title) => patchMilestone({ title })}
              />
              <EditTextField
                id="panel-description"
                label={t("fieldDescription")}
                value={m.description}
                multiline
                onChange={(description) => patchMilestone({ description })}
              />
              <EditTextField
                id="panel-date"
                label={t("fieldTargetDate")}
                type="date"
                value={m.targetDate}
                onChange={(targetDate) => patchMilestone({ targetDate })}
              />
              <EditTextField
                id="panel-topics"
                label={t("fieldTopics")}
                multiline
                required={false}
                value={m.topics.join("\n")}
                onChange={(topics) =>
                  patchMilestone({ topics: topics.split("\n") })
                }
              />
            </>
          ) : (
            c && (
              <ChallengeEditor
                challenges={[c]}
                milestones={content.milestones}
                onChange={patchChallenge}
                singleMode
              />
            )
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={masteryPending}>
              {t("saveChanges")}
            </Button>
            <Button type="button" variant="outline" onClick={onCancelEdit}>
              {t("cancelEditing")}
            </Button>
          </div>
        </form>
      )}
      <RemoveDialog
        {...{ removeOpen, setRemoveOpen, onRemove, content, selection }}
      />
    </aside>
  );
}
