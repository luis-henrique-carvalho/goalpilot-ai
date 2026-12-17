"use client";

import { useState } from "react";
import { CheckCircle2, GraduationCap, Target } from "lucide-react";
import { useTranslations } from "next-intl";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { ChallengeLearnTabContent } from "./roadmap-challenge-learn-tab";
import { ChallengePracticeTabContent } from "./roadmap-challenge-practice-tab";
import { ChallengeVerifyTabContent } from "./roadmap-challenge-verify-tab";

type Challenge = RoadmapProposalDTO["challenges"][number];
type StudyPhase = "learn" | "practice" | "verify";

export function RoadmapChallengeStudyTabs({
  challenge,
}: {
  challenge: Challenge;
}) {
  const t = useTranslations("Goals.roadmap");
  const [phase, setPhase] = useState<StudyPhase>("learn");
  const stepsCount = challenge.steps?.length ?? 0;

  return (
    <Tabs
      value={phase}
      onValueChange={(value) => setPhase(value as StudyPhase)}
      className="w-full"
    >
      <TabsList className="grid h-auto w-full grid-cols-3">
        <TabsTrigger value="learn" className="py-1.5 text-xs sm:text-sm">
          <GraduationCap className="hidden size-3.5 sm:inline" />
          <span className="truncate">{t("tabLearn")}</span>
        </TabsTrigger>
        <TabsTrigger value="practice" className="py-1.5 text-xs sm:text-sm">
          <Target className="hidden size-3.5 sm:inline" />
          <span className="truncate">
            {stepsCount > 0
              ? t("tabPracticeWithCount", { count: stepsCount })
              : t("tabPractice")}
          </span>
        </TabsTrigger>
        <TabsTrigger value="verify" className="py-1.5 text-xs sm:text-sm">
          <CheckCircle2 className="hidden size-3.5 sm:inline" />
          <span className="truncate">{t("tabVerify")}</span>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="learn" className="mt-4">
        <ChallengeLearnTabContent
          challenge={challenge}
          onGoToPractice={() => setPhase("practice")}
        />
      </TabsContent>

      <TabsContent value="practice" className="mt-4">
        <ChallengePracticeTabContent
          challenge={challenge}
          onGoToVerify={() => setPhase("verify")}
        />
      </TabsContent>

      <TabsContent value="verify" className="mt-4">
        <ChallengeVerifyTabContent challenge={challenge} />
      </TabsContent>
    </Tabs>
  );
}
