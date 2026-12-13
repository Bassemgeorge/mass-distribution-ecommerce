"use client";

import { Trash2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useCart, type CartBundleLine } from "@/lib/cartStore";
import { formatMoney } from "@/lib/catalog-labels";
import { paidCartonPrice } from "@/lib/promo-types";
import BundleItemImage from "./BundleItemImage";
import BundleQtyStepper from "./BundleQtyStepper";

/** One bundle in the cart: title + badge, its paid and free lines, a 1–20 stepper and remove. */
export default function CartBundleGroup({ line }: { line: CartBundleLine }) {
  const { bundle, entry } = line;
  const { t, pick } = useLanguage();
  const { updateBundle, removeBundle } = useCart();
  const money = (n: number) => t("common.money", { amount: formatMoney(n) });
  const name = pick(bundle.name_en, bundle.name_ar);
  const badge = pick(bundle.badge_en ?? "", bundle.badge_ar);
  // Paid lines first, as on the order
  const lines = [...bundle.items].sort((a, b) => (a.role === "free" ? 1 : 0) - (b.role === "free" ? 1 : 0));

  return (
    <div className="rounded-xl border border-[#1B4D2E]/30 bg-white p-4">
      <div className="flex flex-wrap items-start gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#177A41]">{t("promo.bundle")}</p>
          <h3 className="font-semibold text-sm text-[#111111] leading-snug">{name}</h3>
        </div>
        {badge && <span className="shrink-0 rounded-full bg-[#1B4D2E] px-2.5 py-0.5 text-xs font-bold text-white">{badge}</span>}
      </div>

      <ul className="mt-3 divide-y divide-gray-100">
        {lines.map((i) => {
          const cartons = i.cartons * entry.qty;
          const free = i.role === "free";
          return (
            <li key={`${i.role}-${i.product_id}`} className="flex items-center gap-3 py-2">
              <BundleItemImage productId={i.product_id} imageUrl={i.image_url} alt={pick(i.name_en, i.name_ar)} className="h-12 w-12 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-[#111111] leading-snug truncate">{pick(i.name_en, i.name_ar)}</p>
                <p className="text-xs text-gray-500">
                  {t("promo.cartonsEach", { cartons })}
                  {!free && <> × {money(paidCartonPrice(bundle, i))}</>}
                </p>
              </div>
              <div className="text-end shrink-0">
                {free ? (
                  <>
                    <span className="rounded bg-[#EAF4EE] px-1.5 py-0.5 text-[11px] font-bold text-[#177A41]">{t("promo.free")}</span>
                    <p className="text-xs text-gray-500">
                      <span className="line-through me-1">{money(i.carton_price * cartons)}</span>
                      {money(0)}
                    </p>
                  </>
                ) : (
                  <p className="text-sm font-semibold text-[#111111]">{money(paidCartonPrice(bundle, i) * cartons)}</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-gray-100 pt-3">
        <div className="flex items-center gap-2">
          <BundleQtyStepper
            size="sm"
            value={entry.qty}
            onChange={(n) => updateBundle(bundle.id, n)}
            label={`${t("promo.qty")}: ${name}`}
          />
          <button
            type="button"
            onClick={() => removeBundle(bundle.id)}
            aria-label={`${t("common.remove")}: ${name}`}
            className="p-2 text-gray-300 hover:text-red-400 transition-colors"
          >
            <Trash2 size={15} />
          </button>
        </div>
        <p className="font-bold text-sm text-[#111111]">{money(bundle.customer_pays * entry.qty)}</p>
      </div>
    </div>
  );
}
