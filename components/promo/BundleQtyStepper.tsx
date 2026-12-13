"use client";

import { Minus, Plus } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { BUNDLE_QTY_MAX, BUNDLE_QTY_MIN } from "@/lib/promo-types";

/** − n + stepper for how many times a bundle is taken (1–20). */
export default function BundleQtyStepper({
  value,
  onChange,
  label,
  size = "md",
}: {
  value: number;
  onChange: (n: number) => void;
  /** Accessible name of the group, e.g. the bundle name */
  label: string;
  size?: "sm" | "md";
}) {
  const { t } = useLanguage();
  const btn = size === "sm" ? "w-8 h-8" : "w-10 h-10";
  return (
    <div role="group" aria-label={label} className="inline-flex items-center rounded-lg border border-[#DCE5DF] bg-white" dir="ltr">
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={value <= BUNDLE_QTY_MIN}
        aria-label={t("promo.decrease")}
        className={`${btn} flex items-center justify-center text-[#1B4D2E] hover:bg-[#F3F6F4] disabled:opacity-40 disabled:cursor-not-allowed rounded-s-lg`}
      >
        <Minus size={15} />
      </button>
      <span className="min-w-9 text-center font-grotesk font-bold tabular-nums text-[#111111]" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={value >= BUNDLE_QTY_MAX}
        aria-label={t("promo.increase")}
        className={`${btn} flex items-center justify-center text-[#1B4D2E] hover:bg-[#F3F6F4] disabled:opacity-40 disabled:cursor-not-allowed rounded-e-lg`}
      >
        <Plus size={15} />
      </button>
    </div>
  );
}
