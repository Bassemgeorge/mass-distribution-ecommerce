"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useEffect } from "react";
import ProductCard from "@/components/ProductCard";
import HomeSearchBar from "@/components/HomeSearchBar";
import {
  ArrowRight, Package, Truck,
  CheckCircle, TrendingUp, Users, Clock, Star,
} from "lucide-react";
import { toProduct } from "@/lib/db";
import HeroCarousel from "@/components/HeroCarousel";
import SmallOrdersBanner from "@/components/SmallOrdersBanner";
import OrderAgainStrip from "@/components/reorder/OrderAgainStrip";
import { useLanguage } from "@/context/LanguageContext";
import { usePromo } from "@/context/PromoContext";
import { HeroBundlePanel, HeroBundleStrip } from "@/components/promo/HeroBundlePanel";
import BestSellerTile, { type BestSellerItem } from "@/components/BestSellerTile";

// ── Promo carousel ────────────────────────────────────────────────────────────
const SALE_END = new Date("2026-09-07T09:00:00+03:00"); // Cairo time

function useCountdown(target: Date) {
  const calc = () => {
    const diff = target.getTime() - Date.now();
    if (diff <= 0) return { days: 0, hours: 0, mins: 0 };
    const s = Math.floor(diff / 1000);
    return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), mins: Math.floor((s % 3600) / 60) };
  };
  const [t, setT] = useState(calc);
  useEffect(() => {
    const id = setInterval(() => setT(calc()), 60000);
    return () => clearInterval(id);
  });
  return t;
}

type TextSlide = {
  kind?: "text";
  gradient: string;
  accent: string;
  badge: string;
  badgeAr: string;
  watermark: string;
  headline: string;
  headlineAr: string;
  sub: string;
  subAr: string;
  countdown: string | null;
  cta: string;
  ctaAr: string;
  href: string;
  image: string;
  imageAlt: string;
};

// Ready-made artwork (text and button are part of the image)
type ImageSlide = {
  kind: "image";
  href: string;
  desktopImage: string;
  mobileImage: string;
  imageAlt: string;
};

type PromoSlide = TextSlide | ImageSlide;

function PromoBanner() {
  const { t, pick } = useLanguage();
  const [slide, setSlide] = useState(0);
  const { days, hours, mins } = useCountdown(SALE_END);
  const saleActive = Date.now() < SALE_END.getTime();

  const slides: PromoSlide[] = [
    ...(saleActive
      ? [
          {
            gradient: "from-[#7a0f14] via-[#c8202c] to-[#E63946]",
            accent: "text-[#E63946]",
            badge: "Limited Time",
            badgeAr: "لفترة محدودة",
            watermark: "%",
            headline: "10% Off Wadi Food",
            headlineAr: "خصم 10% على وادي فوود",
            sub: "Olive oil, olives & pickles — while stock lasts",
            subAr: "زيت زيتون وزيتون ومخللات — لحد ما الكمية تخلص",
            countdown: t("home.promo.endsIn", { d: days, h: hours, m: mins }),
            cta: "Shop the Sale",
            ctaAr: "تسوق العرض",
            href: "/products?brand=Wadifood",
            image: "https://niltkbrsuccfwlaistrz.supabase.co/storage/v1/object/public/product-images/wadifood/6223000190418.png",
            imageAlt: "Wadi Food Extra Virgin Olive Oil",
          },
        ]
      : []),
  ];

  useEffect(() => {
    if (slides.length <= 1) return;
    const id = setInterval(() => setSlide((s) => (s + 1) % slides.length), 5000);
    return () => clearInterval(id);
  }, [slides.length]);

  // Nothing to show (no live sale slide): no empty banner space
  if (slides.length === 0) return null;
  const activeSlide = slide % slides.length;

  return (
    <section className="relative overflow-hidden sm:min-h-[260px]">
      {slides.map((s, i) => s.kind === "image" ? (
        <a
          key={s.href}
          href={s.href}
          aria-hidden={i !== activeSlide}
          tabIndex={i === activeSlide ? 0 : -1}
          className={`group block transition-opacity duration-700 ${
            i === activeSlide ? "relative opacity-100" : "absolute inset-0 opacity-0 pointer-events-none"
          }`}
          // fills the sides on screens wider than the 1200px artwork so its edges blend
          style={{ background: "linear-gradient(90deg,#cfd3d5 0%,#b9c1c8 30%,#4a5561 70%,#3e4853 100%)" }}
        >
          <picture>
            <source media="(max-width: 639px)" srcSet={s.mobileImage} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={s.desktopImage}
              alt={s.imageAlt}
              className="block mx-auto w-full max-w-[1200px] h-auto sm:h-[260px] sm:object-cover sm:object-left group-hover:brightness-105 transition"
            />
          </picture>
        </a>
      ) : (
        <a
          key={s.href}
          href={s.href}
          aria-hidden={i !== activeSlide}
          tabIndex={i === activeSlide ? 0 : -1}
          className={`group block bg-gradient-to-br ${s.gradient} transition-opacity duration-700 ${
            i === activeSlide ? "relative opacity-100" : "absolute inset-0 opacity-0 pointer-events-none"
          }`}
        >
          {/* Giant translucent watermark */}
          <div className="hidden sm:flex absolute inset-y-0 end-0 items-center pe-4 pointer-events-none select-none overflow-hidden">
            <span
              className="text-white/10 font-black leading-none whitespace-nowrap"
              style={{ fontSize: "min(20vw, 200px)" }}
            >
              {s.watermark}
            </span>
          </div>

          {/* Spotlight glow behind product image */}
          <div
            className="absolute top-1/2 end-[10%] -translate-y-1/2 w-72 h-72 sm:w-96 sm:h-96 rounded-full pointer-events-none"
            style={{ background: "radial-gradient(circle, rgba(255,255,255,0.25) 0%, rgba(255,255,255,0) 70%)" }}
          />
          <div className="absolute -bottom-24 start-1/4 w-72 h-72 rounded-full bg-black/10 blur-3xl pointer-events-none" />

          <div className="relative max-w-7xl mx-auto px-6 sm:px-10 lg:px-16 py-10 sm:py-0 sm:h-[260px] flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex-1 text-center sm:text-start order-2 sm:order-1">
              <span className={`inline-block bg-white ${s.accent} text-xs font-extrabold uppercase tracking-wider px-3 py-1.5 rounded-full mb-3 shadow-md`}>
                {pick(s.badge, s.badgeAr)}
              </span>
              <h3 className="text-white text-3xl sm:text-4xl font-extrabold leading-tight mb-1 tracking-tight">
                {pick(s.headline, s.headlineAr)}
              </h3>
              <p className="text-white/85 text-sm sm:text-base font-medium mb-5">
                {pick(s.sub, s.subAr)}
                {s.countdown && (
                  <span className="block sm:inline sm:ms-1 font-bold text-white"> · {s.countdown}</span>
                )}
              </p>
              <span className={`inline-flex items-center gap-1.5 bg-white ${s.accent} font-bold text-sm px-6 py-3 rounded-full group-hover:bg-gray-100 group-hover:scale-105 transition-all duration-300 shadow-xl`}>
                {pick(s.cta, s.ctaAr)} <ArrowRight size={15} className="rtl:rotate-180" />
              </span>
            </div>

            <div className="relative order-1 sm:order-2 shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={s.image}
                alt={s.imageAlt}
                className="relative h-36 sm:h-52 w-auto object-contain drop-shadow-2xl group-hover:scale-110 group-hover:-rotate-2 transition-transform duration-500"
                loading="lazy"
              />
            </div>
          </div>
        </a>
      ))}

      {slides.length > 1 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-10">
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={() => setSlide(i)}
              aria-label={t("home.promo.show", { n: i + 1 })}
              className={`h-1.5 rounded-full transition-all ${i === activeSlide ? "w-6 bg-white" : "w-1.5 bg-white/40"}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}

// ── Category config ───────────────────────────────────────────────────────────
const CATEGORY_CONFIG: Record<
  string,
  { photo: string; hidden?: boolean }
> = {
  "Beverages": {
    photo:
      "https://niltkbrsuccfwlaistrz.supabase.co/storage/v1/object/public/categories-imajes/Beveranges.jpeg",
  },

  "Oil & Ghee": {
    photo:
      "https://niltkbrsuccfwlaistrz.supabase.co/storage/v1/object/public/categories-imajes/oil%20(1).png",
  },

  "Olive Oil": {
    photo:
      "https://niltkbrsuccfwlaistrz.supabase.co/storage/v1/object/public/categories-imajes/Olive%20oil.jpeg",
  },

  "Pasta": {
    photo:
      "https://niltkbrsuccfwlaistrz.supabase.co/storage/v1/object/public/categories-imajes/italiano.jpeg",
  },


  "Sauces": {
    photo:
      "https://niltkbrsuccfwlaistrz.supabase.co/storage/v1/object/public/categories-imajes/Sauce.png",
  },

  "Milk": {
    photo:
      "https://niltkbrsuccfwlaistrz.supabase.co/storage/v1/object/public/categories-imajes/Milk%20(1).png",
  },


  "Seasonings": {
    photo:
      "https://niltkbrsuccfwlaistrz.supabase.co/storage/v1/object/public/categories-imajes/Seasonings%20(1).png",
  },

  "Coffee and Tea": {
  photo:
    "https://niltkbrsuccfwlaistrz.supabase.co/storage/v1/object/public/categories-imajes/coffee%20and%20tea%20(1).png",
},

  "Olives & Pickles": {
  photo:
    "https://niltkbrsuccfwlaistrz.supabase.co/storage/v1/object/public/categories-imajes/Olives.png",
},

  "Beans": {
    photo:
      "https://niltkbrsuccfwlaistrz.supabase.co/storage/v1/object/public/categories-imajes/Beans.png",
  },

 "Essentials": {
    photo:
      "https://niltkbrsuccfwlaistrz.supabase.co/storage/v1/object/public/categories-imajes/Essentials.png",
  },
  "Frozen": {
  photo:
    "https://niltkbrsuccfwlaistrz.supabase.co/storage/v1/object/public/categories-imajes/Frozen.jpg",
},

};




const BRAND_PARTNERS = [
  { name: "Wadi Food", logo: "/brand-logos/wadi-food.png" },
  { name: "Juhayna",   logo: "/brand-logos/juhayna.png"   },
  { name: "Heinz",     logo: "/brand-logos/heinz.png"     },
  { name: "Knorr",     logo: "/brand-logos/knorr.png"     },
  { name: "Pepsi",     logo: "/brand-logos/pepsi.png"     },
  { name: "Savola",    logo: "/brand-logos/savola.png"    },
  { name: "Unilever",  logo: "/brand-logos/unilever.png"  },
  { name: "Nestlé",    logo: "/brand-logos/nestle.png"    },
  { name: "DaVinci",   logo: "/brand-logos/davinci.png"   },
  { name: "AddMe",     logo: "/brand-logos/addme.png"     },
  { name: "Sunshine", logo: "/brand-logos/sunshine-tuna-logo.png" },
  { name: "El Doha", logo: "/brand-logos/Al doha logo.png" },
  { name: "Lipton",    logo: "/brand-logos/lipton.png"    },
];

const GLASS_BRANDS = [
  { dot: "#1B4D2E", name: "Wadi Food", count: 45 },
  { dot: "#CC1C16", name: "Heinz",     count: 18 },
  { dot: "#004B93", name: "Pepsi",     count: 62 },
];

// ── Customer logo wall — a few of our biggest HORECA accounts ─────────────────
const CUSTOMER_LOGOS = [
  { name: "Four Seasons",   logo: "/customer-logos/fourseasons.png" },
  { name: "Marriott",       logo: "/customer-logos/marriott.png" },
  { name: "Americana",      logo: "/customer-logos/americana.png" },
  { name: "Travco Group",   logo: "/customer-logos/travco.png" },
  { name: "Babel Lebanese Cuisine", logo: "/customer-logos/babel.png" },
  { name: "Sizzler Steak House",    logo: "/customer-logos/sizzler.png" },
  { name: "Baky Hospitality", logo: "/customer-logos/baky.png" },
  { name: "GiGi",           logo: "/customer-logos/gigi.png" },
  { name: "Breadfast",      logo: "/customer-logos/breadfast.png" },
  { name: "MO Bistro",      logo: "/customer-logos/mobistro.png" },
  { name: "Al Dahan",       logo: "/customer-logos/aldahan.jpg" },
  { name: "Qasr Elkbabgi",  logo: "/customer-logos/qasr.jpg" },
];

type Product = ReturnType<typeof toProduct>;

// ── Props passed down from the server component ───────────────────────────────
interface HomeClientProps {
  featured: Product[];
  totalCount: number;
  categoryCounts: { category: string; count: number }[];
  bestSellers: BestSellerItem[];
}

/** Shown on phones only: tablet and desktop show 10 categories + the best-seller tile in full rows. */
const PHONE_ONLY_CATEGORIES = new Set(["Milk", "Beans"]);
/** The best-seller tile follows this many categories in the phone swipe row (and in the DOM). */
const BEST_SELLER_AFTER = 4;

export default function HomeClient({ featured, totalCount, categoryCounts, bestSellers }: HomeClientProps) {
  const { t, dir, categoryLabel } = useLanguage();
  const { live: promoLive } = usePromo();
  const arrow = <ArrowRight size={16} className="rtl:rotate-180" />;

  return (
    <>
      {/* ── CSS ──────────────────────────────────────────────────────────── */}
      <style>{`
        @keyframes brand-scroll {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .brand-scroll-track { animation: brand-scroll 28s linear infinite; }
        .brand-scroll-track:hover { animation-play-state: paused; }
      `}</style>

      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      {/* Split while Countdown 2027 is live: text on the start side, bundle panel on the end side
          (md 55/45, lg 50/50). Mobile: the text block, then a swipe strip of bundles. */}
      <section className="relative w-full">
        <div className={`relative w-full overflow-hidden h-[220px] ${promoLive ? "md:h-[344px] lg:h-[300px]" : "md:h-[250px]"}`}>
          <div className="absolute inset-0">
            <HeroCarousel />
          </div>

          {/* Gradient overlay so the text stays readable on every photo */}
          <div
            className="absolute inset-0 z-10"
            style={{
              background: `linear-gradient(to ${dir === "rtl" ? "left" : "right"}, rgba(0,0,0,0.80) 0%, rgba(0,0,0,0.55) 55%, rgba(0,0,0,0.25) 100%)`,
            }}
          />

          <div
            className={`relative z-20 h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${
              promoLive ? "md:grid md:grid-cols-[55fr_45fr] lg:grid-cols-2 md:gap-6 lg:gap-10 md:items-center md:py-3" : ""
            }`}
          >
            <div className="h-full flex flex-col justify-center items-start">
              <h1 className="max-w-xl text-white text-2xl md:text-4xl font-bold leading-tight">{t("home.hero.line1")}</h1>
              <p className="mt-2 max-w-md text-white/85 text-sm md:text-base">{t("home.hero.line3")}</p>
              <Link
                href="/products"
                className="mt-4 md:mt-6 inline-flex items-center gap-2 bg-white text-[#1B4D2E] font-semibold px-6 py-2.5 md:py-3 rounded-full hover:bg-gray-100 transition-colors text-sm shadow-lg"
              >
                {t("home.hero.start")} {arrow}
              </Link>
            </div>
            {promoLive && (
              <div className="hidden md:block h-full min-w-0">
                <HeroBundlePanel />
              </div>
            )}
          </div>
        </div>
        {promoLive && (
          <div className="md:hidden">
            <HeroBundleStrip />
          </div>
        )}
      </section>

      {/* ── CATEGORIES ───────────────────────────────────────────────────── */}
      <section className="bg-white pt-6 pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="text-2xl font-bold text-[#111111]">{t("home.categories")}</h2>
            <Link href="/products" className="inline-flex items-center gap-1 text-sm font-semibold text-[#1B4D2E] hover:underline">
              {t("home.viewAllShort")} <ArrowRight size={15} className="rtl:rotate-180" aria-hidden="true" />
            </Link>
          </div>

          {/* Mobile: one swipeable row (follows the page direction, so it starts on the right in Arabic), all 12
              categories with the best-seller card after the 4th.
              md: 4 columns, 10 categories + the best-seller tile (last 2 columns of row 2) = 3 full rows.
              lg+: 6 columns, 10 categories + the best-seller tile (last column, 2 rows) = 2 full rows.
              Grid columns follow the page direction, so in Arabic the tile is in the leftmost column. */}
          <ul className="-mx-4 px-4 scroll-px-4 flex gap-4 overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:px-0 md:grid md:grid-cols-4 md:overflow-visible lg:grid-cols-6 xl:grid-cols-6">
            {categoryCounts
              .filter(({ category }) => category !== "Vinegar" && !CATEGORY_CONFIG[category]?.hidden)
              .flatMap(({ category, count }, i) => {
                const photoUrl =
                  CATEGORY_CONFIG[category]?.photo ??
                  "https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=800&h=800&fit=crop&q=85";
                const label = categoryLabel(category);
                const tile = (
                  <li key={category} className={`w-[120px] shrink-0 snap-start md:w-auto ${PHONE_ONLY_CATEGORIES.has(category) ? "md:hidden" : ""}`}>
                    <Link
                      href={`/products?category=${encodeURIComponent(category)}`}
                      className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4D2E] focus-visible:ring-offset-2"
                    >
                      <div className="relative aspect-square overflow-hidden rounded-2xl bg-[#F7F7F5] ring-1 ring-gray-200 transition group-hover:ring-2 group-hover:ring-[#1B4D2E]">
                        {/* Resized by next/image: the originals are 941–2048px, 0.4–2.2 MB each */}
                        <Image
                          src={photoUrl}
                          alt=""
                          fill
                          sizes="(min-width:1280px) 180px, (min-width:768px) 25vw, 120px"
                          quality={90}
                          className="object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <p className="mt-2 text-center text-sm font-semibold leading-snug text-[#111111] line-clamp-2">{label}</p>
                      <p className="text-center text-xs text-gray-500">{t("home.categoryCount", { n: count })}</p>
                    </Link>
                  </li>
                );
                if (i !== BEST_SELLER_AFTER - 1 || bestSellers.length === 0) return [tile];
                return [
                  tile,
                  <li
                    key="best-seller"
                    className="w-[calc(100vw-2rem)] shrink-0 snap-start md:col-span-2 md:col-start-3 md:row-start-2 md:w-auto lg:col-span-1 lg:col-start-6 lg:row-span-2 lg:row-start-1"
                  >
                    <BestSellerTile items={bestSellers} />
                  </li>,
                ];
              })}
          </ul>
        </div>
      </section>

      {/* ── ORDER AGAIN (signed-in customers with orders) ────────────────── */}
      <OrderAgainStrip />

      {/* ── OFFERS: promo carousel (Countdown 2027 now lives in the hero panel) ── */}
      <PromoBanner />

      {/* ── BRAND PARTNERS ───────────────────────────────────────────────── */}
      <section className="border-t border-b border-gray-100 py-10" style={{ background: "#F8F8F6" }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-7 text-center">
          <h2 className="text-2xl font-bold text-[#111111]">{t("home.brands")}</h2>
        </div>
        <div className="overflow-hidden" dir="ltr">
          <div className="flex gap-4 w-max brand-scroll-track px-4">
            {[...BRAND_PARTNERS, ...BRAND_PARTNERS].map((b, i) => (
              <div
                key={i}
                className="flex items-center justify-center rounded-xl bg-white border border-gray-200 hover:border-[#1B4D2E] hover:shadow-md transition-all flex-shrink-0 cursor-default px-4"
                style={{ width: 180, height: 80 }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={b.logo}
                  alt={b.name}
                  style={{ maxHeight: 50, maxWidth: 140, objectFit: "contain" }}
                  loading="lazy"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SEARCH BAR ───────────────────────────────────────────────────── */}
      <section className="bg-white border-b border-gray-100 py-7 px-4 shadow-sm">
        <HomeSearchBar />
      </section>

      {/* ── STATS STRIP ──────────────────────────────────────────────────── */}
      <section className="bg-white border-t-2 border-[#1B4D2E] border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-x rtl:divide-x-reverse divide-gray-200">
            {[
              { value: `${totalCount}+`, label: t("home.stats.products") },
              { value: "800+",           label: t("home.stats.customers") },
              { value: "4,000+",         label: t("home.stats.orders") },
              { value: t("home.stats.since"), label: t("home.stats.market") },
            ].map(({ value, label }) => (
              <div key={label} className="flex flex-col items-center gap-1 px-4 py-2">
                <p className="font-extrabold text-[#1B4D2E] leading-none" style={{ fontSize: 40 }}>{value}</p>
                <p className="text-gray-500 text-sm mt-1">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SMALL ORDERS BANNER ──────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-10">
        <SmallOrdersBanner />
      </div>

      {/* ── EXCLUSIVE 5L OLIVE OIL SPOTLIGHT ─────────────────────────────── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0d1f14] via-[#122b1c] to-[#0a1810] py-16">
        <div className="absolute top-0 start-1/4 w-96 h-96 rounded-full bg-[#D4AF37]/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 end-1/4 w-96 h-96 rounded-full bg-[#1B4D2E]/40 blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="text-center lg:text-start order-2 lg:order-1">
              <span className="inline-flex items-center gap-2 bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-extrabold uppercase tracking-widest px-4 py-2 rounded-full mb-5">
                {t("home.olive.badge")}
              </span>
              <h2 className="text-white text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight mb-3">
                {t("home.olive.title1")}<br />{t("home.olive.title2")}
              </h2>
              <p className="text-white/70 text-base leading-relaxed mb-8 max-w-lg mx-auto lg:mx-0">
                {t("home.olive.desc")}
              </p>
              <div className="flex flex-wrap justify-center lg:justify-start gap-3">
                <Link href="/products/12" className="inline-flex items-center gap-2 bg-white text-[#0d1f14] font-bold px-6 py-3.5 rounded-full hover:bg-gray-100 transition-colors text-sm shadow-xl">
                  {t("home.olive.virgin")} {arrow}
                </Link>
                <Link href="/products/13" className="inline-flex items-center gap-2 border-2 border-[#D4AF37]/60 text-[#D4AF37] font-bold px-6 py-3.5 rounded-full hover:bg-[#D4AF37]/10 transition-colors text-sm">
                  {t("home.olive.extra")} {arrow}
                </Link>
              </div>
            </div>

            <div className="order-1 lg:order-2 flex items-center justify-center gap-4 sm:gap-6">
              <Link href="/products/12" className="group bg-[#F7F7F5] rounded-3xl p-5 sm:p-6 shadow-2xl hover:-translate-y-2 transition-transform duration-300">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://niltkbrsuccfwlaistrz.supabase.co/storage/v1/object/public/product-images/oil%26Ghee/virgin_5L_on_white.png"
                  alt="Wadi Food Virgin Olive Oil 5L"
                  className="h-56 sm:h-72 w-auto object-contain"
                  loading="lazy"
                />
              </Link>
              <Link href="/products/13" className="group bg-[#F7F7F5] rounded-3xl p-5 sm:p-6 shadow-2xl hover:-translate-y-2 transition-transform duration-300 mt-6 sm:mt-10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://niltkbrsuccfwlaistrz.supabase.co/storage/v1/object/public/product-images/oil%26Ghee/extravirgin_5L_on_white.png"
                  alt="Wadi Food Extra Virgin Olive Oil 5L"
                  className="h-64 sm:h-80 w-auto object-contain"
                  loading="lazy"
                />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── WHY ORDER ONLINE ─────────────────────────────────────────────── */}
      <section className="bg-[#F7F7F5] py-14 border-t border-gray-100">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8 text-center">
            <h2 className="text-2xl font-bold text-[#111111]">{t("home.why.title")}</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {[
              { icon: Clock,   title: t("home.why.anytime"),  desc: t("home.why.anytimeDesc") },
              { icon: Package, title: t("home.why.carton"),   desc: t("home.why.cartonDesc") },
              { icon: Truck,   title: t("home.why.delivery"), desc: t("home.why.deliveryDesc") },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="bg-white border border-gray-200 rounded-2xl p-6 text-center hover:border-[#1B4D2E] hover:shadow-sm transition-all">
                <div className="w-16 h-16 bg-[#E8F5E9] rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Icon size={32} className="text-[#1B4D2E]" />
                </div>
                <h3 className="font-bold text-[#111111] mb-3">{title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURED PRODUCTS ────────────────────────────────────────────── */}
      <section className="bg-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <h2 className="text-3xl font-bold text-[#111111] leading-tight">{t("home.featured")}</h2>
            </div>
            <Link
              href="/products"
              className="hidden sm:inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B4D2E] hover:underline"
            >
              {t("home.viewAllN", { n: totalCount })} <ArrowRight size={15} className="rtl:rotate-180" />
            </Link>
          </div>
          {featured.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <Package size={32} className="mx-auto mb-3 text-gray-200" />
              <p className="text-sm">{t("home.noProducts")}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {featured.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          )}
          <div className="mt-10 text-center">
            <Link
              href="/products"
              className="inline-flex items-center gap-2 bg-[#1B4D2E] text-white font-semibold px-8 py-3.5 rounded-xl hover:bg-[#163d24] transition-colors text-sm shadow-md"
            >
              {t("home.viewAll")} {arrow}
            </Link>
          </div>
        </div>
      </section>

      {/* ── BEAT MY INVOICE (Sourcing Desk) ──────────────────────────────── */}
      <section className="bg-white border-t border-gray-100 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Link
            href="/sourcing/new?tab=invoice"
            className="group flex flex-col sm:flex-row sm:items-center gap-4 rounded-2xl bg-[#1B4D2E] text-white px-6 py-5 hover:bg-[#163d24] transition-colors"
          >
            <div className="flex-1 min-w-0">
              <p className="text-lg font-bold">{t("home.invoice.title")}</p>
              <p className="text-sm text-white/80 mt-0.5">{t("home.invoice.desc")}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 self-start sm:self-center bg-white text-[#1B4D2E] text-sm font-bold px-5 py-2.5 rounded-full group-hover:bg-gray-100">
              {t("home.invoice.cta")} <ArrowRight size={15} className="rtl:rotate-180" />
            </span>
          </Link>
        </div>
      </section>

      {/* ── OUR CUSTOMERS ────────────────────────────────────────────────── */}
      <section className="bg-white border-t border-gray-100 py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10 text-center">
            <span className="inline-block text-[#1B4D2E] text-xs font-bold uppercase tracking-widest mb-2">
              {t("home.customers.kicker")}
            </span>
            <h2 className="text-3xl font-bold text-[#111111]">{t("home.customers.title")}</h2>
            <p className="text-gray-500 text-sm mt-3 max-w-xl mx-auto">{t("home.customers.desc")}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
            {CUSTOMER_LOGOS.map((c) => (
              <div
                key={c.name}
                className="group bg-white border border-gray-200 rounded-2xl aspect-[3/2] flex items-center justify-center p-6 hover:border-[#1B4D2E] hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={c.logo}
                  alt={c.name}
                  className="max-h-full max-w-full object-contain"
                  loading="lazy"
                />
              </div>
            ))}
            <div className="bg-[#F7F7F5] border border-dashed border-gray-300 rounded-2xl aspect-[3/2] flex flex-col items-center justify-center gap-0.5 hover:border-[#1B4D2E] transition-colors">
              <span className="text-[#1B4D2E] font-extrabold text-sm">{t("home.customers.many")}</span>
              <span className="text-gray-400 text-[10px] uppercase tracking-wider">{t("home.customers.more")}</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────────────────────── */}
      <section className="bg-[#1B4D2E] text-white py-16">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-3">{t("home.cta.title")}</h2>
          <p className="text-white/70 mb-8 text-base">{t("home.cta.desc")}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/products"
              className="inline-flex items-center justify-center gap-2 bg-white text-[#1B4D2E] font-semibold px-6 py-3 rounded-lg hover:bg-gray-100 transition-colors text-sm"
            >
              {t("home.cta.browse")} {arrow}
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center justify-center gap-2 border border-white/30 text-white font-medium px-6 py-3 rounded-lg hover:border-white hover:bg-white/10 transition-colors text-sm"
            >
              {t("home.cta.contact")}
            </Link>
          </div>
        </div>
      </section>

      {/* ── WHY MASS DISTRIBUTION ────────────────────────────────────────── */}
      <section className="bg-[#F7F7F5] border-t border-gray-100 py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10">
            <h2 className="text-2xl font-bold text-[#111111]">{t("home.md.title")}</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { icon: CheckCircle, title: t("home.md.horeca"),  desc: t("home.md.horecaDesc") },
              { icon: TrendingUp,  title: t("home.md.growth"),  desc: t("home.md.growthDesc") },
              { icon: Package,     title: t("home.md.brands", { n: totalCount }), desc: t("home.md.brandsDesc") },
              { icon: Truck,       title: t("home.md.fleet"),   desc: t("home.md.fleetDesc") },
              { icon: Users,       title: t("home.md.team"),    desc: t("home.md.teamDesc") },
              { icon: Star,        title: t("home.md.trusted"), desc: t("home.md.trustedDesc") },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="bg-white border border-gray-200 rounded-xl p-5 hover:border-[#1B4D2E] hover:shadow-sm transition-all">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 bg-[#1B4D2E]/10 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                    <Icon size={16} className="text-[#1B4D2E]" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm text-[#111111] leading-snug mb-2">{title}</h3>
                    <p className="text-gray-500 text-sm leading-relaxed">{desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
