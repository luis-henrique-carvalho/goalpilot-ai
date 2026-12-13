"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Typography } from "@/components/ui/typography";
import type { RoadmapContent } from "@/features/roadmap/roadmap.schemas";

type Challenge = RoadmapContent["challenges"][number];

export function ChallengeEditor({
  challenges,
  milestones,
  onChange,
  onRemove,
}: {
  challenges: Challenge[];
  milestones: RoadmapContent["milestones"];
  onChange: (index: number, values: Partial<Challenge>) => void;
  onRemove: (index: number) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  if (!challenges.length)
    return (
      <Typography variant="unstyled" className="text-sm text-muted-foreground">
        {t("noChallenges")}
      </Typography>
    );
  return challenges.map((item, index) => (
    <fieldset key={item.id} className="space-y-3 rounded-lg border p-4">
      <legend className="px-1 font-medium">
        {t("challengeNumber", { number: index + 1 })}
      </legend>
      <div className="space-y-2">
        <Label htmlFor={`challenge-title-${item.id}`}>{t("fieldTitle")}</Label>
        <Input
          id={`challenge-title-${item.id}`}
          required
          maxLength={2000}
          value={item.title}
          onChange={(event) => onChange(index, { title: event.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`challenge-milestone-${item.id}`}>
          {t("fieldMilestone")}
        </Label>
        <Select
          value={item.milestoneId}
          onValueChange={(value) => {
            if (value) onChange(index, { milestoneId: value });
          }}
        >
          <SelectTrigger
            id={`challenge-milestone-${item.id}`}
            className="w-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {milestones.map((milestone) => (
              <SelectItem key={milestone.id} value={milestone.id}>
                {milestone.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`challenge-date-${item.id}`}>{t("fieldDate")}</Label>
        <Input
          id={`challenge-date-${item.id}`}
          type="date"
          required
          value={item.date}
          onChange={(event) => onChange(index, { date: event.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`challenge-duration-${item.id}`}>
          {t("fieldDuration")}
        </Label>
        <Input
          id={`challenge-duration-${item.id}`}
          type="number"
          min={1}
          max={720}
          step={1}
          required
          value={item.durationMinutes}
          onChange={(event) =>
            onChange(index, { durationMinutes: Number(event.target.value) })
          }
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`challenge-instructions-${item.id}`}>
          {t("fieldInstructions")}
        </Label>
        <Textarea
          id={`challenge-instructions-${item.id}`}
          required
          maxLength={2000}
          value={item.instructions}
          onChange={(event) =>
            onChange(index, { instructions: event.target.value })
          }
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`challenge-criterion-${item.id}`}>
          {t("fieldCriterion")}
        </Label>
        <Textarea
          id={`challenge-criterion-${item.id}`}
          required
          maxLength={2000}
          value={item.completionCriterion}
          onChange={(event) =>
            onChange(index, { completionCriterion: event.target.value })
          }
        />
      </div>
      <Button type="button" variant="outline" onClick={() => onRemove(index)}>
        {t("removeChallenge", { number: index + 1 })}
      </Button>
    </fieldset>
  ));
}
