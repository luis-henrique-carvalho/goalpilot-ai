import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Typography } from "@/components/ui/typography";
import { RoadmapDisplay } from "@/features/roadmap/components/roadmap-display";

type DisplayProps = React.ComponentProps<typeof RoadmapDisplay>;

export function RoadmapActiveDisplay({
  isPro,
  isSubmitting,
  onCopy,
  ...displayProps
}: DisplayProps & {
  isPro: boolean;
  isSubmitting: boolean;
  onCopy: () => void;
}) {
  const t = useTranslations("Goals.roadmap");
  return (
    <div className="space-y-4">
      <Typography variant="unstyled" as="h2" className="text-lg font-semibold">
        {t("activeRoadmap")}
      </Typography>
      {isPro ? (
        <Button variant="outline" onClick={onCopy} disabled={isSubmitting}>
          {t("copyActive")}
        </Button>
      ) : null}
      <RoadmapDisplay {...displayProps} />
    </div>
  );
}
