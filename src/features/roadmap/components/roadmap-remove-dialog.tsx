"use client";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { RoadmapContent } from "@/features/roadmap/roadmap.schemas";
import type { NodeSelection } from "./roadmap-draft-panel";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
  return (
    <AlertDialog open={removeOpen} onOpenChange={setRemoveOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("confirmRemoveTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("confirmRemoveDescription")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="outline" onClick={() => setRemoveOpen(false)}>
            {t("cancelEditing")}
          </Button>
          <Button
            onClick={() => {
              onRemove({
                ...content,
                challenges: content.challenges.filter(
                  (x) => x.id !== selection.id,
                ),
              });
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
