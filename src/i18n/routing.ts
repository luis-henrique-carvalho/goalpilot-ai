import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "pt-BR"],
  defaultLocale: "en",
  localePrefix: "always",
});

export type AppLocale = (typeof routing.locales)[number];

/**
 * Type guard that checks whether an incoming locale string is supported.
 */
export function isAppLocale(value: string): value is AppLocale {
  return (routing.locales as readonly string[]).includes(value);
}

/**
 * Resolves an incoming locale string to a supported `AppLocale`, falling back to `routing.defaultLocale`.
 */
export function resolveAppLocale(locale: string): AppLocale {
  return isAppLocale(locale) ? locale : routing.defaultLocale;
}
