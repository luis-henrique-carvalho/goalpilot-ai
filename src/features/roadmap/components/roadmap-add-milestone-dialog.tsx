"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type {
  RoadmapContent,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import { cloneRoadmapContent } from "./roadmap-draft-helpers";

const NO_PREREQ_VALUE = "__none__";

type FormFields = {
  title: string;
  description: string;
  targetDate: string;
  estimatedHours: string;
  competencyGoal: string;
  exitProof: string;
  prereqId: string;
};

function createInitialFields(
  proposal: RoadmapProposalDTO,
  goalTargetDate: string,
): FormFields {
  const last = proposal.milestones[proposal.milestones.length - 1];
  return {
    title: "",
    description: "",
    targetDate: last?.targetDate ?? goalTargetDate,
    estimatedHours: "8",
    competencyGoal: "",
    exitProof: "",
    prereqId: last?.id ?? NO_PREREQ_VALUE,
  };
}

function buildNewMilestone(
  fields: FormFields,
): RoadmapContent["milestones"][number] {
  const parsedHours = Number(fields.estimatedHours);
  const trimmedGoal = fields.competencyGoal.trim();
  const trimmedProof = fields.exitProof.trim();
  return {
    id: crypto.randomUUID(),
    title: fields.title.trim(),
    description: fields.description.trim(),
    targetDate: fields.targetDate,
    topics: [],
    ...(Number.isFinite(parsedHours) && parsedHours > 0
      ? { estimatedHours: Math.round(parsedHours) }
      : {}),
    ...(trimmedGoal ? { competencyGoal: trimmedGoal } : {}),
    ...(trimmedProof ? { exitProof: trimmedProof } : {}),
    ...(fields.prereqId && fields.prereqId !== NO_PREREQ_VALUE
      ? { prerequisiteMilestoneIds: [fields.prereqId] }
      : {}),
  };
}

export function AddMilestoneDialogButton({
  proposal,
  goalTargetDate,
  disabled = false,
  onSaveContent,
}: {
  proposal: RoadmapProposalDTO;
  goalTargetDate: string;
  disabled?: boolean;
  onSaveContent: (next: RoadmapContent) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const [open, setOpen] = useState(false);
  const [fields, setFields] = useState<FormFields>(() =>
    createInitialFields(proposal, goalTargetDate),
  );
  const patch = (next: Partial<FormFields>) =>
    setFields((prev) => ({ ...prev, ...next }));

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={disabled || proposal.milestones.length >= 40}
        onClick={() => {
          setFields(createInitialFields(proposal, goalTargetDate));
          setOpen(true);
        }}
        className="h-8 gap-1.5 text-xs"
      >
        <Plus data-icon="inline-start" />
        {t("addMilestone")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("newMilestoneDialogTitle")}</DialogTitle>
            <DialogDescription>
              {t("newMilestoneDialogDescription")}
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              const cloned = cloneRoadmapContent(proposal);
              onSaveContent({
                ...cloned,
                milestones: [...cloned.milestones, buildNewMilestone(fields)],
              });
              setOpen(false);
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="add-milestone-title">{t("fieldTitle")}</Label>
              <Input
                id="add-milestone-title"
                required
                maxLength={2000}
                value={fields.title}
                onChange={(e) => patch({ title: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-milestone-description">
                {t("fieldDescription")}
              </Label>
              <Textarea
                id="add-milestone-description"
                required
                maxLength={2000}
                value={fields.description}
                onChange={(e) => patch({ description: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="add-milestone-date">
                  {t("fieldTargetDate")}
                </Label>
                <Input
                  id="add-milestone-date"
                  type="date"
                  required
                  value={fields.targetDate}
                  onChange={(e) => patch({ targetDate: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="add-milestone-hours">
                  {t("fieldEstimatedHours")}
                </Label>
                <Input
                  id="add-milestone-hours"
                  type="number"
                  min={1}
                  max={5000}
                  value={fields.estimatedHours}
                  onChange={(e) => patch({ estimatedHours: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-milestone-goal">
                {t("fieldCompetencyGoal")}
              </Label>
              <Input
                id="add-milestone-goal"
                maxLength={4000}
                value={fields.competencyGoal}
                onChange={(e) => patch({ competencyGoal: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-milestone-proof">{t("fieldExitProof")}</Label>
              <Input
                id="add-milestone-proof"
                maxLength={4000}
                value={fields.exitProof}
                onChange={(e) => patch({ exitProof: e.target.value })}
              />
            </div>
            {proposal.milestones.length > 0 ? (
              <div className="space-y-1.5">
                <Label htmlFor="add-milestone-prereq">
                  {t("fieldPrerequisites")}
                </Label>
                <Select
                  value={fields.prereqId}
                  onValueChange={(value) => value && patch({ prereqId: value })}
                >
                  <SelectTrigger id="add-milestone-prereq" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value={NO_PREREQ_VALUE}>
                        {t("fieldNoPrerequisite")}
                      </SelectItem>
                      {proposal.milestones.map((m, idx) => (
                        <SelectItem key={m.id} value={m.id}>
                          {t("milestoneNumber", { number: idx + 1 })}: {m.title}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                {t("cancelEditing")}
              </Button>
              <Button type="submit" disabled={disabled}>
                {t("addMilestone")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
