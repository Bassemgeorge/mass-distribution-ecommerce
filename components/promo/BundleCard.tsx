"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Check, Lock, ShoppingCart } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useCart } from "@/lib/cartStore";
import { formatMoney } from "@/lib/catalog-labels";
import { track } from "@/lib/track";
import {
  bundleSaving,
  bundleSavingPct,
  bundleWorth,
  clampBundleQty,
  freeItems,
  paidItems,
  type PromoBundle,
} from "@/lib/promo-types";
import BundleItemImage from "./BundleItemImage";
import BundleQtyStepper from "./BundleQtyStepper";

export default function BundleCard({ bundle }: { bundle: PromoBundle }) {
  const { t, pick } = useLanguage();
  const { addBundle } = useCart();
  // Same rule as the catalog: prices and ordering are for logged-in customers only
  const { user, loading: authLoading } = useAuth();
  const showPrices = !!user;
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const addedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const paid = paidItems(bundle);
  const free = freeItems(bundle);
  const bundleName = pick(bundle.name_en, bundle.name_ar);
  const badge = pick(bundle.badge_en ?? "", bundle.badge_ar);
  const money = (n: number) => t("promo.money", { amount: formatMoney(n) });
  const itemName = (i: (typeof bundle.items)[number]) => pick(i.name_en, i.name_ar);
  // Two photos: the main paid product and the gift (or the second paid product)
  const pictured = [paid[0], free[0] ?? paid[1]].filter(Boolean);

  function add() {
    addBundle(bundle.id, qty);
    track("add_bundle_to_cart", { bundle_id: bundle.id, qty, value: Math.round(bundle.customer_pays * qty * 100) / 100 });
    setAdded(true);
    clearTimeout(addedTimer.current);
    addedTimer.current = setTimeout(() => setAdded(false), 2500);
  }

  return (
    <article id={`bundle-${bundle.id}`} className="flex flex-col scroll-mt-28 rounded-2xl border border-[#DCE5DF] bg-white p-5" aria-label={bundleName}>
      {/* Badge + photos */}
      {badge && (
        <span className="self-start rounded-full bg-[#1B4D2E] px-3 py-1 text-xs font-bold text-white whitespace-nowrap">{badge}</span>
      )}
      <div className="mt-3 grid grid-cols-2 gap-3">
        {pictured.map((i) => (
          <BundleItemImage key={i.product_id} productId={i.product_id} imageUrl={i.image_url} imageUrlAr={i.image_url_ar} alt={itemName(i)} className="h-28" />
        ))}
      </div>

      {/* What you buy */}
      <div className="mt-4">
        <h3 className="text-lg font-bold leading-snug text-[#111111]">
          {paid.length === 1
            ? `${t("promo.buy", { cartons: paid[0].cartons })} · ${itemName(paid[0])}`
            : paid.map((i) => `${itemName(i)} ×${i.cartons}`).join(" + ")}
        </h3>
        {showPrices && paid.map((i) => (
          <p key={i.product_id} className="mt-1 text-[13px] text-gray-500">
            {paid.length > 1 && <span className="font-medium text-gray-600">{itemName(i)}: </span>}
            {t("promo.priceLine", { carton: formatMoney(i.carton_price), piece: formatMoney(i.price) })}
          </p>
        ))}
      </div>

      {/* What you get free */}
      {free.length > 0 && (
        <div className="mt-4 space-y-2 rounded-xl bg-[#EAF4EE] p-3.5">
          {free.map((i) => (
            <div key={i.product_id}>
              <p className="font-bold leading-snug text-[#177A41]">
                {t("promo.get", { cartons: i.cartons })} · {itemName(i)}
              </p>
              <p className="mt-0.5 text-[13px] font-semibold text-[#177A41]">
                {showPrices ? t("promo.freeWorth", { amount: formatMoney(i.cartons * i.carton_price) }) : t("promo.free")}
              </p>
            </div>
          ))}
        </div>
      )}

      {authLoading ? (
        <div className="mt-auto pt-5 space-y-3" aria-hidden="true">
          <div className="h-12 rounded-lg bg-gray-100 animate-pulse" />
          <div className="h-[46px] rounded-xl bg-gray-100 animate-pulse" />
        </div>
      ) : !showPrices ? (
        <div className="mt-auto pt-5">
          <Link
            href={`/account/login?next=${encodeURIComponent("/offers")}`}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B4D2E] px-4 text-sm font-bold text-white hover:bg-[#163d24] transition-colors"
          >
            <Lock size={16} aria-hidden="true" />
            {t("promo.loginToSee")}
          </Link>
        </div>
      ) : (
        <>
        {/* Price summary */}
        <div className="mt-auto pt-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-gray-500">{t("promo.youPay")}</p>
              <p className="mt-1 font-grotesk text-[26px] font-bold leading-none text-[#111111]">{money(bundle.customer_pays)}</p>
            </div>
            <div className="text-end">
              <p className="text-xs font-medium text-gray-500">{t("promo.worth")}</p>
              <p className="mt-1 text-sm text-gray-500 line-through">{money(bundleWorth(bundle))}</p>
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2 rounded-lg bg-[#EAF4EE] px-3 py-2 text-[#177A41]">
            <span className="text-sm font-semibold">{t("promo.youSave")}</span>
            <span className="font-grotesk font-bold">
              {money(bundleSaving(bundle))} <span className="text-sm">({bundleSavingPct(bundle)}%)</span>
            </span>
          </div>
        </div>

        {/* Quantity + add */}
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-sm text-gray-600">{t("promo.qty")}</span>
          <BundleQtyStepper value={qty} onChange={(n) => setQty(clampBundleQty(n))} label={`${t("promo.qty")}: ${bundleName}`} />
        </div>
        <button
          type="button"
          onClick={add}
          aria-label={`${t("promo.addToCart")}: ${bundleName}`}
          className="mt-3 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B4D2E] px-4 text-sm font-bold text-white hover:bg-[#163d24] transition-colors"
        >
          {added ? <Check size={17} aria-hidden="true" /> : <ShoppingCart size={17} aria-hidden="true" />}
          {added ? t("promo.added") : t("promo.addToCart")}
        </button>
        <span className="sr-only" role="status">{added ? t("promo.added") : ""}</span>
        </>
      )}
    </article>
  );
}
