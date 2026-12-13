"use client";

import { useLanguage } from "@/context/LanguageContext";
import { usePromo } from "@/context/PromoContext";
import { clockTime, useCountdown } from "@/lib/useCountdown";

/**
 * Compact live clock, e.g. "18d 05:12:44" (EN) / "18 يوم 05:12:44" (AR).
 * The digits are kept left-to-right inside Arabic text. Not announced by screen readers on every tick.
 */
export default function CountdownClock({ className = "" }: { className?: string }) {
  const { endsAt } = usePromo();
  const { parts } = useCountdown(endsAt);
  const { t } = useLanguage();
  return (
    <span className={`font-grotesk tabular-nums whitespace-nowrap ${className}`} aria-live="off">
      {t("promo.clockDays", { d: parts ? parts.days : "--" })}{" "}
      <span dir="ltr">{clockTime(parts)}</span>
    </span>
  );
}
