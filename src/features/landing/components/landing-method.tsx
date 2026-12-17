import { getTranslations } from "next-intl/server";

const COMPARISON_KEYS = ["i1", "i2", "i3"] as const;

/**
 * Open editorial comparison table contrasting rigid syllabi with the GoalPilot logbook.
 */
export async function LandingComparison() {
  const tLanding = await getTranslations("Landing");

  return (
    <section
      id="features"
      className="border-b border-linha bg-rebaixo py-16 md:py-24"
    >
      <div className="mx-auto flex w-full max-w-[72rem] flex-col gap-10 px-4 sm:px-6 lg:px-8">
        <div className="flex max-w-2xl flex-col gap-3">
          <p className="font-mono text-[13px] font-semibold tracking-[0.06em] text-acao uppercase">
            {tLanding("comparison.eyebrow")}
          </p>
          <h2 className="font-display text-[31px] font-bold tracking-tight text-tinta md:text-[39px]">
            {tLanding("comparison.heading")}
            <span className="text-acao">.</span>
          </h2>
        </div>

        <div className="border-y-2 border-linha-forte">
          <div className="hidden grid-cols-12 gap-6 border-b border-linha-forte py-3 lg:grid">
            <span className="rotulo lg:col-span-3" />
            <span className="rotulo text-fita lg:col-span-4">
              {tLanding("comparison.static.label")}
            </span>
            <span className="rotulo text-acao lg:col-span-5">
              {tLanding("comparison.pilot.label")}
            </span>
          </div>

          <div className="divide-y divide-linha">
            {COMPARISON_KEYS.map((key) => (
              <div
                key={key}
                className="grid grid-cols-1 gap-3 py-6 lg:grid-cols-12 lg:items-baseline lg:gap-6"
              >
                <p className="font-display text-[20px] font-semibold text-tinta lg:col-span-3">
                  {tLanding(`comparison.situations.${key}`)}
                </p>
                <p className="text-base text-tinta-3 line-through decoration-fita/70 lg:col-span-4">
                  {tLanding(`comparison.static.items.${key}`)}
                </p>
                <p className="text-base font-medium text-tinta lg:col-span-5">
                  {tLanding(`comparison.pilot.items.${key}`)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
