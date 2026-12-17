import { getTranslations } from "next-intl/server";
import { LocaleSwitcher } from "@/components/shared/locale-switcher";
import { ModeToggle } from "@/components/shared/mode-toggle";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getAppConfig } from "@/lib/shared/app-config";

/**
 * Sticky editorial navigation bar matching the nautical logbook world.
 */
export async function LandingHeader() {
  const [tCommon, tLanding] = await Promise.all([
    getTranslations("Common"),
    getTranslations("Landing"),
  ]);
  const appName = getAppConfig().name;

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-linha bg-fundo">
      <div className="mx-auto flex h-full w-full max-w-[72rem] items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex min-h-11 shrink-0 items-center gap-2.5 font-display text-lg font-bold tracking-tight text-tinta"
        >
          <svg
            width="20"
            height="20"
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
          <span>{tCommon("brandName", { appName })}</span>
        </Link>

        <nav
          aria-label={tCommon("brandName", { appName })}
          className="hidden items-center gap-1 font-mono text-[13px] font-medium text-tinta-2 md:flex"
        >
          <a
            href="#vitrine"
            className="inline-flex min-h-11 items-center px-3 transition-colors duration-150 hover:text-tinta"
          >
            {tLanding("nav.showcase")}
          </a>
          <a
            href="#workflow"
            className="inline-flex min-h-11 items-center px-3 transition-colors duration-150 hover:text-tinta"
          >
            {tLanding("nav.workflow")}
          </a>
          <a
            href="#pricing"
            className="inline-flex min-h-11 items-center px-3 transition-colors duration-150 hover:text-tinta"
          >
            {tLanding("nav.pricing")}
          </a>
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <LocaleSwitcher />
          <ModeToggle />
          <Button
            variant="ghost"
            className="hidden min-h-11 px-4 text-tinta-2 hover:text-tinta sm:inline-flex"
            render={<Link href="/sign-in" />}
            nativeButton={false}
          >
            {tCommon("nav.signIn")}
          </Button>
          <Button
            className="min-h-11 rounded-[var(--r-controle)] bg-acao px-3 text-sm font-semibold text-acao-texto hover:bg-acao-forte sm:px-4 sm:text-base"
            render={<Link href="/sign-up" />}
            nativeButton={false}
          >
            {tCommon("nav.signUp")}
          </Button>
        </div>
      </div>
    </header>
  );
}
