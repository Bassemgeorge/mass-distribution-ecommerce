"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type TouchEvent } from "react";
import { Check, Lock, ShoppingCart, Star } from "lucide-react";
import ProductImage from "@/components/ProductImage";
import { HERO_AUTOPLAY_MS } from "@/components/promo/HeroBundlePanel";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import type { BestSellerStyle } from "@/lib/best-sellers";
import { formatAmount } from "@/lib/catalog-labels";
import { useCart } from "@/lib/cartStore";
import type { MappedProduct } from "@/lib/db";
import { track } from "@/lib/track";
import { useReducedMotion } from "@/lib/useReducedMotion";

/*
 * "Best seller" tile inside the "Shop by Category" grid: 3 products picked at random per page load
 * (app/page.tsx), on a background taken from each product's packaging.
 * Rotation: every 7 s, first change 3.5 s after the hero panel's first change, so the two never change
 * at the same moment. Paused on hover/focus/touch, swipeable, no auto-rotation with reduced motion.
 */

export interface BestSellerItem {
  product: MappedProduct;
  style: BestSellerStyle;
}

const EVERY_MS = 7000;
const FIRST_MS = HERO_AUTOPLAY_MS + 3500;
const LOGIN_HREF = `/account/login?next=${encodeURIComponent("/")}`;

export default function BestSellerTile({ items }: { items: BestSellerItem[] }) {
  const { t, pick, lang } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const { add } = useCart();
  const reduced = useReducedMotion();
  const rtl = lang === "ar";

  const n = items.length;
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState(1);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false); // a touch stops auto-rotation for the rest of the visit
  const [addedId, setAddedId] = useState<string | null>(null);
  const turns = useRef(0);
  const touchX = useRef<number | null>(null);
  const addedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const paused = hovered || focused || touched;
  const current = n > 0 ? index % n : 0;

  useEffect(() => () => clearTimeout(addedTimer.current), []);

  useEffect(() => {
    if (paused || reduced || n < 2) return;
    const id = setTimeout(() => {
      turns.current += 1;
      setStep(1);
      setIndex((i) => (i + 1) % n);
    }, turns.current === 0 ? FIRST_MS : EVERY_MS);
    return () => clearTimeout(id);
  }, [index, paused, reduced, n]);

  if (n === 0) return null;

  const go = (delta: number) => {
    if (n < 2) return;
    setStep(delta > 0 ? 1 : -1);
    setIndex((i) => (((i + delta) % n) + n) % n);
  };

  function onTouchStart(e: TouchEvent) {
    setTouched(true);
    touchX.current = e.touches[0]?.clientX ?? null;
  }
  function onTouchEnd(e: TouchEvent) {
    if (touchX.current == null) return;
    const dx = (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) < 40) return;
    go((dx < 0) !== rtl ? 1 : -1);
  }

  function addCarton(p: MappedProduct) {
    add(p);
    track("add_to_cart", { product_id: p.id, cartons: 1, source: "home_best_seller" });
    setAddedId(p.id);
    clearTimeout(addedTimer.current);
    addedTimer.current = setTimeout(() => setAddedId(null), 2000);
  }

  const slideStyle = { "--slide-from": `${16 * step * (rtl ? -1 : 1)}px` } as CSSProperties;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t("home.bestSeller.label")}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
      className="relative grid h-full overflow-hidden rounded-2xl ring-2 ring-[#1B4D2E]"
    >
      {items.map(({ product: p, style: s }, i) => {
        const cur = i === current;
        const light = s.ink === "light";
        const name = pick(p.nameEn, p.nameAr);
        const added = addedId === p.id;
        const btn = `inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
          light
            ? "bg-white text-[#111111] hover:bg-white/90 focus-visible:ring-white focus-visible:ring-offset-transparent"
            : "bg-[#111111] text-white hover:bg-black/80 focus-visible:ring-[#111111] focus-visible:ring-offset-transparent"
        }`;
        return (
          <div
            key={cur ? `${p.id}-${lang}-current` : `${p.id}-ghost`}
            role={cur ? "group" : undefined}
            aria-roledescription={cur ? "slide" : undefined}
            aria-label={cur ? t("home.bestSeller.slideOf", { i: i + 1, n }) : undefined}
            aria-hidden={cur ? undefined : true}
            inert={!cur}
            style={{ background: `linear-gradient(160deg, ${s.from} 0%, ${s.to} 100%)`, ...(cur ? slideStyle : {}) }}
            className={`flex h-full min-w-0 gap-3 p-3 [grid-area:1/1] lg:flex-col lg:gap-2.5 lg:pt-8 ${light ? "text-white" : "text-[#111111]"} ${
              cur ? "motion-safe:animate-[md-hero-slide-in_400ms_ease-out_both]" : "invisible"
            }`}
          >
            {/* Large product photo on a white plate, so every pack shot reads the same on any colour */}
            <Link
              href={`/products/${p.id}`}
              tabIndex={-1}
              aria-hidden="true"
              className="relative w-[42%] shrink-0 overflow-hidden rounded-xl bg-white shadow-lg lg:w-full lg:min-h-0 lg:flex-1"
            >
              <ProductImage product={p} fill sizes="(min-width:1024px) 200px, 45vw" className="object-contain p-2" />
            </Link>

            <div className="flex min-w-0 flex-1 flex-col lg:flex-none">
              <span
                className="inline-flex items-center gap-1 self-start rounded-full bg-white px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-[#111111] shadow"
              >
                <Star size={11} fill={s.accent} stroke={s.accent} aria-hidden="true" />
                {t("home.bestSeller.badge")}
              </span>
              <Link
                href={`/products/${p.id}`}
                className="mt-1.5 line-clamp-2 text-sm font-bold leading-snug hover:underline lg:text-[15px]"
              >
                {name}
              </Link>

              {authLoading ? (
                <div className={`mt-1.5 h-9 w-28 rounded ${light ? "bg-white/15" : "bg-black/10"} motion-safe:animate-pulse`} aria-hidden="true" />
              ) : user ? (
                <div className="mt-1.5 leading-tight">
                  <p className="font-grotesk text-lg font-extrabold" style={{ color: s.accent }}>
                    {t("common.egp", { amount: formatAmount(p.pricePerCarton) })}
                    <span className={`ms-1 font-sans text-xs font-semibold ${light ? "text-white/75" : "text-[#111111]/70"}`}>
                      {t("home.bestSeller.perCarton")}
                    </span>
                  </p>
                  <p className={`text-xs ${light ? "text-white/80" : "text-[#111111]/75"}`}>
                    {t("product.perPiece", { amount: formatAmount(p.pricePerPiece) })}
                  </p>
                </div>
              ) : (
                <p className={`mt-1.5 inline-flex items-center gap-1 text-xs font-semibold ${light ? "text-white/85" : "text-[#111111]/80"}`}>
                  <Lock size={12} aria-hidden="true" />
                  {t("product.loginToSee")}
                </p>
              )}

              <div className="mt-auto pt-2">
                {user ? (
                  <button type="button" onClick={() => addCarton(p)} aria-label={`${t("home.bestSeller.addCarton")}: ${name}`} className={btn}>
                    {added ? <Check size={16} aria-hidden="true" /> : <ShoppingCart size={16} aria-hidden="true" />}
                    {added ? t("home.bestSeller.added") : t("home.bestSeller.addCarton")}
                  </button>
                ) : (
                  // Logged out (or still checking): log in first, then back to the home page
                  <Link href={LOGIN_HREF} aria-label={`${t("home.bestSeller.addCarton")}: ${name}`} className={btn} aria-disabled={authLoading || undefined}>
                    <ShoppingCart size={16} aria-hidden="true" />
                    {t("home.bestSeller.addCarton")}
                  </Link>
                )}
              </div>
            </div>
          </div>
        );
      })}

      {/* Small dots only (no arrows) */}
      {n > 1 && (
        <div className="absolute end-2 top-2 z-10 flex items-center">
          {items.map(({ product: p }, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setStep(i >= current ? 1 : -1);
                setIndex(i);
              }}
              aria-label={t("home.bestSeller.show", { n: i + 1 })}
              aria-current={i === current ? "true" : undefined}
              className="group flex h-6 items-center px-[3px]"
            >
              <span
                className={`block h-1.5 rounded-full transition-all ${
                  i === current
                    ? `w-4 ${items[current].style.ink === "light" ? "bg-white" : "bg-[#111111]"}`
                    : `w-1.5 ${items[current].style.ink === "light" ? "bg-white/45" : "bg-[#111111]/35"}`
                }`}
              />
            </button>
          ))}
        </div>
      )}
      <span className="sr-only" role="status">{addedId ? t("home.bestSeller.added") : ""}</span>
    </section>
  );
}
