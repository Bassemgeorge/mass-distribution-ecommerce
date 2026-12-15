"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { usePromo } from "@/context/PromoContext";
import { isSourcingStaffPath } from "@/lib/sourcing";
import { offersHref, PROMO_BAR_COOKIE } from "@/lib/promo-types";
import CountdownClock from "./CountdownClock";

/**
 * Offer bar above the header on every page except the home page (the hero bundle panel carries the offer there).
 * Closing it hides it for the rest of the browser session.
 */
export default function AnnouncementBar() {
  const { live, bundles } = usePromo();
  const { t } = useLanguage();
  const pathname = usePathname();
  const [closed, setClosed] = useState(false);

  if (!live || closed || pathname === "/" || pathname.startsWith("/admin") || isSourcingStaffPath(pathname)) return null;

  function close() {
    // Session cookie (no expiry): the server skips the bar on the next page load, so it never flashes
    document.cookie = `${PROMO_BAR_COOKIE}=0; path=/; SameSite=Lax`;
    setClosed(true);
  }

  return (
    <div className="bg-[#111111] text-[#D7E6DC] font-plex border-b border-white/10">
      <div className="max-w-7xl mx-auto ps-4 pe-1 sm:px-6 lg:px-8 flex items-center gap-2 min-h-10">
        <Link
          href={offersHref("bar")}
          className="flex-1 min-w-0 py-2 text-xs sm:text-sm leading-snug text-center hover:text-white transition-colors"
        >
          <span className="font-semibold text-[#3AE18B]">{t("promo.barLead")}</span>
          <span className="hidden sm:inline"> — {t("promo.barRest", { n: bundles.length })}</span>
          <span aria-hidden="true"> · </span>
          <span>{t("promo.barEnds")} </span>
          <CountdownClock className="text-white" />
          <span className="ms-2 inline-flex items-center gap-1 font-semibold text-[#3AE18B] underline-offset-2 hover:underline">
            <ArrowRight size={14} className="rtl:rotate-180" aria-hidden="true" />
            {t("promo.shopNow")}
          </span>
        </Link>
        <button
          type="button"
          onClick={close}
          aria-label={t("promo.dismiss")}
          className="shrink-0 p-2 text-white/60 hover:text-white transition-colors"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
