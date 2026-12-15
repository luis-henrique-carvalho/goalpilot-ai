"use client";

import {
  ChevronDown,
  Clock,
  Copy,
  List,
  Network,
  Sparkles,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import type { WeeklyBudgetSummary } from "./roadmap-budget";

type View = "map" | "list";

export function RoadmapControls({
  active,
  disabled,
  editing,
  isPro,
  isSubmitting,
  drafts,
  selected,
  showActive,
  view,
  budget,
  onView,
  onActive,
  onDraft,
  onOpenMobileBudget,
  onCopyActive,
  onApprove,
  trailingSlot,
}: {
  active: RoadmapProposalDTO | null;
  disabled: boolean;
  editing: boolean;
  isPro: boolean;
  isSubmitting: boolean;
  drafts: RoadmapProposalDTO[];
  selected: RoadmapProposalDTO | null;
  showActive: boolean;
  view: View;
  budget: WeeklyBudgetSummary;
  onView: (v: View) => void;
  onActive: () => void;
  onDraft: (id: string) => void;
  onOpenMobileBudget: () => void;
  onCopyActive: () => void;
  onApprove: () => void;
  trailingSlot?: ReactNode;
}) {
  const t = useTranslations("Goals.roadmap");
  const isViewingActive = Boolean(active && showActive);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label={t("viewVersion")}
      >
        {active ? (
          <Button
            type="button"
            size="sm"
            variant={showActive ? "default" : "secondary"}
            aria-pressed={showActive}
            disabled={disabled}
            onClick={onActive}
            className="h-8 px-3 text-xs font-medium"
          >
            {t("viewActive")}
          </Button>
        ) : null}
        {drafts.map((draft, index) => {
          const pressed = (!active || !showActive) && draft.id === selected?.id;
          return (
            <Button
              key={draft.id}
              type="button"
              size="sm"
              disabled={disabled}
              variant={pressed ? "default" : "secondary"}
              aria-pressed={pressed}
              onClick={() => onDraft(draft.id)}
              className="h-8 px-3 text-xs font-medium"
            >
              {t("proposalOption", { number: index + 1 })}
            </Button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {trailingSlot}
        <div
          className="inline-flex rounded-lg border border-border bg-card p-0.5"
          role="group"
          aria-label={t("viewMode")}
        >
          <Button
            type="button"
            size="sm"
            variant={view === "map" ? "secondary" : "ghost"}
            aria-pressed={view === "map"}
            disabled={disabled}
            onClick={() => onView("map")}
            className="h-7 gap-1.5 px-2.5 text-xs"
          >
            <Network data-icon="inline-start" />
            {t("mapView")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={view === "list" ? "secondary" : "ghost"}
            aria-pressed={view === "list"}
            disabled={disabled}
            onClick={() => onView("list")}
            className="h-7 gap-1.5 px-2.5 text-xs"
          >
            <List data-icon="inline-start" />
            {t("listView")}
          </Button>
        </div>

        <Button
          type="button"
          size="sm"
          variant={budget.hasConflict ? "destructive" : "outline"}
          onClick={onOpenMobileBudget}
          className="h-8 gap-1.5 text-xs tabular-nums lg:hidden"
        >
          <Clock data-icon="inline-start" />
          <span>
            {t("budgetButtonLabel", {
              used: budget.proposalTotal,
              available: budget.freeBeforeProposal,
            })}
          </span>
          <ChevronDown data-icon="inline-end" className="opacity-70" />
        </Button>

        {isPro && !editing && Boolean(isViewingActive ? active : selected) ? (
          isViewingActive ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={disabled}
              onClick={onCopyActive}
              className="h-8 gap-1.5 text-xs lg:hidden"
            >
              <Copy data-icon="inline-start" />
              {t("copyActive")}
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={disabled}
              onClick={onApprove}
              className="h-8 gap-1.5 text-xs lg:hidden"
            >
              <Sparkles data-icon="inline-start" />
              {isSubmitting ? t("approving") : t("approve")}
            </Button>
          )
        ) : null}
      </div>
    </div>
  );
}
