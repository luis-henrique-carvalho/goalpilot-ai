"use client";
import { useTranslations } from "next-intl";
import { Typography } from "@/components/ui/typography";
import { Button } from "@/components/ui/button";
import { RoadmapEditor } from "./roadmap-editor";
import { RoadmapDisplay } from "./roadmap-display";
import { RoadmapDraftPanel, type NodeSelection } from "./roadmap-draft-panel";
import type { AppLocale } from "@/i18n/routing";
import type {
  RoadmapContent,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
function closeEditor(
  setEditing: (value: boolean) => void,
  setError: (value: null) => void,
) {
  setEditing(false);
  setError(null);
}
export function DraftArea({
  selected,
  active,
  showActive,
  editing,
  localToday,
  isSubmitting,
  setEditing,
  setError,
  view,
  goalTitle,
  locale,
  masteredTopics,
  isPro,
  toggleMastery,
  node,
  content,
  panelEditing,
  setPanelEditing,
  setContent,
  setDirty,
  savePanel,
  resetPanel,
  onCancelEdit,
  setNode,
  guard,
  selectNode,
  approve,
  setSelectedId,
}: {
  selected: RoadmapProposalDTO | null;
  active: RoadmapProposalDTO | null;
  showActive: boolean;
  editing: boolean;
  localToday: string | null;
  isSubmitting: boolean;
  setEditing: React.Dispatch<React.SetStateAction<boolean>>;
  setError: (value: null) => void;
  view: "map" | "list";
  goalTitle: string;
  locale: AppLocale;
  masteredTopics: string[];
  isPro: boolean;
  toggleMastery: (topic: string, mastered: boolean) => void;
  node: NodeSelection | null;
  content: RoadmapContent | null;
  panelEditing: boolean;
  setPanelEditing: React.Dispatch<React.SetStateAction<boolean>>;
  setContent: React.Dispatch<React.SetStateAction<RoadmapContent | null>>;
  setDirty: React.Dispatch<React.SetStateAction<boolean>>;
  savePanel: (
    after?: (saved: RoadmapContent) => void,
    override?: RoadmapContent,
    onError?: () => void,
  ) => void;
  resetPanel: () => void;
  onCancelEdit: () => void;
  setNode: React.Dispatch<React.SetStateAction<NodeSelection | null>>;
  guard: (action: (saved?: RoadmapContent) => void) => void;
  selectNode: (type: "milestone" | "challenge", id: string) => void;
  approve: () => void;
  setSelectedId: React.Dispatch<React.SetStateAction<string | null>>;
}) {
  const t = useTranslations("Goals.roadmap");
  const listPanelOpen = view === "list" && Boolean(node && content);
  return selected && (!active || !showActive || editing) ? (
    <div className="space-y-4">
      <Typography variant="unstyled" as="h2" className="text-lg font-semibold">
        {t("proposedRoadmap")}
      </Typography>
      {editing ? (
        <RoadmapEditor
          key={selected.id}
          proposal={selected}
          localToday={localToday}
          saving={isSubmitting}
          onSave={(value) => savePanel(undefined, value)}
          onCancel={() => closeEditor(setEditing, setError)}
        />
      ) : (
        <>
          <div
            className={
              listPanelOpen
                ? "md:grid md:grid-cols-[minmax(0,1fr)_24rem] md:items-start md:gap-4"
                : "relative"
            }
          >
            <div className={view === "list" ? "min-w-0 space-y-4" : "min-w-0"}>
              <RoadmapDisplay
                onSelect={selectNode}
                proposal={selected}
                view={view}
                goalTitle={goalTitle}
                locale={locale}
                masteredTopics={masteredTopics}
                onToggleMastery={isPro ? toggleMastery : undefined}
                masteryPending={isSubmitting}
              />
            </div>
            {node && content && (
              <RoadmapDraftPanel
                proposal={selected}
                selection={node}
                view={view}
                locale={locale}
                masteredTopics={masteredTopics}
                onToggleMastery={isPro ? toggleMastery : undefined}
                masteryPending={isSubmitting}
                isPro={isPro}
                localToday={localToday}
                content={content}
                editing={panelEditing}
                setEditing={setPanelEditing}
                onChange={(value) => {
                  setContent(value);
                  setDirty(true);
                }}
                onSave={() => savePanel()}
                onCancelEdit={onCancelEdit}
                onAdd={(id) => setNode({ type: "challenge", id })}
                onRemove={(value) => savePanel(undefined, value)}
                onClose={() => guard(resetPanel)}
              />
            )}
          </div>
          {isPro ? (
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => guard(approve)} disabled={isSubmitting}>
                {isSubmitting ? t("approving") : t("approve")}
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  guard(() => {
                    resetPanel();
                    setSelectedId(selected.id);
                    setEditing(true);
                  })
                }
                disabled={isSubmitting}
              >
                {t("editProposal")}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  ) : null;
}
