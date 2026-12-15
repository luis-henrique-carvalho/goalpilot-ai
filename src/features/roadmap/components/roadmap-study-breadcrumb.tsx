"use client";

import { useTranslations } from "next-intl";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { RoadmapContent } from "@/features/roadmap/roadmap.schemas";
import type { NodeSelection } from "./roadmap-draft-panel";

export function RoadmapStudyBreadcrumb({
  view,
  selection,
  selectedMilestone,
  milestoneIndex,
  selectedChallenge,
  onClose,
  onSelectMilestone,
}: {
  view: "map" | "list";
  selection: NodeSelection;
  selectedMilestone?: RoadmapContent["milestones"][number];
  milestoneIndex: number;
  selectedChallenge?: RoadmapContent["challenges"][number];
  onClose: () => void;
  onSelectMilestone: (id: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const viewLabel = view === "map" ? t("mapView") : t("listView");
  const milestonePrefix = t("milestoneNumber", {
    number: milestoneIndex >= 0 ? milestoneIndex + 1 : 1,
  });

  return (
    <Card size="sm">
      <CardContent>
        <Breadcrumb aria-label={t("breadcrumbLabel")}>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink
                render={
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={onClose}
                    className="h-auto p-0 text-xs"
                  />
                }
              >
                {t("roadmapOverview", { view: viewLabel })}
              </BreadcrumbLink>
            </BreadcrumbItem>
            {selectedMilestone ? (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  {selection.type === "milestone" ? (
                    <BreadcrumbPage className="text-xs font-semibold">
                      {milestonePrefix}: {selectedMilestone.title}
                    </BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink
                      render={
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          onClick={() =>
                            onSelectMilestone(selectedMilestone.id)
                          }
                          className="h-auto p-0 text-xs text-muted-foreground"
                        />
                      }
                    >
                      {milestonePrefix}: {selectedMilestone.title}
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </>
            ) : null}
            {selectedChallenge ? (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage className="text-xs font-semibold">
                    {selectedChallenge.title}
                  </BreadcrumbPage>
                </BreadcrumbItem>
              </>
            ) : null}
          </BreadcrumbList>
        </Breadcrumb>
      </CardContent>
    </Card>
  );
}
