"use client";
// shadcn-ignore: view switcher delegating UI to RoadmapMap and CompletedRoadmap

import { useSyncExternalStore } from "react";
import { CompletedRoadmap } from "@/features/roadmap/components/completed-roadmap";
import { RoadmapMap } from "@/features/roadmap/components/roadmap-map";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import type { MapNodeSelection } from "./roadmap-map-graph";

type View = "map" | "list";
const eventName = "goalpilot-roadmap-view";
let memoryView: View = "map";
let writeFailed = false;

function getView(): View {
  if (writeFailed) return memoryView;
  try {
    return localStorage.getItem("goalpilot.roadmap.view") === "list"
      ? "list"
      : "map";
  } catch {
    return memoryView;
  }
}

function subscribe(callback: () => void) {
  window.addEventListener(eventName, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(eventName, callback);
    window.removeEventListener("storage", callback);
  };
}

export function useRoadmapView(): [View, (view: View) => void] {
  const view = useSyncExternalStore(subscribe, getView, () => "map" as View);
  return [
    view,
    (next) => {
      memoryView = next;
      try {
        localStorage.setItem("goalpilot.roadmap.view", next);
        writeFailed = false;
      } catch {
        writeFailed = true;
      }
      window.dispatchEvent(new Event(eventName));
    },
  ];
}

export function RoadmapDisplay({
  view,
  ...props
}: {
  view: View;
  proposal: RoadmapProposalDTO;
  goalTitle: string;
  goalTargetDate?: string;
  locale: string;
  masteredTopics: string[];
  onToggleMastery?: (topic: string, mastered: boolean) => void;
  masteryPending: boolean;
  selectedNode?: MapNodeSelection | null;
  highlightedNodeIds?: readonly string[];
  onSelect: (type: "milestone" | "challenge", id: string) => void;
}) {
  return view === "map" ? (
    <RoadmapMap
      key={props.proposal.id}
      proposal={props.proposal}
      goalTitle={props.goalTitle}
      goalTargetDate={props.goalTargetDate}
      locale={props.locale}
      selectedNode={props.selectedNode}
      highlightedNodeIds={props.highlightedNodeIds}
      onSelect={props.onSelect}
    />
  ) : (
    <CompletedRoadmap key={props.proposal.id} {...props} />
  );
}
