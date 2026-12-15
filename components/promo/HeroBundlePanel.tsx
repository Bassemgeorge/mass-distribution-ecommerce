"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type TouchEvent } from "react";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Package, Plus, ShoppingCart } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { usePromo } from "@/context/PromoContext";
import { useCart } from "@/lib/cartStore";
import { formatMoney } from "@/lib/catalog-labels";
import { track } from "@/lib/track";
import { useCountdown } from "@/lib/useCountdown";
import {
  bundleSaving,
  bundleSavingPct,
  bundleWorth,
  freeCartons,
  freeItems,
  heroBundles,
  offersHref,
  paidCartons,
  paidItems,
  type PromoBundle,
  type PromoBundleItem,
} from "@/lib/promo-types";

/*
 * Countdown 2027 bundles in the home hero.
 *  - HeroBundlePanel: md+ card inside the hero, next to the hero text.
 *  - HeroBundleStrip: the same card under the hero text on phones.
 * Both show the top 3 bundles (heroBundles in lib/promo-types.ts) on a solid brand-green card:
 * "4 + 2 FREE", the paid and the free product side by side, then 3 lines of text.
 * Prices and "Add bundle" are for logged-in customers only; logged-out visitors see the deal and saving %
 * and "Add bundle" sends them to login, then back to the home page.
 */

const AUTOPLAY_MS = 9000;
const LOGIN_HREF = `/account/login?next=${encodeURIComponent("/")}`;
const detailsHref = (id: string) => `/offers?utm_source=site&utm_medium=hero&utm_campaign=countdown_2027#bundle-${id}`;

const BRAND_GREEN = "#1B4D2E";
/** Accents are only used on the "4 + 2" numbers and on "FREE". */
const ACCENT_GREEN = "#3AE18B";
const ACCENT_YELLOW = "#FFD54A";

/**
 * Shorter product names for the hero's one-line mechanic ("Buy 4 cartons Olive Oil 5L, …"). Brand spellings
 * as on the site. Products not listed here use their full catalog name.
 */
const HERO_ITEM_NAMES: Record<number, { en: string; ar: string }> = {
  13: { en: "Olive Oil 5L", ar: "زيت زيتون 5 لتر" },
  227: { en: "Nescafé Gold", ar: "نسكافيه جولد" },
  315: { en: "Al-Habayeb Sugar", ar: "سكر الحبايب" },
  341: { en: "Lipton Tea", ar: "شاي ليبتون" },
  371: { en: "Juhayna Milk", ar: "حليب جهينة" },
  372: { en: "Juhayna Barista Milk", ar: "حليب جهينة باريستا" },
};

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

function useBundleText() {
  const { t, pick } = useLanguage();
  /** Short name (max ~40 chars), else the full name cut at a word boundary — never mid-word or mid-bracket. */
  const shortName = (b: PromoBundle) => {
    const s = pick(b.short_name_en, b.short_name_ar);
    if (s) return s;
    const full = pick(b.name_en, b.name_ar).replace(/\s*\(.*$/, "");
    if (full.length <= 40) return full;
    return `${full.slice(0, 40).replace(/[\s:–\-+,]+\S*$/, "")}…`;
  };
  const fullName = (b: PromoBundle) => pick(b.name_en, b.name_ar);
  const itemName = (i: PromoBundleItem) => pick(i.name_en, i.name_ar);
  const heroItemName = (i: PromoBundleItem) => {
    const s = HERO_ITEM_NAMES[i.product_id];
    return s ? pick(s.en, s.ar) : itemName(i);
  };
  const ctn = (n: number) => (n === 1 ? t("promo.heroCtn1") : t("promo.heroCtnN", { n }));
  /** "Buy 4 cartons Olive Oil 5L, get 2 cartons Juhayna Milk free" */
  const mechanic = (b: PromoBundle) => {
    const paid = paidItems(b);
    const free = freeItems(b);
    return t("promo.mechanic", {
      buy: ctn(paidCartons(b)),
      paid: paid.map(heroItemName).join(" + "),
      get: ctn(freeCartons(b)),
      free: free.map(heroItemName).join(" + "),
    });
  };
  /** "2 cartons FREE · Save 9%" (logged-out line 3) */
  const dealLine = (b: PromoBundle) => {
    const n = freeCartons(b);
    const free = n === 1 ? t("promo.freeCtn1") : t("promo.freeCtnN", { n });
    return `${free} · ${t("promo.savePct", { pct: bundleSavingPct(b) })}`;
  };
  const money = (n: number) => t("promo.money", { amount: formatMoney(n) });
  return { t, shortName, fullName, itemName, mechanic, dealLine, money };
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
    <Image key={src} src={src} alt={alt} fill sizes={sizes} className="object-contain p-1.5" onError={() => setIndex((i) => i + 1)} />
  );
}

/** "Ends in 16 days" — days only, from the campaign end. Only this line re-renders with the clock. */
function EndsInDays({ className = "" }: { className?: string }) {
  const { endsAt } = usePromo();
  const { parts } = useCountdown(endsAt);
  const { t } = useLanguage();
  let text = " ";
  if (parts) {
    const d = parts.days;
    text =
      d === 0
        ? t("promo.endsToday")
        : d === 1
          ? t("promo.endsIn1Day")
          : d === 2
            ? t("promo.endsIn2Days")
            : d <= 10
              ? t("promo.endsInFewDays", { n: d })
              : t("promo.endsInManyDays", { n: d });
  }
  return <p className={className}>{text}</p>;
}

/** Big "4 + 2 FREE". Laid out in reading order, so the paid number sits on the same side as the paid product. */
function DealNumbers({ bundle, className = "" }: { bundle: PromoBundle; className?: string }) {
  const { t } = useLanguage();
  return (
    <p
      className={`flex items-baseline gap-x-1.5 font-grotesk font-extrabold leading-none tracking-tight ${className}`}
      aria-label={t("promo.bundleOf", { paid: paidCartons(bundle), free: freeCartons(bundle) })}
    >
      <span style={{ color: ACCENT_GREEN }}>{paidCartons(bundle)}</span>
      <span style={{ color: ACCENT_GREEN }}>+</span>
      <span style={{ color: ACCENT_GREEN }}>{freeCartons(bundle)}</span>
      <span className="ms-0.5" style={{ color: ACCENT_YELLOW }}>{t("promo.freeRibbon")}</span>
    </p>
  );
}

/**
 * The paid product and the free product side by side at the same size. The "FREE" ribbon sits on the
 * tile's top edge, outside the photo area, so the free product is never covered or cropped.
 */
function ProductPair({ bundle, tile }: { bundle: PromoBundle; tile: string }) {
  const { t, itemName } = useBundleText();
  const paid = paidItems(bundle)[0];
  const free = freeItems(bundle)[0];
  return (
    <div className="flex shrink-0 items-center gap-1.5 pt-2.5">
      {paid && (
        <div className={`relative shrink-0 rounded-xl bg-white ${tile}`}>
          <ProductShot item={paid} alt={itemName(paid)} sizes="96px" />
        </div>
      )}
      {free && (
        <>
          <Plus size={16} strokeWidth={3} className="shrink-0 text-white/70" aria-hidden="true" />
          <div className={`relative shrink-0 rounded-xl bg-white ring-2 ${tile}`} style={{ ["--tw-ring-color" as string]: ACCENT_YELLOW }}>
            <ProductShot item={free} alt={`${itemName(free)} (${t("promo.freeRibbon")})`} sizes="96px" />
            <span
              className="absolute inset-x-1 -top-2.5 rounded-md py-0.5 text-center text-[11px] font-black uppercase leading-4 tracking-wide text-[#111111] shadow-md lg:text-xs"
              style={{ background: ACCENT_YELLOW }}
              aria-hidden="true"
            >
              {t("promo.freeRibbon")}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

// ── The card (shared by the md+ panel and the phone strip) ──────────────────

function HeroBundleCard({ variant }: { variant: "panel" | "strip" }) {
  const { live, bundles } = usePromo();
  const { user, loading: authLoading } = useAuth();
  const { lang } = useLanguage();
  const { t, shortName, fullName, mechanic, dealLine, money } = useBundleText();
  const { add, addedId } = useAddBundle(variant === "panel" ? "home_hero" : "home_hero_strip");
  const reduced = useReducedMotion();
  const rtl = lang === "ar";

  const slides = heroBundles(bundles);
  const n = slides.length;
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState(1); // +1 = moved forward, -1 = moved back (slide-in direction)
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false); // a touch stops auto-rotation for the rest of the visit
  const touchX = useRef<number | null>(null);
  const paused = hovered || focused || touched;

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

  // Auto-rotate every 9 s; paused on hover/focus/touch and off for reduced motion. Restarts after manual moves.
  useEffect(() => {
    if (paused || reduced || n < 2) return;
    const id = setTimeout(() => {
      setStep(1);
      setIndex((i) => (i + 1) % n);
    }, AUTOPLAY_MS);
    return () => clearTimeout(id);
  }, [index, paused, reduced, n]);

  if (!live || n === 0) return null;
  const b = slides[current];
  const showPrices = !!user;
  const added = addedId === b.id;
  const panel = variant === "panel";

  function onTouchStart(e: TouchEvent) {
    setTouched(true);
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
  const btn =
    "inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3.5 text-[13px] font-bold lg:h-9 lg:text-sm text-[#1B4D2E] transition-colors hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1B4D2E]";
  const navBtn =
    "flex size-7 items-center justify-center rounded-full border border-white/30 text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";

  // Every slide sits in the same grid cell (the others invisible), so the card is as tall as the tallest
  // bundle and the page below never jumps when the carousel rotates.
  const renderSlide = (x: PromoBundle, i: number) => {
    const cur = i === current;
    return (
      <div
        key={cur ? `${x.id}-${lang}-current` : `${x.id}-ghost`}
        role={cur ? "group" : undefined}
        aria-roledescription={cur ? "slide" : undefined}
        aria-label={cur ? t("promo.slideOf", { i: i + 1, n }) : undefined}
        aria-hidden={cur ? undefined : true}
        inert={!cur}
        style={cur ? slideStyle : undefined}
        className={`flex h-full gap-x-4 [grid-area:1/1] ${cur ? "motion-safe:animate-[md-hero-slide-in_450ms_ease-out_both]" : "invisible"} ${
          panel ? "flex-col lg:flex-row lg:items-center" : "flex-col"
        }`}
      >
        {/* "4 + 2 FREE" + the two products */}
        <div className={`flex shrink-0 items-center gap-3 ${panel ? "lg:flex-col lg:items-start lg:gap-1" : ""}`}>
          <ProductPair bundle={x} tile={panel ? "size-[56px] lg:size-[84px]" : "size-[64px]"} />
          <DealNumbers bundle={x} className={panel ? "text-[26px] lg:order-first lg:text-[34px]" : "text-[28px]"} />
        </div>

        {/* 3 lines: name · mechanic · price (or deal + saving %) */}
        <div className={`min-w-0 flex-1 ${panel ? "mt-1.5 lg:mt-0" : "mt-2"}`}>
          <h3 className="truncate text-sm font-bold leading-snug text-white lg:text-base" title={fullName(x)}>
            {shortName(x)}
          </h3>
          <p className="line-clamp-2 text-xs leading-snug text-white/85 lg:text-[13px]" title={mechanic(x)}>
            {mechanic(x)}
          </p>

          {authLoading ? (
            <div className="mt-1.5 space-y-1.5" aria-hidden="true">
              <div className="h-5 w-40 rounded bg-white/15 motion-safe:animate-pulse" />
              <div className="h-9 w-32 rounded-lg bg-white/15 motion-safe:animate-pulse" />
            </div>
          ) : (
            <>
              {showPrices ? (
                <p className="mt-1 flex flex-wrap items-baseline gap-x-2 leading-tight">
                  <span className="font-grotesk text-base font-bold text-white lg:text-lg">{money(x.customer_pays)}</span>
                  <span className="text-xs text-white/60 line-through">{money(bundleWorth(x))}</span>
                  <span className="text-xs font-semibold text-white">{t("promo.youSaveAmount", { amount: formatMoney(bundleSaving(x)) })}</span>
                </p>
              ) : (
                <p className="mt-1 text-sm font-semibold leading-tight text-white">{dealLine(x)}</p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                {showPrices ? (
                  <button type="button" onClick={() => add(x)} aria-label={`${t("promo.addBundle")}: ${shortName(x)}`} className={btn}>
                    {addedId === x.id ? <Check size={16} aria-hidden="true" /> : <ShoppingCart size={16} aria-hidden="true" />}
                    {addedId === x.id ? t("promo.added") : t("promo.addBundle")}
                  </button>
                ) : (
                  // Logged out: log in first, then come back to the home page
                  <Link href={LOGIN_HREF} aria-label={`${t("promo.addBundle")}: ${shortName(x)}`} className={btn}>
                    <ShoppingCart size={16} aria-hidden="true" />
                    {t("promo.addBundle")}
                  </Link>
                )}
                <Link href={detailsHref(x.id)} className="text-sm font-semibold text-white underline underline-offset-2 hover:text-white/80">
                  {t("promo.viewDetails")}
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t("promo.carouselLabel")}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
      // Solid brand green, no transparency or blur: nothing from the hero photo shows through
      style={{ backgroundColor: BRAND_GREEN }}
      className={`flex flex-col rounded-2xl text-white shadow-2xl ring-1 ring-black/20 motion-safe:animate-[md-hero-panel-in_600ms_ease-out_both] ${
        panel ? "h-full px-4 py-3" : "px-4 py-3.5"
      }`}
    >
      {/* Benefit first, deadline second */}
      <div>
        <h2 className={`font-bold leading-snug text-white ${panel ? "text-sm lg:text-lg" : "text-base"}`}>{t("promo.heroTitle")}</h2>
        <EndsInDays className="mt-0.5 text-xs text-white/75" />
      </div>

      {/* Slide */}
      <div className={`relative min-h-0 overflow-hidden ${panel ? "mt-2 flex-1" : "mt-2.5"}`} aria-live={paused || reduced ? "polite" : "off"}>
        <div className="grid h-full">{slides.map(renderSlide)}</div>
      </div>
      <span className="sr-only" role="status">{added ? t("promo.added") : ""}</span>

      {/* Arrows + 3 dots · see all */}
      <div className={`flex items-center justify-between gap-2 ${panel ? "mt-2" : "mt-3"}`}>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => go(-1)} aria-label={t("promo.prevBundle")} className={navBtn}>
            <ChevronLeft size={16} className="rtl:rotate-180" aria-hidden="true" />
          </button>
          <div className="flex items-center">
            {slides.map((x, i) => (
              <button
                key={x.id}
                type="button"
                onClick={() => goTo(i)}
                aria-label={t("promo.showBundle", { n: i + 1 })}
                aria-current={i === current ? "true" : undefined}
                className="group flex h-7 items-center px-1"
              >
                <span
                  className={`block h-2 rounded-full transition-all ${i === current ? "w-5 bg-white" : "w-2 bg-white/40 group-hover:bg-white/70"}`}
                />
              </button>
            ))}
          </div>
          <button type="button" onClick={() => go(1)} aria-label={t("promo.nextBundle")} className={navBtn}>
            <ChevronRight size={16} className="rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>
        <Link
          href={offersHref("hero")}
          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-white underline-offset-2 hover:underline lg:text-sm"
        >
          {t("promo.seeAllN", { n: bundles.length })}
          <ArrowRight size={14} className="rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

// ── md+: panel inside the hero ───────────────────────────────────────────────

export function HeroBundlePanel() {
  return <HeroBundleCard variant="panel" />;
}

// ── Phones: the same card under the hero text ────────────────────────────────

export function HeroBundleStrip() {
  const { live, bundles } = usePromo();
  if (!live || bundles.length === 0) return null;
  return (
    <div className="bg-white px-4 pt-4">
      <HeroBundleCard variant="strip" />
    </div>
  );
}
