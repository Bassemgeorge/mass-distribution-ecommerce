"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useCart, useVerifyCartBundles } from "@/lib/cartStore";
import CartBundleGroup from "@/components/promo/CartBundleGroup";
import EndedOfferNotice from "@/components/promo/EndedOfferNotice";
import { Trash2, ArrowRight, ShoppingBag } from "lucide-react";
import ProductImage from "@/components/ProductImage";
import { useCartAvailability } from "@/components/ProductAvailability";
import { getMinOrderTotal } from "@/lib/orderRules";
import { usePromo } from "@/context/PromoContext";
import { OFFERS_PATH } from "@/lib/promo-types";
import { useLanguage } from "@/context/LanguageContext";
import { cartonsLabel, formatAmount, formatMoney } from "@/lib/catalog-labels";
import { ReorderNotice, ReorderNoticeText, takeReorderNotice } from "@/components/reorder/useReorder";

// Typeable quantity input — lets B2B buyers enter large carton counts directly
// instead of clicking +/- repeatedly. Falls back to 1 on blur if left invalid.
function QtyInput({ quantity, onChange }: { quantity: number; onChange: (q: number) => void }) {
  const [raw, setRaw] = useState(String(quantity));

  useEffect(() => {
    setRaw(String(quantity));
  }, [quantity]);

  function commit() {
    const n = parseInt(raw, 10);
    if (!raw.trim() || isNaN(n) || n < 1) {
      setRaw(String(quantity));
      return;
    }
    onChange(n);
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      value={raw}
      onChange={(e) => {
        const v = e.target.value;
        if (/^\d*$/.test(v)) setRaw(v);
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
      className="w-14 px-1 py-1.5 text-sm font-semibold border-x border-gray-200 text-center focus:outline-none focus:bg-gray-50"
    />
  );
}

export default function CartPage() {
const { items, remove, update, total, count, vatTotal, totalInclVat, bundleLines, isEmpty } = useCart();
useVerifyCartBundles();
const { toast: availabilityToast } = useCartAvailability();
const [reorderNotice, setReorderNotice] = useState<ReorderNotice | null>(null);
useEffect(() => {
  setReorderNotice(takeReorderNotice());
}, []);
const [notes, setNotes] = useState("");
const { t, pick, categoryLabel } = useLanguage();
const MIN_ORDER_TOTAL = getMinOrderTotal();
const belowMinimum = total < MIN_ORDER_TOTAL;
const minAmount = formatAmount(MIN_ORDER_TOTAL);
// "Browse offers" only while the year-end offers are live (/offers redirects to /products otherwise)
const { live: promoLive } = usePromo();

  if (isEmpty) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="max-w-sm mx-auto px-4 text-center">
          <EndedOfferNotice className="mb-6 text-start" />
          <div className="w-16 h-16 bg-[#F7F7F5] rounded-2xl flex items-center justify-center mx-auto mb-5">
            <ShoppingBag size={28} className="text-gray-300" />
          </div>
          <h1 className="text-xl font-bold text-[#111111] mb-1">{t("cart.emptyTitle")}</h1>
          <p className="text-gray-500 text-sm mb-6">{t("cart.emptyDesc")}</p>
          <Link href="/products" className="inline-flex items-center gap-2 bg-[#1B4D2E] text-white font-semibold px-6 py-3 rounded-lg hover:bg-[#163d24] transition-colors text-sm">
            {t("common.browseProducts")} <ArrowRight size={16} className="rtl:rotate-180" />
          </Link>
        </div>
        {availabilityToast}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="bg-[#F7F7F5] border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <h1 className="text-2xl font-bold text-[#111111]">
            {t("cart.title")} <span className="text-gray-400 text-lg font-normal">({cartonsLabel(count, t)})</span>
          </h1>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <EndedOfferNotice className="mb-5" />
        {reorderNotice && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <div className="flex-1">
              <ReorderNoticeText notice={reorderNotice} />
            </div>
            <button onClick={() => setReorderNotice(null)} className="text-amber-700 hover:text-amber-900 text-xs font-semibold" aria-label={t("common.close")}>
              ✕
            </button>
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Items list */}
          <div className="lg:col-span-2 space-y-3">
            {items.map(({ product, quantity }) => (
              <div key={product.id} className="flex items-center gap-4 bg-white border border-gray-200 rounded-xl p-4 hover:border-gray-300 transition-colors">
                <div className="w-16 h-16 bg-[#F7F7F5] rounded-lg flex-shrink-0 overflow-hidden">
                  <ProductImage product={product} className="object-contain w-full h-full p-1.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-xs text-gray-400">{product.brand} · {categoryLabel(product.category)}</span>
                  <h3 className="font-semibold text-sm text-[#111111] leading-snug truncate">{pick(product.nameEn, product.nameAr)}</h3>
                  <p className="text-[#1B4D2E] font-semibold mt-0.5 text-sm">
                    {t("cart.line", { cartons: cartonsLabel(quantity, t), price: formatMoney(product.pricePerCarton) })}
                  </p>
                  <p className="text-xs text-gray-400">{t("cart.pcsTotal", { n: quantity * product.caseCount })}</p>
                </div>
                <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden flex-shrink-0">
                  <button
                    onClick={() => quantity > 1 ? update(product.id, quantity - 1) : remove(product.id)}
                    className="px-2.5 py-1.5 text-sm font-semibold hover:bg-gray-50 transition-colors"
                  >−</button>
                  <QtyInput quantity={quantity} onChange={(q) => update(product.id, q)} />
                  <button
                    onClick={() => update(product.id, quantity + 1)}
                    className="px-2.5 py-1.5 text-sm font-semibold hover:bg-gray-50 transition-colors"
                  >+</button>
                </div>
                <div className="text-end flex-shrink-0">
                  <p className="font-bold text-sm text-[#111111]">{t("common.money", { amount: formatMoney(product.pricePerCarton * quantity) })}</p>
                  <button onClick={() => remove(product.id)} className="mt-1 text-gray-300 hover:text-red-400 transition-colors" aria-label={t("common.remove")}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}

            {/* Year-end bundles: one entry each, never merged with the lines above */}
            {bundleLines.map((line) => (
              <CartBundleGroup key={line.entry.bundleId} line={line} />
            ))}

            {/* Notes field */}
            <div className="bg-white border border-gray-200 rounded-xl p-4 mt-2">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                {t("cart.notes")}
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t("cart.notesPlaceholder")}
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:border-[#1B4D2E] resize-none transition-colors"
              />
            </div>
          </div>

          {/* Order summary */}
          <div>
            <div className="bg-[#F7F7F5] rounded-xl p-5 border border-gray-200 sticky top-24">
              <h2 className="text-base font-bold text-[#111111] mb-5">{t("cart.summary")}</h2>
              <div className="space-y-2.5 text-sm mb-5">
                <div className="flex justify-between text-gray-500">
                  <span>{t("cart.subtotalCartons", { cartons: cartonsLabel(count, t) })}</span>
                  <span className="font-semibold text-[#111111]">{t("common.money", { amount: formatMoney(total) })}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>{t("cart.vat")}</span>
                  <span className="font-semibold text-[#111111]">{t("common.money", { amount: formatMoney(vatTotal) })}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>{t("cart.shipping")}</span>
                  <span className="font-medium text-[#1B4D2E]">{t("cart.shippingAtCheckout")}</span>
                </div>
                <div className="border-t border-gray-200 pt-2.5 flex justify-between font-bold text-sm">
                  <span>{t("cart.total")}</span>
                  <span className="text-[#1B4D2E]">{t("common.money", { amount: formatMoney(totalInclVat) })}</span>
                </div>
              </div>
             
             {belowMinimum && (
  <div className="mb-3 rounded-lg border border-gray-200 bg-white px-3 py-2.5">
    <p className="text-xs font-medium text-[#111111]">
      {t("cart.minRemaining", { remaining: formatMoney(MIN_ORDER_TOTAL - total), amount: minAmount })}
    </p>
    <div
      role="progressbar"
      aria-label={t("cart.minProgress")}
      aria-valuemin={0}
      aria-valuemax={MIN_ORDER_TOTAL}
      aria-valuenow={Math.round(total)}
      className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-200"
    >
      <div className="h-full rounded-full bg-[#1B4D2E]" style={{ width: `${Math.min(100, (total / MIN_ORDER_TOTAL) * 100)}%` }} />
    </div>
    {promoLive && (
      <Link href={OFFERS_PATH} className="mt-2 inline-block text-xs font-semibold text-[#1B4D2E] hover:underline">
        {t("cart.browseOffers")}
      </Link>
    )}
  </div>
)}

{belowMinimum ? (
  <button
    disabled
    className="block w-full text-center bg-gray-300 text-white font-semibold py-3 rounded-lg cursor-not-allowed text-sm"
  >
    {t("cart.minOrderBtn", { amount: minAmount })}
  </button>
) : (
  <Link
    href={`/checkout${notes ? `?notes=${encodeURIComponent(notes)}` : ""}`}
    className="block w-full text-center bg-[#1B4D2E] text-white font-semibold py-3 rounded-lg hover:bg-[#163d24] transition-colors text-sm"
  >
    {t("cart.checkout")}
  </Link>
)}
              <Link href="/products" className="block w-full text-center text-gray-500 text-sm mt-3 hover:text-[#1B4D2E] transition-colors">
                {t("common.continueShopping")}
              </Link>
            </div>
          </div>
        </div>
      </div>
      {availabilityToast}
    </div>
  );
}
