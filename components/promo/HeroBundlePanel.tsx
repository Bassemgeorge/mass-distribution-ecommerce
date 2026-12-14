"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type TouchEvent } from "react";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Lock, Package, ShoppingCart } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { usePromo } from "@/context/PromoContext";
import { useCart } from "@/lib/cartStore";
import { formatMoney } from "@/lib/catalog-labels";
import { track } from "@/lib/track";
import { pad2, useCountdown } from "@/lib/useCountdown";
import {
  bundleSaving,
  bundleWorth,
  freeItems,
  offersHref,
  paidItems,
  type PromoBundle,
  type PromoBundleItem,
} from "@/lib/promo-types";

/*
 * Countdown 2027 bundles inside the home hero.
 *  - HeroBundlePanel: md+ card with a live countdown and an auto-rotating bundle carousel.
 *  - HeroBundleStrip: mobile swipe strip under the hero text.
 * Both read the live bundles from PromoContext (Supabase view promo_bundles_live) and render nothing when
 * the campaign is off. Prices and "Add bundle" are for logged-in customers only, like the rest of the site.
 */

const AUTOPLAY_MS = 5000;
const LOGIN_HREF = `/account/login?next=${encodeURIComponent("/")}`;
const detailsHref = (id: string) => `/offers?utm_source=site&utm_medium=hero&utm_campaign=countdown_2027#bundle-${id}`;

// ── Shared helpers ───────────────────────────────────────────────────────────

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
function subscribeReduced(cb: () => void) {
  const m = window.matchMedia(REDUCED_QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
/** True when the visitor asked for less motion (and on the server, so nothing auto-rotates before hydration). */
function useReducedMotion() {
  return useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED_QUERY).matches, () => true);
}

/** Paid products first (largest carton count first), then the free ones; at most 4 for the picture. */
const orderedItems = (b: PromoBundle) => [...paidItems(b), ...freeItems(b)];

function useBundleText() {
  const { t, pick } = useLanguage();
  const name = (b: PromoBundle) => pick(b.name_en, b.name_ar);
  const itemName = (i: PromoBundleItem) => pick(i.name_en, i.name_ar);
  /** "+2 free cartons", or "Save 5%" for discount-only bundles */
  const badge = (b: PromoBundle) => {
    const free = freeItems(b).reduce((s, i) => s + i.cartons, 0);
    if (free > 0) return t(free === 1 ? "promo.freeCarton1" : "promo.freeCartonsN", { n: free });
    if (b.discount_rate > 0) return t("promo.savePct", { pct: Math.round(b.discount_rate * 100) });
    return pick(b.badge_en ?? "", b.badge_ar);
  };
  /** "4 ctn Extra Virgin Olive Oil 5L + 2 ctn Juhayna Milk 1.5 Liters (free)" */
  const includes = (b: PromoBundle) =>
    orderedItems(b)
      .map((i) => {
        const line = t("promo.ctnOf", { n: i.cartons, name: itemName(i) });
        return i.role === "free" ? `${line} ${t("promo.freeTag")}` : line;
      })
      .join(" + ");
  const money = (n: number) => t("promo.money", { amount: formatMoney(n) });
  return { t, name, itemName, badge, includes, money };
}

/** One-click "Add bundle" (1 bundle, no navigation) with a short "Added" confirmation. */
function useAddBundle(source: string) {
  const { addBundle } = useCart();
  const [addedId, setAddedId] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  function add(b: PromoBundle) {
    addBundle(b.id, 1);
    track("add_bundle_to_cart", { bundle_id: b.id, qty: 1, value: Math.round(b.customer_pays * 100) / 100, source });
    setAddedId(b.id);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAddedId(null), 2500);
  }
  return { add, addedId };
}

/** Product photo: image_url, then the local /products/{id} files, then a package icon. */
function ProductShot({ item, alt, sizes }: { item: PromoBundleItem; alt: string; sizes: string }) {
  const srcs = [
    ...(item.image_url ? [item.image_url] : []),
    `/products/${item.product_id}.png`,
    `/products/${item.product_id}.jpg`,
    `/products/${item.product_id}.webp`,
  ];
  const [index, setIndex] = useState(0);
  const src = srcs[index];
  if (!src) {
    return (
      <div className="absolute inset-0 flex items-center justify-center text-[#1B4D2E]" role="img" aria-label={alt}>
        <Package size={28} aria-hidden="true" />
      </div>
    );
  }
  return (
    <Image key={src} src={src} alt={alt} fill sizes={sizes} className="object-contain p-2" onError={() => setIndex((i) => i + 1)} />
  );
}

// Fanned layout: horizontal spread per step from the centre (in tile widths), and rotation (deg) per step
const FAN: Record<number, { spread: number; rotate: number }> = {
  1: { spread: 0, rotate: 0 },
  2: { spread: 0.62, rotate: 14 },
  3: { spread: 0.45, rotate: 9 },
  4: { spread: 0.36, rotate: 7 },
};

/** The bundle's products as overlapping, fanned tiles over a soft green glow. */
function BundleVisual({ bundle, rtl, className = "" }: { bundle: PromoBundle; rtl: boolean; className?: string }) {
  const { t, itemName } = useBundleText();
  const items = orderedItems(bundle).slice(0, 4);
  const n = items.length;
  const { spread, rotate } = FAN[n] ?? FAN[4];
  const mid = (n - 1) / 2;
  return (
    <div className={`relative ${className}`} aria-hidden="true">
      <div
        className="absolute inset-[8%] rounded-full blur-2xl"
        style={{ background: "radial-gradient(circle, rgba(58,225,139,0.45) 0%, rgba(58,225,139,0.12) 45%, rgba(58,225,139,0) 70%)" }}
      />
      {items.map((item, i) => {
        const step = i - mid;
        // The main (paid) product sits on the reading-start side and in front
        const x = step * spread * 100 * (rtl ? -1 : 1);
        const r = step * rotate * (rtl ? -1 : 1);
        return (
          <div
            key={`${item.product_id}-${item.role}`}
            className="absolute left-1/2 top-1/2 h-[64%] aspect-square rounded-2xl bg-white shadow-[0_10px_30px_rgba(0,0,0,0.45)] ring-1 ring-black/5"
            style={{ transform: `translate(-50%, -50%) translateX(${x}%) rotate(${r}deg)`, zIndex: n - i }}
          >
            <ProductShot item={item} alt={itemName(item)} sizes="(min-width:1024px) 110px, 90px" />
            {item.role === "free" && (
              <span className="absolute -top-2 end-1 rounded-full bg-[#3AE18B] px-2 py-0.5 text-[10px] font-bold text-[#111111] shadow">
                {t("promo.free")}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Small boxed clock, "[17d] [08]:[36]:[28]". Digits are always Western numerals, left to right. */
function CountdownBoxes() {
  const { endsAt } = usePromo();
  const { parts } = useCountdown(endsAt);
  const { t } = useLanguage();
  const box = "rounded bg-[#1B4D2E] px-1.5 py-0.5 font-grotesk text-xs font-bold leading-none tabular-nums text-white";
  const time = [parts?.hours, parts?.minutes, parts?.seconds];
  return (
    <span role="timer" aria-live="off" aria-label={t("promo.endsIn")} className="inline-flex items-center gap-1">
      <span className={box}>{t("promo.clockDays", { d: parts ? parts.days : "--" })}</span>
      <span dir="ltr" className="inline-flex items-center gap-0.5">
        {time.map((v, i) => (
          <span key={i} className="inline-flex items-center gap-0.5">
            {i > 0 && <span className="text-xs font-bold text-[#3AE18B]" aria-hidden="true">:</span>}
            <span className={box}>{v == null ? "--" : pad2(v)}</span>
          </span>
        ))}
      </span>
    </span>
  );
}
// ── md+: hero panel with carousel ────────────────────────────────────────────

export function HeroBundlePanel() {
  const { live, bundles } = usePromo();
  const { user, loading: authLoading } = useAuth();
  const { lang } = useLanguage();
  const { t, name, badge, includes, money } = useBundleText();
  const { add, addedId } = useAddBundle("home_hero");
  const reduced = useReducedMotion();
  const rtl = lang === "ar";

  const n = bundles.length;
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState(1); // +1 = moved forward, -1 = moved back (slide-in direction)
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const touchX = useRef<number | null>(null);
  const paused = hovered || focused;

  const current = n > 0 ? index % n : 0;
  const go = (delta: number) => {
    if (n < 2) return;
    setStep(delta > 0 ? 1 : -1);
    setIndex((i) => (((i + delta) % n) + n) % n);
  };
  const goTo = (i: number) => {
    setStep(i >= current ? 1 : -1);
    setIndex(i);
  };

  // Auto-rotate every 5 s; paused on hover/focus and off for reduced motion. Restarts after manual moves.
  useEffect(() => {
    if (paused || reduced || n < 2) return;
    const id = setTimeout(() => {
      setStep(1);
      setIndex((i) => (i + 1) % n);
    }, AUTOPLAY_MS);
    return () => clearTimeout(id);
  }, [index, paused, reduced, n]);

  if (!live || n === 0) return null;
  const b = bundles[current];
  const showPrices = !!user;
  const added = addedId === b.id;

  function onTouchStart(e: TouchEvent) {
    touchX.current = e.touches[0]?.clientX ?? null;
  }
  function onTouchEnd(e: TouchEvent) {
    if (touchX.current == null) return;
    const dx = (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) < 40) return;
    // Swiping towards the reading start shows the next bundle
    go((dx < 0) !== rtl ? 1 : -1);
  }

  // New slides come in from the reading-end side when moving forward
  const slideStyle = { "--slide-from": `${24 * step * (rtl ? -1 : 1)}px` } as CSSProperties;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t("promo.carouselLabel")}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
      className="flex h-full max-h-[236px] flex-col rounded-2xl border border-[#1B4D2E] bg-[#111111]/85 p-3 text-white shadow-2xl backdrop-blur-md motion-safe:animate-[md-hero-panel-in_600ms_ease-out_both]"
    >
      {/* Countdown row */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <p className="text-xs font-bold leading-tight text-[#3AE18B]">{t("promo.barLead")}</p>
        <CountdownBoxes />
      </div>

      {/* Slide */}
      <div
        className="relative mt-1.5 min-h-0 flex-1 overflow-hidden"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        aria-live={paused || reduced ? "polite" : "off"}
      >
        <div
          key={`${b.id}-${lang}`}
          role="group"
          aria-roledescription="slide"
          aria-label={t("promo.slideOf", { i: current + 1, n })}
          style={slideStyle}
          className="grid h-full grid-cols-[110px_minmax(0,1fr)] items-center gap-3 lg:grid-cols-[140px_minmax(0,1fr)] lg:gap-4 motion-safe:animate-[md-hero-slide-in_450ms_ease-out_both]"
        >
          <BundleVisual bundle={b} rtl={rtl} className="h-[112px] lg:h-[128px]" />

          <div className="min-w-0">
            {/* Badge + what is included on one line */}
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 rounded-full bg-[#3AE18B] px-2 py-0.5 text-[11px] font-bold leading-4 text-[#111111]">{badge(b)}</span>
              <span className="hidden min-w-0 truncate text-xs text-white/70 lg:block" title={includes(b)}>
                {includes(b)}
              </span>
            </div>
            <h3 className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-white">{name(b)}</h3>

            {authLoading ? (
              <div className="mt-1.5 space-y-1.5" aria-hidden="true">
                <div className="h-5 w-32 rounded bg-white/10 motion-safe:animate-pulse" />
                <div className="h-8 w-28 rounded-lg bg-white/10 motion-safe:animate-pulse" />
              </div>
            ) : showPrices ? (
              <>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="font-grotesk text-lg font-bold leading-none text-white">{money(b.customer_pays)}</span>
                  <span className="hidden text-xs text-white/50 line-through lg:inline">{money(bundleWorth(b))}</span>
                  <span className="hidden text-xs font-semibold text-[#3AE18B] lg:inline">
                    {t("promo.saveAmount", { amount: formatMoney(bundleSaving(b)) })}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <button
                    type="button"
                    onClick={() => add(b)}
                    aria-label={`${t("promo.addBundle")}: ${name(b)}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#3AE18B] px-3 text-xs font-bold text-[#111111] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:text-sm"
                  >
                    {added ? <Check size={15} aria-hidden="true" /> : <ShoppingCart size={15} aria-hidden="true" />}
                    {added ? t("promo.added") : t("promo.addBundle")}
                  </button>
                  <Link href={detailsHref(b.id)} className="hidden text-xs font-semibold text-white/80 underline-offset-2 hover:text-white hover:underline lg:inline lg:text-sm">
                    {t("promo.viewDetails")}
                  </Link>
                </div>
              </>
            ) : (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <Link
                  href={LOGIN_HREF}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#3AE18B] px-3 text-xs font-bold text-[#111111] transition-colors hover:bg-white lg:text-sm"
                >
                  <Lock size={14} aria-hidden="true" />
                  {t("promo.loginForPrice")}
                </Link>
                <Link href={detailsHref(b.id)} className="hidden text-xs font-semibold text-white/80 underline-offset-2 hover:text-white hover:underline lg:inline lg:text-sm">
                  {t("promo.viewDetails")}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
      <span className="sr-only" role="status">{added ? t("promo.added") : ""}</span>

      {/* Arrows + dots · see all */}
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label={t("promo.prevBundle")}
            className="flex size-6 items-center justify-center rounded-full border border-white/20 text-white/80 transition-colors hover:border-[#3AE18B] hover:text-[#3AE18B]"
          >
            <ChevronLeft size={14} className="rtl:rotate-180" aria-hidden="true" />
          </button>
          {/* Tablet: "3 / 10" · lg+: one dot per bundle */}
          <span dir="ltr" className="px-1.5 text-xs font-semibold tabular-nums text-white/70 lg:hidden" aria-hidden="true">
            {current + 1} / {n}
          </span>
          <div className="hidden items-center lg:flex">
            {bundles.map((x, i) => (
              <button
                key={x.id}
                type="button"
                onClick={() => goTo(i)}
                aria-label={t("promo.showBundle", { n: i + 1 })}
                aria-current={i === current ? "true" : undefined}
                className="group flex h-6 items-center px-[3px]"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all ${
                    i === current ? "w-4 bg-[#3AE18B]" : "w-1.5 bg-white/30 group-hover:bg-white/60"
                  }`}
                />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label={t("promo.nextBundle")}
            className="flex size-6 items-center justify-center rounded-full border border-white/20 text-white/80 transition-colors hover:border-[#3AE18B] hover:text-[#3AE18B]"
          >
            <ChevronRight size={14} className="rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>
        <Link
          href={offersHref("hero")}
          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#3AE18B] underline-offset-2 hover:underline lg:text-sm"
        >
          {t("promo.seeAllN", { n })}
          <ArrowRight size={14} className="rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

// ── Mobile: swipe strip under the hero text ──────────────────────────────────

export function HeroBundleStrip() {
  const { live, bundles } = usePromo();
  const { user, loading: authLoading } = useAuth();
  const { lang } = useLanguage();
  const { t, name, badge, money } = useBundleText();
  const { add, addedId } = useAddBundle("home_hero_strip");
  const rtl = lang === "ar";
  if (!live || bundles.length === 0) return null;
  const showPrices = !!user;

  return (
    <section aria-label={t("promo.carouselLabel")} className="bg-[#111111] pb-3 pt-2.5 text-white motion-safe:animate-[md-hero-panel-in_600ms_ease-out_both]">
      <div className="flex items-center justify-between gap-3 px-4">
        <p className="text-xs font-bold text-[#3AE18B]">{t("promo.barLead")}</p>
        <Link href={offersHref("hero")} className="inline-flex items-center gap-1 text-xs font-semibold text-[#3AE18B]">
          {t("promo.seeAllN", { n: bundles.length })}
          <ArrowRight size={13} className="rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>
      <ul className="mt-2 flex gap-2.5 overflow-x-auto px-4 scroll-px-4 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {bundles.map((b) => {
          const added = addedId === b.id;
          return (
            <li key={b.id} className="w-[250px] shrink-0 snap-start">
              <div className="flex h-full gap-2.5 rounded-xl border border-[#1B4D2E] bg-white/[0.04] p-2.5">
                <BundleVisual bundle={b} rtl={rtl} className="h-[84px] w-[76px] shrink-0" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="self-start rounded-full bg-[#3AE18B] px-2 py-px text-[10px] font-bold text-[#111111]">{badge(b)}</span>
                  <p className="mt-1 line-clamp-2 text-xs font-semibold leading-snug">{name(b)}</p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-1.5">
                    {authLoading ? (
                      <div className="h-7 w-full rounded-md bg-white/10" aria-hidden="true" />
                    ) : showPrices ? (
                      <>
                        <span className="font-grotesk text-sm font-bold leading-none">{money(b.customer_pays)}</span>
                        <button
                          type="button"
                          onClick={() => add(b)}
                          aria-label={`${t("promo.addBundle")}: ${name(b)}`}
                          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-[#3AE18B] px-2.5 text-[11px] font-bold text-[#111111]"
                        >
                          {added ? <Check size={13} aria-hidden="true" /> : <ShoppingCart size={13} aria-hidden="true" />}
                          {added ? t("promo.addedShort") : t("promo.add")}
                        </button>
                      </>
                    ) : (
                      <Link href={LOGIN_HREF} className="inline-flex h-7 items-center gap-1 rounded-md bg-[#3AE18B] px-2.5 text-[11px] font-bold text-[#111111]">
                        <Lock size={12} aria-hidden="true" />
                        {t("promo.loginForPrice")}
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <span className="sr-only" role="status">{addedId ? t("promo.added") : ""}</span>
    </section>
  );
}
