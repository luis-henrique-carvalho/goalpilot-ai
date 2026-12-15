"use client";

import { useState } from "react";
import { Lightbulb } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function ChallengeHintBlock({ hint }: { hint: string }) {
  const t = useTranslations("Goals.roadmap");
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => setOpen((v) => !v)}
      >
        <Lightbulb data-icon="inline-start" />
        {open ? t("hideHint") : t("showHint")}
      </Button>
      {open ? (
        <Alert>
          <Lightbulb />
          <AlertDescription className="text-xs leading-relaxed text-foreground break-words">
            {hint}
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
