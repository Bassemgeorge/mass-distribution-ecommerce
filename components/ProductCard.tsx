
"use client";
import Link from "next/link";
import { useCart, CartProduct } from "@/lib/cartStore";
import { Check, Lock, Minus, Plus, ShoppingCart } from "lucide-react";
import ProductImage from "./ProductImage";
import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { formatAmount, formatSizeLang } from "@/lib/catalog-labels";
import { track } from "@/lib/track";
import { ComingSoonPill, NotifyMeLink, SoldOutPill, UnavailableButton } from "@/components/ProductAvailability";

interface Props {
  product: CartProduct;
}

// Typeable quantity input — lets B2B buyers enter large carton counts directly
// instead of clicking +/- repeatedly. Falls back to previous value if left invalid.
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
      onClick={(e) => e.preventDefault()}
      onChange={(e) => {
        const v = e.target.value;
        if (/^\d*$/.test(v)) setRaw(v);
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
      className="w-9 px-0.5 py-1.5 text-xs font-bold text-[#1B4D2E] border-x border-[#1B4D2E] text-center focus:outline-none focus:bg-[#E8F5E9]"
    />
  );
}

export default function ProductCard({ product }: Props) {
  const { items, add, update, remove } = useCart();
  const { user, loading: authLoading } = useAuth();
  const isLoggedIn = !!user;
  const comingSoon = !!product.comingSoon;
  const isSoldOut = !comingSoon && !!product.isSoldOut;
  const [justAdded, setJustAdded] = useState(false);
  const { t, pick, lang, categoryLabel } = useLanguage();
  const name = pick(product.nameEn, product.nameAr);

  const cartItem = items.find((i) => i.product.id === product.id);
  const qty = cartItem?.quantity ?? 0;

  function handleAdd(e: React.MouseEvent) {
    e.preventDefault();
    add(product);
    track("add_to_cart", { product_id: product.id, cartons: 1 });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1500);
  }

  function handleInc(e: React.MouseEvent) {
    e.preventDefault();
    update(product.id, qty + 1);
  }

  function handleDec(e: React.MouseEvent) {
    e.preventDefault();
    if (qty <= 1) remove(product.id);
    else update(product.id, qty - 1);
  }

  return (
    // The card is a div: the product link (image + name) and the action links/buttons are siblings,
    // never nested. The product link's ::after covers the whole card so it stays clickable everywhere;
    // links, buttons and inputs in the action area sit above that layer (relative z-10).
    <div className="group relative bg-white border border-gray-200 rounded-xl overflow-hidden hover:shadow-md hover:border-[#1B4D2E] transition-all duration-200 flex flex-col">
      <Link
        href={`/products/${product.id}`}
        className="flex flex-col after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-[#1B4D2E] focus-visible:after:ring-inset"
      >
      {/* Image */}
      <div className="relative aspect-square bg-[#F7F7F5] overflow-hidden">
        <ProductImage
          product={product}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className={`object-contain p-6 group-hover:scale-105 transition-transform duration-300${isSoldOut ? " opacity-40" : ""}`}
        />
        <span className="absolute top-3 start-3 bg-[#1B4D2E] text-white text-xs font-medium px-2.5 py-1 rounded-full">
          {product.brand}
        </span>
        {comingSoon ? null : isSoldOut ? (
          <SoldOutPill className="absolute top-3 end-3" />
        ) : product.isOnSale ? (
          <span className="absolute top-3 end-3 bg-red-600 text-white text-xs font-bold px-2.5 py-1 rounded-full uppercase tracking-wide">
            {t("product.sale")}
          </span>
        ) : null}
        {product.sizeValue != null && (
          <span className="absolute bottom-3 start-3 bg-white/90 border border-gray-200 text-[#1B4D2E] text-xs font-bold px-2.5 py-1 rounded-full">
            {formatSizeLang(product.sizeValue, product.sizeUnit, lang)}
          </span>
        )}
      </div>

      {/* Name and pack size (part of the product link) */}
      <div className="px-4 pt-4 flex flex-col">
        <span className="text-xs text-gray-400 uppercase tracking-wider mb-1">
          {categoryLabel(product.category)}
        </span>

        <h3 className="font-semibold text-gray-900 text-sm leading-snug mb-0.5 group-hover:text-[#1B4D2E] transition-colors">
          {name}
        </h3>

        <span className="self-start inline-block bg-[#E8F5E9] text-[#1B4D2E] text-xs font-semibold px-2 py-0.5 rounded-full mt-1">
          {t("product.cartonOf", { n: product.caseCount })}
        </span>
      </div>
      </Link>

      {/* Price and actions (outside the product link) */}
      <div className="px-4 pb-4 flex flex-col flex-1 [&_a]:relative [&_a]:z-10 [&_button]:relative [&_button]:z-10 [&_input]:relative [&_input]:z-10">

        {comingSoon ? (
          <div className="mt-auto pt-4 space-y-2">
            <ComingSoonPill />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <NotifyMeLink nameEn={product.nameEn} nameAr={product.nameAr} />
              <UnavailableButton kind="coming_soon" />
            </div>
          </div>
        ) : authLoading ? (
          <div className="mt-auto pt-4 flex items-center justify-between gap-2">
            <div className="h-8 w-20 bg-gray-100 rounded animate-pulse" />
            <div className="h-8 w-16 bg-gray-100 rounded animate-pulse" />
          </div>
        ) : !isLoggedIn ? (
          <div className="mt-auto pt-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs text-gray-400 flex items-center gap-1">
                <Lock size={10} /> {t("product.priceHidden")}
              </p>
              <p className="text-sm font-semibold text-gray-500">{t("product.loginToSee")}</p>
            </div>

            {isSoldOut ? (
              <UnavailableButton kind="sold_out" />
            ) : (
              <Link
                href="/account/login"
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#1B4D2E] text-white hover:bg-[#163d24] transition-colors"
              >
                <Lock size={12} />
                {t("product.loginToOrder")}
              </Link>
            )}
          </div>
        ) : (
          <div className="mt-auto pt-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs text-gray-400">{t("product.perCarton")}</p>
              {product.isOnSale && product.originalCartonPrice ? (
                <p className="text-xs text-gray-400 line-through leading-none mb-0.5">
                  {t("common.egp", { amount: formatAmount(product.originalCartonPrice) })}
                </p>
              ) : null}
              <span className={`text-base font-bold ${product.isOnSale ? "text-red-600" : "text-[#1B4D2E]"}`}>
                {t("common.egp", { amount: formatAmount(product.pricePerCarton) })}
              </span>
              <p className="text-xs text-gray-500 mt-0.5">
                {t("product.perPiece", { amount: formatAmount(product.pricePerPiece) })}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">{t("product.minOneCarton")}</p>
            </div>

            {isSoldOut ? (
              <UnavailableButton kind="sold_out" />
            ) : qty > 0 ? (
              <div
                className="flex items-center border border-[#1B4D2E] rounded-lg overflow-hidden"
                onClick={(e) => e.preventDefault()}
              >
                <button
                  onClick={handleDec}
                  className="px-2 py-1.5 text-[#1B4D2E] hover:bg-[#1B4D2E] hover:text-white transition-colors"
                >
                  <Minus size={12} />
                </button>

                <QtyInput quantity={qty} onChange={(q) => update(product.id, q)} />

                <button
                  onClick={handleInc}
                  className="px-2 py-1.5 text-[#1B4D2E] hover:bg-[#1B4D2E] hover:text-white transition-colors"
                >
                  <Plus size={12} />
                </button>
              </div>
            ) : (
              <button
                onClick={handleAdd}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all duration-200 ${
                  justAdded
                    ? "bg-[#1B4D2E] text-white"
                    : "bg-[#111111] text-white hover:bg-[#1B4D2E]"
                }`}
              >
                {justAdded ? <Check size={13} /> : <ShoppingCart size={13} />}
                {justAdded ? t("product.added") : t("product.add")}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
