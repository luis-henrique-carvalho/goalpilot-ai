"use client";

import { useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type {
  RoadmapContent,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import { useIsMobile } from "@/hooks/use-mobile";
import { RoadmapDraftPanel, type NodeSelection } from "./roadmap-draft-panel";

export function RoadmapNodeModal({
  proposal,
  selection,
  content,
  locale,
  masteredTopics,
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
  onAdd,
  onRemove,
}: {
  proposal: RoadmapProposalDTO | null;
  selection: NodeSelection | null;
  content: RoadmapContent | null;
  locale: string;
  masteredTopics: string[];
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
  onAdd: (id: string) => void;
  onRemove: (value: RoadmapContent) => void;
}) {
  const isMobile = useIsMobile();
  const t = useTranslations("Goals.roadmap");
  const open = Boolean(proposal && selection && content);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) onClose();
  };

  const body =
    proposal && selection && content ? (
      <RoadmapDraftPanel
        proposal={proposal}
        selection={selection}
        locale={locale}
        masteredTopics={masteredTopics}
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
        onAdd={onAdd}
        onRemove={onRemove}
      />
    ) : null;

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="max-h-[85vh] overflow-y-auto overscroll-contain rounded-t-2xl p-4 pb-8"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>{t("nodeDetails")}</SheetTitle>
          </SheetHeader>
          {body}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[85vh] overflow-y-auto overscroll-contain p-5 sm:max-w-lg"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{t("nodeDetails")}</DialogTitle>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}
