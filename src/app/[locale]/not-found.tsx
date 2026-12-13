import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Link } from "@/i18n/navigation";

/**
 * Localized not-found fallback rendered inside the [locale] layout.
 */
export default async function LocaleNotFoundPage() {
  const t = await getTranslations("Common.notFound");

  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/30 px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <Badge variant="outline">{t("code")}</Badge>
          <CardTitle className="pt-2 text-xl">{t("title")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardFooter>
          <Button render={<Link href="/" />} nativeButton={false}>
            {t("cta")}
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
