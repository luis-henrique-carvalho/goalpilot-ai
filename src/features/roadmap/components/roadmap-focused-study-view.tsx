"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type {
  RoadmapContent,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import { RoadmapDraftPanel, type NodeSelection } from "./roadmap-draft-panel";
import { RoadmapStudyBreadcrumb } from "./roadmap-study-breadcrumb";
import { RoadmapWeekSessionsRail } from "./roadmap-week-sessions-rail";

export function RoadmapFocusedStudyView({
  proposal,
  selection,
  content,
  view,
  locale,
  masteredTopics,
  highlightedNodeIds = [],
  onToggleMastery,
  masteryPending,
  isPro,
  isViewingActive,
  localToday,
  editing,
  setEditing,
  error,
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
  content: RoadmapContent;
  view: "map" | "list";
  locale: string;
  masteredTopics: string[];
  highlightedNodeIds?: readonly string[];
  onToggleMastery?: (topic: string, mastered: boolean) => void;
  masteryPending: boolean;
  isPro: boolean;
  isViewingActive: boolean;
  localToday: string | null;
  editing: boolean;
  setEditing: (value: boolean) => void;
  error: string | null;
  onChange: (value: RoadmapContent) => void;
  onSave: () => void;
  onCancelEdit: () => void;
  onClose: () => void;
  onSelectNode: (type: "milestone" | "challenge", id: string) => void;
  onAdd: (id: string) => void;
  onRemove: (value: RoadmapContent) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const sortedMilestones = [...content.milestones].sort((a, b) =>
    a.targetDate.localeCompare(b.targetDate),
  );
  const selectedChallenge =
    selection.type === "challenge"
      ? content.challenges.find((c) => c.id === selection.id)
      : undefined;
  const selectedMilestone =
    selection.type === "milestone"
      ? content.milestones.find((m) => m.id === selection.id)
      : selectedChallenge
        ? content.milestones.find((m) => m.id === selectedChallenge.milestoneId)
        : undefined;
  const milestoneIndex = selectedMilestone
    ? sortedMilestones.findIndex((m) => m.id === selectedMilestone.id)
    : -1;
  const challengeIndex = selectedChallenge
    ? content.challenges.findIndex((c) => c.id === selectedChallenge.id)
    : -1;
  const prevChallenge =
    challengeIndex > 0 ? content.challenges[challengeIndex - 1] : null;
  const nextChallenge =
    challengeIndex >= 0 && challengeIndex < content.challenges.length - 1
      ? content.challenges[challengeIndex + 1]
      : null;

  return (
    <section aria-label={t("nodeDetails")} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" size="sm" variant="outline" onClick={onClose}>
          <ArrowLeft data-icon="inline-start" />
          {view === "map" ? t("backToMap") : t("backToList")}
        </Button>

        {selectedChallenge ? (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!prevChallenge}
              onClick={() =>
                prevChallenge && onSelectNode("challenge", prevChallenge.id)
              }
            >
              <ArrowLeft data-icon="inline-start" />
              {t("previousChallenge")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!nextChallenge}
              onClick={() =>
                nextChallenge && onSelectNode("challenge", nextChallenge.id)
              }
            >
              {t("nextChallenge")}
              <ArrowRight data-icon="inline-end" />
            </Button>
          </div>
        ) : null}
      </div>

      <RoadmapStudyBreadcrumb
        view={view}
        selection={selection}
        selectedMilestone={selectedMilestone}
        milestoneIndex={milestoneIndex}
        selectedChallenge={selectedChallenge}
        onClose={onClose}
        onSelectMilestone={(id) => onSelectNode("milestone", id)}
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_15rem] xl:items-start">
        <Card className="min-w-0">
          <CardContent>
            <RoadmapDraftPanel
              proposal={proposal}
              selection={selection}
              locale={locale}
              masteredTopics={masteredTopics}
              highlightedNodeIds={highlightedNodeIds}
              onToggleMastery={onToggleMastery}
              masteryPending={masteryPending}
              isPro={isPro}
              isViewingActive={isViewingActive}
              localToday={localToday}
              content={content}
              editing={editing}
              setEditing={setEditing}
              error={error}
              onChange={onChange}
              onSave={onSave}
              onCancelEdit={onCancelEdit}
              onClose={onClose}
              onSelectNode={onSelectNode}
              onAdd={onAdd}
              onRemove={onRemove}
            />
          </CardContent>
        </Card>

        <RoadmapWeekSessionsRail
          challenges={content.challenges}
          selection={selection}
          highlightedNodeIds={highlightedNodeIds}
          onSelectChallenge={(id) => onSelectNode("challenge", id)}
        />
      </div>
    </section>
  );
}
