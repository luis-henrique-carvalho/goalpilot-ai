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
export function UnsavedDialog({
  pending,
  setPending,
  setDirty,
  isSubmitting,
  savePanel,
}: {
  pending: (() => void) | null;
  setPending: React.Dispatch<React.SetStateAction<(() => void) | null>>;
  setDirty: React.Dispatch<React.SetStateAction<boolean>>;
  isSubmitting: boolean;
  savePanel: (after?: () => void) => void;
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
              next?.();
            }}
          >
            {t("discardChanges")}
          </Button>
          <Button
            disabled={isSubmitting}
            onClick={() => {
              const next = pending;
              savePanel(() => {
                setPending(null);
                next?.();
              });
            }}
          >
            {t("saveChanges")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
