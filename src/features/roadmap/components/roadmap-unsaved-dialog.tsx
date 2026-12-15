"use client";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { RoadmapContent } from "@/features/roadmap/roadmap.schemas";

export function UnsavedDialog({
  pending,
  setPending,
  setDirty,
  onDiscard,
  isSubmitting,
  savePanel,
}: {
  pending: ((saved?: RoadmapContent) => void) | null;
  setPending: React.Dispatch<
    React.SetStateAction<((saved?: RoadmapContent) => void) | null>
  >;
  setDirty: React.Dispatch<React.SetStateAction<boolean>>;
  onDiscard?: () => void;
  isSubmitting: boolean;
  savePanel: (
    after?: (saved: RoadmapContent) => void,
    override?: RoadmapContent,
    onError?: () => void,
  ) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  return (
    <AlertDialog
      open={pending !== null}
      onOpenChange={(open) => {
        if (!open) setPending(null);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("unsavedTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("unsavedDescription")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="outline" onClick={() => setPending(null)}>
            {t("continueEditing")}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              const next = pending;
              setPending(null);
              setDirty(false);
              onDiscard?.();
              next?.();
            }}
          >
            {t("discardChanges")}
          </Button>
          <Button
            disabled={isSubmitting}
            onClick={() => {
              const next = pending;
              savePanel(
                (saved) => {
                  setPending(null);
                  next?.(saved);
                },
                undefined,
                () => setPending(null),
              );
            }}
          >
            {t("saveChanges")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
