"use client";
import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";
import {
  getLocalIsoDate,
  type StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
export function useRoadmapRefresh(
  isPending: boolean,
  schedule: StudyScheduleDTO | null,
  localToday: string | null,
) {
  const router = useRouter();
  useEffect(() => {
    const refreshIfNeeded = () => {
      if (document.visibilityState !== "visible") return;
      if (
        isPending ||
        (schedule && getLocalIsoDate(schedule.timezone) !== localToday)
      )
        router.refresh();
    };
    const timer = window.setInterval(refreshIfNeeded, isPending ? 3000 : 60000);
    document.addEventListener("visibilitychange", refreshIfNeeded);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfNeeded);
    };
  }, [isPending, localToday, router, schedule]);
}
