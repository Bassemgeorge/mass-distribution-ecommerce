"use client";

import { useLanguage } from "@/context/LanguageContext";
import { usePromo } from "@/context/PromoContext";
import BundleCard from "./BundleCard";
import CountdownClock from "./CountdownClock";

export default function OffersClient() {
  const { live, bundles } = usePromo();
  const { t } = useLanguage();
  if (!live) return null;

  return (
    <div className="font-plex bg-[#F3F6F4]">
      <section className="bg-[#1B4D2E] text-[#D7E6DC]" aria-labelledby="offers-title">
        <div className="mx-auto max-w-[1312px] px-4 sm:px-6 lg:px-8 py-10 md:py-14">
          <p className="text-sm md:text-base font-semibold text-[#3AE18B]">{t("promo.eyebrow")}</p>
          <h1 id="offers-title" className="mt-3 max-w-3xl text-[28px] md:text-[44px] font-bold leading-tight text-white">
            {t("promo.pageTitle")}
          </h1>
          <p className="mt-3 max-w-2xl text-base md:text-lg leading-relaxed">{t("promo.pageSub", { n: bundles.length })}</p>
          <p className="mt-6 inline-flex flex-wrap items-center gap-2 rounded-full bg-[#111111] px-4 py-2 text-sm">
            <span className="text-[#A9C4B2]">{t("promo.endsIn")}</span>
            <CountdownClock className="font-bold text-white" />
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1312px] px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        <div className="grid gap-6 [grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr))]">
          {bundles.map((b) => (
            <BundleCard key={b.id} bundle={b} />
          ))}
        </div>
        <p className="mt-8 text-sm leading-relaxed text-gray-600">{t("promo.terms")}</p>
      </section>
    </div>
  );
}
