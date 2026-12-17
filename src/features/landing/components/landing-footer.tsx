import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getAppConfig } from "@/lib/shared/app-config";

/**
 * Localized footer shared on the landing page with legal links.
 */
export async function LandingFooter() {
  const [tCommon, tLanding] = await Promise.all([
    getTranslations("Common"),
    getTranslations("Landing"),
  ]);

  const appName = getAppConfig().name;
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-linha bg-fundo">
      <div className="mx-auto flex w-full max-w-[72rem] flex-col items-start justify-between gap-4 px-4 py-8 text-base text-tinta-2 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-2">
          <svg
            width="16"
            height="16"
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="1.5"
              y="1.5"
              width="17"
              height="17"
              rx="3"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M4.5 14C7.5 13.5 8 8.5 11.5 8C13.5 7.7 14.8 6.2 15.5 4.8"
              stroke="var(--acao)"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
            <circle cx="11.5" cy="8" r="2" fill="var(--fita)" />
          </svg>
          <span className="font-display font-semibold text-tinta">
            {tCommon("brandName", { appName })}
          </span>
          <span className="text-tinta-2">{tLanding("footer.tagline")}</span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <nav
            aria-label={tCommon("legal.navLabel")}
            className="flex flex-wrap items-center gap-2 text-base text-tinta-2"
          >
            <Link
              href="/terms"
              className="inline-flex min-h-11 items-center px-2 underline-offset-4 transition-colors duration-150 hover:text-tinta hover:underline"
            >
              {tCommon("legal.terms")}
            </Link>
            <Link
              href="/privacy"
              className="inline-flex min-h-11 items-center px-2 underline-offset-4 transition-colors duration-150 hover:text-tinta hover:underline"
            >
              {tCommon("legal.privacy")}
            </Link>
          </nav>
          <p className="text-base text-tinta-3">
            {tLanding("footer.copyright", { year: currentYear, appName })}
          </p>
        </div>
      </div>
    </footer>
  );
}
