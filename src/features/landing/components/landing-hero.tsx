import Image from "next/image";
import { ArrowDownIcon, ArrowRightIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { HeroScrollLayer } from "./hero-scroll-layer";

/**
 * Full-bleed illustrated editorial hero with calm paper zone on the left for typography and CTAs.
 */
export async function LandingHero() {
  const tLanding = await getTranslations("Landing");

  return (
    <section className="papel-grao relative overflow-hidden border-b border-linha-forte bg-fundo">
      <HeroScrollLayer>
        <Image
          src="/images/hero-logbook.jpg"
          alt={tLanding("hero.imageAlt")}
          width={1344}
          height={756}
          priority
          className="hero-cena-img h-full w-full object-cover object-right-bottom lg:object-right"
        />
        <div className="hero-cena-veu absolute inset-0" />
      </HeroScrollLayer>

      <div className="relative z-10 mx-auto w-full max-w-[72rem] px-4 pt-12 pb-20 sm:px-6 md:pt-20 md:pb-32 lg:px-8">
        <div className="flex max-w-[38rem] flex-col items-start gap-6">
          <p className="font-mono text-[13px] font-semibold tracking-[0.06em] text-acao uppercase">
            {tLanding("hero.eyebrow")}
          </p>

          <h1 className="font-display text-[33px] leading-[1.04] font-bold tracking-[-0.032em] text-tinta sm:text-[52px] lg:text-[65px]">
            <span className="block">{tLanding("hero.titlePrefix")} </span>
            <span className="rasura-fita my-1">
              {tLanding("hero.titleStruck")}
            </span>{" "}
            <span className="block">
              {tLanding("hero.titleMain")}
              <span className="text-acao">.</span>
            </span>
          </h1>

          <p className="max-w-[40ch] text-base leading-[1.5] text-tinta-2 sm:text-[20px] sm:leading-[1.45]">
            {tLanding("hero.subtitle")}
          </p>

          <div className="flex w-full flex-col gap-3 pt-2 sm:w-auto sm:flex-row sm:items-center">
            <Button
              className="min-h-12 rounded-[var(--r-controle)] bg-acao px-6 text-base font-semibold text-acao-texto hover:bg-acao-forte"
              render={<Link href="/sign-up" />}
              nativeButton={false}
            >
              <span>{tLanding("hero.primaryCta")}</span>
              <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              className="min-h-12 rounded-[var(--r-controle)] border-linha-forte bg-superficie px-6 text-base font-medium text-tinta hover:bg-rebaixo"
              render={<a href="#vitrine" />}
              nativeButton={false}
            >
              <span>{tLanding("hero.secondaryCta")}</span>
              <ArrowDownIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
