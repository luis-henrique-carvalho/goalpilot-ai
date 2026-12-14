"use client";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
type View = "map" | "list";

export function RoadmapControls({
  active,
  disabled,
  drafts,
  selected,
  showActive,
  view,
  onView,
  onActive,
  onDraft,
}: {
  active: RoadmapProposalDTO | null;
  disabled: boolean;
  drafts: RoadmapProposalDTO[];
  selected: RoadmapProposalDTO | null;
  showActive: boolean;
  view: View;
  onView: (v: View) => void;
  onActive: () => void;
  onDraft: (id: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  return (
    <div className="space-y-3">
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label={t("viewVersion")}
      >
        {active && (
          <Button
            variant={showActive ? "default" : "outline"}
            aria-pressed={showActive}
            disabled={disabled}
            onClick={onActive}
          >
            {t("viewActive")}
          </Button>
        )}
        {drafts.map((draft, index) => (
          <Button
            key={draft.id}
            disabled={disabled}
            variant={
              (!active || !showActive) && draft.id === selected?.id
                ? "default"
                : "outline"
            }
            aria-pressed={(!active || !showActive) && draft.id === selected?.id}
            onClick={() => onDraft(draft.id)}
          >
            {t("proposalOption", { number: index + 1 })}
          </Button>
        ))}
      </div>
      <div className="flex gap-2" role="group" aria-label={t("mapRegion")}>
        <Button
          variant={view === "map" ? "default" : "outline"}
          aria-pressed={view === "map"}
          disabled={disabled}
          onClick={() => onView("map")}
        >
          {t("mapView")}
        </Button>
        <Button
          variant={view === "list" ? "default" : "outline"}
          aria-pressed={view === "list"}
          disabled={disabled}
          onClick={() => onView("list")}
        >
          {t("listView")}
        </Button>
      </div>
    </div>
  );
}
