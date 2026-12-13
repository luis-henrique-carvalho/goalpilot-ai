"use client";

import { useTransition } from "react";
import { GlobeIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePathname, useRouter } from "@/i18n/navigation";
import { isAppLocale, routing, type AppLocale } from "@/i18n/routing";

/**
 * Shared language selector that switches between supported locales while preserving the current route.
 */
export function LocaleSwitcher() {
  const locale = useLocale();
  const t = useTranslations("Common");
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const localeItems: Array<{ value: AppLocale; label: string }> =
    routing.locales.map((itemLocale) => ({
      value: itemLocale,
      label: t(`locales.${itemLocale}`),
    }));

  function handleLocaleChange(nextValue: string | null) {
    if (!nextValue || nextValue === locale || !isAppLocale(nextValue)) {
      return;
    }

    startTransition(() => {
      router.replace(pathname, { locale: nextValue });
    });
  }

  return (
    <Select
      value={locale}
      items={localeItems}
      onValueChange={handleLocaleChange}
      disabled={isPending}
    >
      <SelectTrigger
        aria-label={t("languageLabel")}
        className="w-[92px] sm:w-44"
      >
        <GlobeIcon aria-hidden="true" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false}>
        <SelectGroup>
          {localeItems.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
