"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { usePromo } from "@/context/PromoContext";
import { campaignStats, offersHref } from "@/lib/promo-types";
import { pad2, useCountdown } from "@/lib/useCountdown";

/** Home page hero for the Countdown to 2027 campaign. Renders nothing when no bundle is live. */
export default function CountdownHero() {
  const { live, bundles, endsAt } = usePromo();
  const { parts } = useCountdown(endsAt);
  const { t, pick, lang } = useLanguage();
  if (!live) return null;

  const stats = campaignStats(bundles);
  const href = offersHref("hero");
  const ar = lang === "ar";
  const tiles = [
    { value: parts?.days, label: t("promo.days") },
    { value: parts?.hours, label: t("promo.hours") },
    { value: parts?.minutes, label: t("promo.minutes") },
    { value: parts?.seconds, label: t("promo.seconds") },
  ];

  return (
    <section aria-labelledby="countdown-hero-title" className="relative overflow-hidden bg-[#1B4D2E] text-[#D7E6DC] font-plex">
      {/* Decorative year — bottom corner on the reading-end side */}
      <span
        aria-hidden="true"
        dir="ltr"
        className="pointer-events-none select-none absolute -bottom-[0.2em] -end-[0.04em] font-grotesk font-bold leading-none text-[rgba(58,225,139,0.10)] text-[160px] sm:text-[260px] lg:text-[440px]"
      >
        2027
      </span>

      <div className="relative mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-6 md:py-10 md:min-h-[560px] flex flex-col">
        {/* Logo + campaign pill */}
        <div className="flex items-center justify-between gap-3">
          <Image src="/brand/md-logo-white.svg" alt="Mass Distribution" width={150} height={55} unoptimized className="h-9 md:h-11 w-auto" />
          <span className="rounded-full border border-[#3AE18B] px-3 py-1 text-[11px] sm:text-xs md:text-sm font-semibold text-[#3AE18B] text-center">
            {t("promo.pill")}
          </span>
        </div>

        <div className="flex-1 grid gap-7 md:gap-10 lg:grid-cols-[1.2fr_1fr] items-center pt-7 md:pt-10">
          {/* Copy + buttons */}
          <div>
            <p className="text-sm md:text-base font-semibold text-[#3AE18B]">{t("promo.eyebrow")}</p>
            <h2
              id="countdown-hero-title"
              className={`mt-3 font-bold text-white text-[32px] ${
                ar ? "font-plex leading-[1.3] md:text-[56px]" : "font-grotesk leading-[1.05] md:text-[58px]"
              }`}
            >
              {t("promo.h1")}
            </h2>
            <p className="mt-4 text-base md:text-xl leading-relaxed text-[#D7E6DC] max-w-xl">{t("promo.sub", { n: stats.total })}</p>
            <div className="mt-7 flex flex-col sm:flex-row gap-3">
              <Link
                href={href}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3AE18B] px-6 min-h-12 text-base font-bold text-[#111111] hover:bg-[#5BE8A0] transition-colors w-full sm:w-auto"
              >
                {t("promo.ctaShop")}
                <ArrowRight size={18} className="rtl:rotate-180" aria-hidden="true" />
              </Link>
              <Link
                href={href}
                className="hidden md:inline-flex items-center justify-center rounded-xl border border-[#3AE18B] px-6 min-h-12 text-base font-semibold text-[#3AE18B] hover:bg-[#3AE18B]/10 transition-colors"
              >
                {t("promo.ctaAll", { n: stats.total })}
              </Link>
            </div>
          </div>

          {/* Countdown card */}
          <div className="rounded-[20px] bg-[#111111] p-5 md:p-7 shadow-xl">
            <p className="text-sm md:text-base font-semibold text-[#A9C4B2]" id="countdown-hero-label">
              {t("promo.endsIn")}
            </p>
            <div role="timer" aria-live="off" aria-labelledby="countdown-hero-label" className="mt-3 grid grid-cols-4 gap-2 md:gap-3">
              {tiles.map(({ value, label }) => (
                <div key={label} className="rounded-xl bg-[#1B4D2E] py-3 md:py-4 text-center">
                  <p className="font-grotesk font-bold tabular-nums leading-none text-white text-[28px] md:text-[42px]" dir="ltr">
                    {value == null ? "--" : pad2(value)}
                  </p>
                  <p className="mt-1.5 text-[11px] md:text-xs text-[#A9C4B2]">{label}</p>
                </div>
              ))}
            </div>

            <div className="hidden md:block">
              <div className="my-6 border-t border-white/10" />
              <ul className="flex flex-wrap items-baseline gap-x-5 gap-y-2 text-sm text-[#D7E6DC]">
                <li>
                  <span className="font-grotesk font-bold text-[26px] text-[#3AE18B] me-1.5">{stats.total}</span>
                  {t("promo.statBundles")}
                </li>
                {stats.withFree > 0 && (
                  <li>
                    <span className="font-grotesk font-bold text-[26px] text-[#3AE18B] me-1.5">{stats.withFree}</span>
                    {t("promo.statFree")}
                  </li>
                )}
                {stats.withDiscount > 0 && (
                  <li>
                    <span className="font-grotesk font-bold text-[26px] text-[#3AE18B] me-1.5">{stats.withDiscount}</span>
                    {t("promo.statDiscount", { pct: stats.discountPct })}
                  </li>
                )}
              </ul>
            </div>
          </div>

          {/* Mobile: first two offers */}
          <div className="md:hidden">
            <h2 className="text-base font-bold text-white">{t("promo.topOffers")}</h2>
            <ul className="mt-3 space-y-2">
              {bundles.slice(0, 2).map((b) => (
                <li key={b.id}>
                  <Link
                    href={href}
                    className="flex items-center justify-between gap-3 rounded-xl bg-black/25 px-4 py-3 text-sm text-white hover:bg-black/35 transition-colors"
                  >
                    <span className="min-w-0 leading-snug">{pick(b.name_en, b.name_ar)}</span>
                    {(b.badge_en || b.badge_ar) && (
                      <span className="shrink-0 rounded-full bg-[#3AE18B] px-2.5 py-0.5 text-xs font-bold text-[#111111]">
                        {pick(b.badge_en ?? "", b.badge_ar)}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
