import { useTranslations } from "next-intl";
import { Typography } from "@/components/ui/typography";

export function RoadmapMessages({
  copyWarning,
  error,
}: {
  copyWarning: boolean;
  error: string | null;
}) {
  const t = useTranslations("Goals.roadmap");
  return (
    <>
      {copyWarning ? (
        <Typography
          variant="unstyled"
          role="status"
          className="text-sm text-muted-foreground"
        >
          {t("copyPastWarning")}
        </Typography>
      ) : null}
      {error ? (
        <Typography
          variant="unstyled"
          role="alert"
          className="text-sm text-destructive"
        >
          {t(error)}
        </Typography>
      ) : null}
    </>
  );
}
