import { getTranslations } from "next-intl/server";

const FRIEZE_KEYS = ["week", "axes", "backlog"] as const;

/**
 * Full-bleed torn-paper frieze overlapping the hero bottom edge as a physical seam.
 */
export async function LandingFrieze() {
  const tLanding = await getTranslations("Landing");

  return (
    <section
      aria-label={tLanding("frieze.ariaLabel")}
      className="papel-rasgado-moldura relative z-20 -mt-10"
    >
      <div className="papel-rasgado border-b border-linha-forte bg-superficie pt-4">
        <div className="mx-auto grid w-full max-w-[72rem] grid-cols-1 divide-y divide-linha px-4 sm:px-6 md:grid-cols-3 md:divide-x md:divide-y-0 lg:px-8">
          {FRIEZE_KEYS.map((key) => (
            <div
              key={key}
              className="flex items-baseline gap-4 py-6 md:px-6 md:first:pl-0 md:last:pr-0"
            >
              <span className="shrink-0 font-mono text-[39px] leading-none font-bold text-acao num">
                {tLanding(`frieze.items.${key}.number`)}
              </span>
              <div className="min-w-0">
                <p className="rotulo text-tinta">
                  {tLanding(`frieze.items.${key}.label`)}
                </p>
                <p className="mt-1 text-base text-tinta-2">
                  {tLanding(`frieze.items.${key}.detail`)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
