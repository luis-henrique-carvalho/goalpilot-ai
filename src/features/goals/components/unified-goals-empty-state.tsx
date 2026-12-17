"use client";

import { ArrowRightIcon, PlusIcon, TargetIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Link } from "@/i18n/navigation";

interface UnifiedGoalsEmptyStateProps {
  isPro: boolean;
  onOpenWizard: () => void;
}

/**
 * Empty state displayed on `/goals` when the User has no saved Learning Goals yet.
 */
export function UnifiedGoalsEmptyState({
  isPro,
  onOpenWizard,
}: UnifiedGoalsEmptyStateProps) {
  const tDash = useTranslations("Goals.dashboard");

  return (
    <Empty className="border bg-card">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <TargetIcon aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>{tDash("emptyTitle")}</EmptyTitle>
        <EmptyDescription>{tDash("emptyDescription")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        {isPro ? (
          <Button
            type="button"
            onClick={onOpenWizard}
            className="min-h-12 px-6 text-[15px] font-semibold"
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            <span>{tDash("emptyProCta")}</span>
          </Button>
        ) : (
          <Button
            render={<Link href="/billing" />}
            nativeButton={false}
            className="min-h-12 px-6 text-[15px] font-semibold"
          >
            <span>{tDash("emptyFreeCta")}</span>
            <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
          </Button>
        )}
      </EmptyContent>
    </Empty>
  );
}
