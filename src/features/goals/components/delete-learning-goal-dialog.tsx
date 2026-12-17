"use client";

import { useState } from "react";
import { Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { GoalServerErrorAlert } from "@/features/goals/components/goal-server-error-alert";
import { mapGoalMutationServerError } from "@/features/goals/goal-date-utils";
import type { LearningGoalDTO } from "@/features/goals/goals.schemas";
import { deleteLearningGoalAction } from "@/features/goals/server/goals.actions";
import { useRouter } from "@/i18n/navigation";

interface DeleteLearningGoalDialogProps {
  goal: LearningGoalDTO;
}

/**
 * Confirmation AlertDialog allowing active Pro subscribers to delete a Learning Goal
 * while preserving the shared Study Schedule.
 */
export function DeleteLearningGoalDialog({
  goal,
}: DeleteLearningGoalDialogProps) {
  const router = useRouter();
  const tDelete = useTranslations("Goals.deleteDialog");
  const tErrors = useTranslations("Goals.errors");
  const tToast = useTranslations("Goals.toast");

  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [serverError, setServerError] = useState<{
    message: string;
    isForbidden: boolean;
  } | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isDeleting) {
      return;
    }
    setOpen(nextOpen);
    if (nextOpen) {
      setServerError(null);
    }
  }

  async function handleConfirmDelete() {
    setServerError(null);
    setIsDeleting(true);
    try {
      const result = await deleteLearningGoalAction({ goalId: goal.id });
      if (!result.ok) {
        setServerError(
          mapGoalMutationServerError(result.errorCode, (key) => tErrors(key)),
        );
        return;
      }

      toast.add({ type: "success", title: tToast("deleted") });
      setOpen(false);
      router.refresh();
    } catch {
      setServerError({ message: tErrors("GENERIC"), isForbidden: false });
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger
        render={
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="min-h-11 px-3"
            aria-label={tDelete("triggerAriaLabel", { outcome: goal.outcome })}
          >
            <Trash2Icon data-icon="inline-start" aria-hidden="true" />
            <span>{tDelete("triggerButton")}</span>
          </Button>
        }
      />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{tDelete("title")}</AlertDialogTitle>
          <AlertDialogDescription className="break-words">
            {tDelete("description", { outcome: goal.outcome })}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <GoalServerErrorAlert error={serverError} />

        <AlertDialogFooter>
          <AlertDialogCancel
            autoFocus
            disabled={isDeleting}
            className="min-h-11"
          >
            {tDelete("cancelButton")}
          </AlertDialogCancel>
          <AlertDialogAction
            type="button"
            variant="destructive"
            disabled={isDeleting}
            onClick={handleConfirmDelete}
            className="min-h-11"
          >
            {isDeleting ? <Spinner data-icon="inline-start" /> : null}
            <span>
              {isDeleting
                ? tDelete("deletingButton")
                : tDelete("confirmButton")}
            </span>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
