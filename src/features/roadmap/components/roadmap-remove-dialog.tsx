"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { RoadmapContent } from "@/features/roadmap/roadmap.schemas";
import { removeMilestoneFromContent } from "./roadmap-draft-helpers";
import type { NodeSelection } from "./roadmap-draft-panel";

export function RemoveDialog({
  removeOpen,
  setRemoveOpen,
  onRemove,
  content,
  selection,
}: {
  removeOpen: boolean;
  setRemoveOpen: (v: boolean) => void;
  onRemove: (v: RoadmapContent) => void;
  content: RoadmapContent;
  selection: NodeSelection;
}) {
  const t = useTranslations("Goals.roadmap");
  const isMilestone = selection.type === "milestone";
  const remainingMilestones = isMilestone
    ? content.milestones.filter((m) => m.id !== selection.id)
    : [];
  const linkedChallenges = isMilestone
    ? content.challenges.filter((c) => c.milestoneId === selection.id)
    : [];
  const [reassignTargetId, setReassignTargetId] = useState<string>("");

  const effectiveTargetId =
    reassignTargetId &&
    remainingMilestones.some((m) => m.id === reassignTargetId)
      ? reassignTargetId
      : (remainingMilestones[0]?.id ?? "");

  return (
    <AlertDialog open={removeOpen} onOpenChange={setRemoveOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isMilestone
              ? t("confirmRemoveMilestoneTitle")
              : t("confirmRemoveTitle")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isMilestone
              ? linkedChallenges.length > 0
                ? t("confirmRemoveMilestoneWithChallenges", {
                    count: linkedChallenges.length,
                  })
                : t("confirmRemoveMilestoneDescription")
              : t("confirmRemoveDescription")}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {isMilestone &&
        linkedChallenges.length > 0 &&
        remainingMilestones.length > 1 ? (
          <div className="space-y-2 py-1">
            <Label htmlFor="reassign-milestone-select">
              {t("reassignMilestoneLabel")}
            </Label>
            <Select
              value={effectiveTargetId}
              onValueChange={(value) => {
                if (value) setReassignTargetId(value);
              }}
            >
              <SelectTrigger id="reassign-milestone-select" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {remainingMilestones.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.title}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        ) : null}

        <AlertDialogFooter>
          <Button variant="outline" onClick={() => setRemoveOpen(false)}>
            {t("cancelEditing")}
          </Button>
          <Button
            disabled={isMilestone && content.milestones.length <= 1}
            onClick={() => {
              if (isMilestone) {
                onRemove(
                  removeMilestoneFromContent(
                    content,
                    selection.id,
                    effectiveTargetId,
                  ),
                );
              } else {
                onRemove({
                  ...content,
                  challenges: content.challenges.filter(
                    (x) => x.id !== selection.id,
                  ),
                });
              }
              setRemoveOpen(false);
            }}
          >
            {t("confirmRemove")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
