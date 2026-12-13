"use client";

import { AlertCircle, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useCart } from "@/lib/cartStore";

/** "This offer has ended" — shown after ended bundles were taken out of the cart. */
export default function EndedOfferNotice({ className = "" }: { className?: string }) {
  const { endedNotice, dismissEndedNotice } = useCart();
  const { t } = useLanguage();
  if (!endedNotice) return null;
  return (
    <div role="status" className={`flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 ${className}`}>
      <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <p className="flex-1 font-semibold">{t("promo.ended")}</p>
      <button type="button" onClick={dismissEndedNotice} aria-label={t("common.close")} className="text-amber-700 hover:text-amber-900">
        <X size={14} />
      </button>
    </div>
  );
}
