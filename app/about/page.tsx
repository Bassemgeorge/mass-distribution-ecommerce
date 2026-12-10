"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Target, Eye, TrendingUp, Users, Truck, BarChart2, Zap } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import type { MessageKey } from "@/locales/en";

// ── Animated counter hook ─────────────────────────────────────────────────────
function useCountUp(target: number, duration = 2000, start = false) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!start) return;
    let startTime: number | null = null;
    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(ease * target));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [start, target, duration]);
  return count;
}

// ── Intersection observer hook ────────────────────────────────────────────────
function useInView(threshold = 0.2) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setInView(true); }, { threshold });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, inView };
}

// ── Brand partners ────────────────────────────────────────────────────────────
const BRAND_PARTNERS = [
  { name: "Wadi Food", logo: "/brand-logos/wadi-food.png" },
  { name: "Juhayna",   logo: "/brand-logos/juhayna.png"   },
  { name: "Heinz",     logo: "/brand-logos/heinz.png"     },
  { name: "Knorr",     logo: "/brand-logos/knorr.png"     },
  { name: "Pepsi",     logo: "/brand-logos/pepsi.png"     },
  { name: "Savola",    logo: "/brand-logos/savola.png"    },
  { name: "Unilever",  logo: "/brand-logos/unilever.png"  },
  { name: "Nestlé",    logo: "/brand-logos/nestle.png"    },
  { name: "Sunshine",  logo: "/brand-logos/sunshine.svg"  },
  { name: "DaVinci",   logo: "/brand-logos/davinci.png"   },
  { name: "El Doha",   logo: "/brand-logos/eldoha.svg"    },
  { name: "AddMe",     logo: "/brand-logos/addme.png"     },
  { name: "Lipton",    logo: "/brand-logos/lipton.png"    },
];

// ── Stat counter card ─────────────────────────────────────────────────────────
function StatCard({ value, suffix = "", label, started }: {
  value: number; suffix?: string; label: string; started: boolean;
}) {
  const count = useCountUp(value, 2000, started);
  return (
     
    <div className="stat-card flex flex-col items-center gap-1 px-4 py-6 rounded-2xl border border-white/10 hover:border-green-400/50 transition-all duration-300 hover:scale-105 hover:bg-white/5 cursor-default">
      <p className="font-black text-white leading-none" style={{ fontSize: 48 }}>
        {count}{suffix}
      </p>
      <p className="text-green-400 text-xs font-bold uppercase tracking-widest">{label}</p>
    </div>
  );
}

// ── 3D tilt card ──────────────────────────────────────────────────────────────
function TiltCard({
  children,
  className = "",
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}){
  const ref = useRef<HTMLDivElement>(null);
  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const { left, top, width, height } = el.getBoundingClientRect();
    const x = (e.clientX - left) / width - 0.5;
    const y = (e.clientY - top) / height - 0.5;
    el.style.transform = `perspective(600px) rotateY(${x * 12}deg) rotateX(${-y * 12}deg) scale(1.03)`;
  };
  const handleLeave = () => {
    if (ref.current) ref.current.style.transform = "perspective(600px) rotateY(0deg) rotateX(0deg) scale(1)";
  };
 return (
  <div
    ref={ref}
    className={className}
    style={style}
    onMouseMove={handleMove}
    onMouseLeave={handleLeave}
  >
    {children}
  </div>
);
}

// ── Main page ─────────────────────────────────────────────────────────────────
const STEPS: { title: MessageKey; desc: MessageKey }[] = [
  { title: "about.step1", desc: "about.step1Desc" },
  { title: "about.step2", desc: "about.step2Desc" },
  { title: "about.step3", desc: "about.step3Desc" },
  { title: "about.step4", desc: "about.step4Desc" },
];

export default function AboutPage() {
  const { t } = useLanguage();

  const { ref: statsRef, inView: statsInView } = useInView(0.3);
  const [activeStep, setActiveStep] = useState(0);
  const { ref: fadeRef1, inView: fade1 } = useInView(0.1);
  const { ref: fadeRef2, inView: fade2 } = useInView(0.1);
  const { ref: fadeRef3, inView: fade3 } = useInView(0.1);

  // auto-cycle steps
  useEffect(() => {
    const t = setInterval(() => setActiveStep(p => (p + 1) % 4), 2500);
    return () => clearInterval(t);
  }, []);

  return (
    <>
    
      <style>{`
        @keyframes brand-scroll {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .brand-scroll-track { animation: brand-scroll 28s linear infinite; }
        .brand-scroll-track:hover { animation-play-state: paused; }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(40px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .fade-up { animation: fadeUp 0.7s ease forwards; }

        @keyframes shimmer {
          0%   { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        .shimmer-text {
          background: linear-gradient(90deg, #fff 0%, #4ade80 40%, #fff 60%, #4ade80 100%);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: shimmer 4s linear infinite;
        }

        @keyframes pulse-ring {
          0%   { transform: scale(1);   opacity: 0.6; }
          100% { transform: scale(1.6); opacity: 0; }
        }
        .pulse-ring::after {
          content: '';
          position: absolute;
          inset: 0;
          border-radius: 9999px;
          border: 2px solid #4ade80;
          animation: pulse-ring 1.8s ease-out infinite;
        }

        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50%       { transform: translateY(-8px); }
        }
        .float { animation: float 3s ease-in-out infinite; }

        .step-bar {
          transition: width 2.5s linear;
        }
      `}</style>

      {/* ── HERO — parallax feel + shimmer headline ───────────────────────── */}
      <section className="relative bg-[#0d2b1a] text-white py-28 overflow-hidden">
        {/* background grid */}
        <div className="absolute inset-0 opacity-10"
          style={{ backgroundImage: "linear-gradient(#4ade8022 1px, transparent 1px), linear-gradient(90deg, #4ade8022 1px, transparent 1px)", backgroundSize: "40px 40px" }} />

        {/* floating blobs */}
        <div className="absolute top-10 right-20 w-72 h-72 bg-green-500/10 rounded-full blur-3xl float" />
        <div className="absolute bottom-0 left-10 w-56 h-56 bg-green-700/15 rounded-full blur-2xl float" style={{ animationDelay: "1.5s" }} />

        <div className="relative max-w-4xl mx-auto px-4 text-center">
          <span className="inline-block text-green-300 text-xs font-bold uppercase tracking-widest mb-6 border border-green-400/40 px-4 py-1.5 rounded-full backdrop-blur-sm bg-green-900/20">
            {t("about.kicker")}
          </span>
          <h1 className="text-5xl md:text-7xl font-black uppercase tracking-tight mb-6 leading-none">
            <span className="shimmer-text">{t("about.title1")}</span>
            <br />
            <span className="text-white">{t("about.title2")}</span>
          </h1>
          <p className="text-gray-300 text-lg leading-relaxed max-w-2xl mx-auto">
            {t("about.intro")}
          </p>
          {/* scroll hint */}
          <div className="mt-12 flex justify-center">
            <div className="relative w-8 h-12 border-2 border-white/20 rounded-full flex items-start justify-center pt-2">
              <div className="w-1.5 h-3 bg-green-400 rounded-full" style={{ animation: "float 1.5s ease-in-out infinite" }} />
            </div>
          </div>
        </div>
      </section>

      {/* ── ANIMATED STATS ───────────────────────────────────────────────── */}
      <section ref={statsRef} className="bg-[#1B4D2E] py-16">
        <div className="max-w-5xl mx-auto px-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard value={2017} suffix=""  label={t("about.stat.founded")}     started={statsInView} />
          <StatCard value={800}  suffix="+" label={t("about.stat.customers")}   started={statsInView} />
          <StatCard value={4000} suffix="+" label={t("about.stat.touchpoints")} started={statsInView} />
          <StatCard value={35}   suffix="+" label={t("about.stat.trucks")}      started={statsInView} />
        </div>
      </section>

      {/* ── VISION & MISSION — 3D tilt cards ─────────────────────────────── */}
      <section
        ref={fadeRef1}
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20"
        style={{ opacity: fade1 ? 1 : 0, transform: fade1 ? "none" : "translateY(40px)", transition: "all 0.8s ease" }}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <TiltCard className="bg-[#1B4D2E] text-white rounded-2xl p-8 cursor-default">
            <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center mb-5 relative pulse-ring">
              <Eye size={22} className="text-white relative z-10" />
            </div>
            <h2 className="text-2xl font-black uppercase tracking-tight mb-4">{t("about.vision")}</h2>
            <p className="text-gray-300 leading-relaxed">
              {t("about.visionA")} <strong className="text-white">{t("about.visionStrong")}</strong> {t("about.visionB")}
            </p>
          </TiltCard>

          <TiltCard className="bg-gray-50 border border-gray-100 rounded-2xl p-8 cursor-default">
            <div className="w-12 h-12 bg-[#1B4D2E] rounded-xl flex items-center justify-center mb-5">
              <Target size={22} className="text-white" />
            </div>
            <h2 className="text-2xl font-black uppercase tracking-tight mb-4">{t("about.mission")}</h2>
            <p className="text-gray-700 leading-relaxed">
              {t("about.missionA")} <strong className="text-black">{t("about.missionStrong")}</strong> {t("about.missionB")}
            </p>
          </TiltCard>
        </div>
      </section>

      {/* ── INTERACTIVE FOUR-STEP TIMELINE ───────────────────────────────── */}
      <section className="bg-[#0d2b1a] py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-black uppercase tracking-tight text-center text-white mb-14">{t("about.approach")}</h2>

          {/* step selector */}
          <div className="flex gap-3 mb-10 justify-center flex-wrap">
            {STEPS.map((s, i) => (
              <button
                key={i}
                onClick={() => setActiveStep(i)}
                className={`px-5 py-2.5 rounded-full text-sm font-bold uppercase tracking-wide transition-all duration-300 ${
                  activeStep === i
                    ? "bg-green-400 text-[#0d2b1a] scale-105 shadow-lg shadow-green-400/30"
                    : "border border-white/20 text-white/50 hover:border-green-400/50 hover:text-white"
                }`}
              >
                <span dir="ltr">0{i + 1}</span> {t(s.title)}
              </button>
            ))}
          </div>

          {/* active step detail */}
          <div className="relative border border-green-400/20 rounded-2xl p-8 bg-white/5 backdrop-blur-sm overflow-hidden"
            style={{ minHeight: 180 }}>
            {/* progress bar */}
            <div className="absolute top-0 start-0 h-1 bg-green-400/20 w-full">
              <div key={activeStep} className="h-full bg-green-400 step-bar" style={{ width: "100%" }} />
            </div>

            {STEPS.map((item, i) => (
              activeStep === i && (
                <div key={i} className="fade-up">
                  <div className="flex items-center gap-4 mb-4">
                    <span className="text-6xl font-black text-green-400/20 leading-none">0{i + 1}</span>
                    <div>
                      <h3 className="text-2xl font-black text-white uppercase">{t(item.title)}</h3>
                    </div>
                  </div>
                  <p className="text-gray-300 leading-relaxed text-base">{t(item.desc)}</p>
                </div>
              )
            ))}
          </div>
        </div>
      </section>

      {/* ── CORE SERVICES — hover lift cards ─────────────────────────────── */}
      <section
        ref={fadeRef2}
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20"
        style={{ opacity: fade2 ? 1 : 0, transform: fade2 ? "none" : "translateY(40px)", transition: "all 0.8s ease 0.1s" }}
      >
        <h2 className="text-3xl font-black uppercase tracking-tight text-center mb-12">{t("about.services")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {([
            { icon: Truck,      title: "about.svc1", desc: "about.svc1Desc" },
            { icon: BarChart2,  title: "about.svc2", desc: "about.svc2Desc" },
            { icon: TrendingUp, title: "about.svc3", desc: "about.svc3Desc" },
            { icon: Target,     title: "about.svc4", desc: "about.svc4Desc" },
          ] as const).map(({ icon: Icon, title, desc }, i) => (
            <div
              key={title}
              className="group bg-white border border-gray-100 rounded-2xl p-6 hover:border-[#1B4D2E] hover:shadow-2xl hover:-translate-y-2 transition-all duration-300 cursor-default"
              style={{ transitionDelay: `${i * 60}ms` }}
            >
              <div className="w-11 h-11 bg-[#1B4D2E] rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300">
                <Icon size={20} className="text-white" />
              </div>
              <h3 className="font-black text-sm uppercase tracking-wide mb-3">{t(title)}</h3>
              <p className="text-gray-500 text-sm leading-relaxed">{t(desc)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── OPERATIONAL STRENGTH — glassmorphism ─────────────────────────── */}
      <section className="relative bg-[#0d2b1a] text-white py-20 overflow-hidden">
        <div className="absolute inset-0 opacity-10"
          style={{ backgroundImage: "linear-gradient(#4ade8022 1px, transparent 1px), linear-gradient(90deg, #4ade8022 1px, transparent 1px)", backgroundSize: "40px 40px" }} />
        <div className="absolute top-0 end-0 w-96 h-96 bg-green-500/10 rounded-full blur-3xl" />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-black uppercase tracking-tight text-center mb-12">{t("about.ops")}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {([
              { icon: Users, value: "17", suffix: t("about.ops1Suffix"), label: "about.ops1", desc: "about.ops1Desc" },
              { icon: Truck, value: "6",  suffix: t("about.ops2Suffix"), label: "about.ops2", desc: "about.ops2Desc" },
              { icon: Zap,   value: "35", suffix: "+",                   label: "about.ops3", desc: "about.ops3Desc" },
            ] as const).map(({ icon: Icon, value, suffix, label, desc }) => (
              <TiltCard
                key={label}
                className="rounded-2xl p-6 cursor-default"
                style={{
                  background: "rgba(255,255,255,0.05)",
                  backdropFilter: "blur(12px)",
                  border: "1px solid rgba(74,222,128,0.15)",
                } as React.CSSProperties}
              >
                <div className="w-11 h-11 bg-green-400/10 border border-green-400/20 rounded-xl flex items-center justify-center mb-4">
                  <Icon size={20} className="text-green-400" />
                </div>
                <p className="font-black text-green-400 leading-none" style={{ fontSize: 44 }}>
                  {value}<span className="text-2xl">{suffix}</span>
                </p>
                <p className="font-black text-sm uppercase tracking-wide mt-2 mb-3 text-white">{t(label)}</p>
                <p className="text-gray-400 text-sm leading-relaxed">{t(desc)}</p>
              </TiltCard>
            ))}
          </div>
        </div>
      </section>

      {/* ── BRAND PARTNERS — scrolling ────────────────────────────────────── */}
      <section className="border-t border-b border-gray-100 py-10" style={{ background: "#F8F8F6" }}>
        <div className="max-w-7xl mx-auto px-4 mb-7 text-center">
          <h2 className="text-2xl font-black uppercase tracking-tight text-[#111111]">{t("about.partners")}</h2>
        </div>
        <div className="overflow-hidden" dir="ltr">
          <div className="flex gap-4 w-max brand-scroll-track px-4">
            {[...BRAND_PARTNERS, ...BRAND_PARTNERS].map((b, i) => (
              <div key={i} className="flex items-center justify-center rounded-xl bg-white border border-gray-200 hover:border-[#1B4D2E] hover:shadow-md hover:scale-105 transition-all shrink-0 px-4" style={{ width: 180, height: 80 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.logo} alt={b.name} style={{ maxHeight: 50, maxWidth: 140, objectFit: "contain" }} loading="lazy" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── COMPETITIVE ADVANTAGES — fade-in grid ────────────────────────── */}
      <section
        ref={fadeRef3}
        className="bg-gray-50 py-20"
        style={{ opacity: fade3 ? 1 : 0, transform: fade3 ? "none" : "translateY(40px)", transition: "all 0.8s ease" }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-black uppercase tracking-tight text-center mb-12">{t("about.advantages")}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {([
              { title: "about.adv1", desc: "about.adv1Desc" },
              { title: "about.adv2", desc: "about.adv2Desc" },
              { title: "about.adv3", desc: "about.adv3Desc" },
              { title: "about.adv4", desc: "about.adv4Desc" },
              { title: "about.adv5", desc: "about.adv5Desc" },
              { title: "about.adv6", desc: "about.adv6Desc" },
            ] as const).map(({ title, desc }, i) => (
              <div
                key={title}
                className="group bg-white border border-gray-100 rounded-2xl p-6 hover:border-[#1B4D2E] hover:shadow-lg hover:-translate-y-1 transition-all duration-300"
                style={{ transitionDelay: `${i * 80}ms` }}
              >
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full bg-[#1B4D2E] mt-2 shrink-0 group-hover:scale-150 transition-transform duration-300" />
                  <div>
                    <h3 className="font-black text-sm uppercase tracking-wide mb-2">{t(title)}</h3>
                    <p className="text-gray-500 text-sm leading-relaxed">{t(desc)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA — animated gradient background ───────────────────────────── */}
      <section className="relative text-white py-24 overflow-hidden" style={{ background: "#0d2b1a" }}>
        <div className="absolute inset-0 opacity-20"
          style={{ backgroundImage: "linear-gradient(#4ade8033 1px, transparent 1px), linear-gradient(90deg, #4ade8033 1px, transparent 1px)", backgroundSize: "40px 40px" }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-150 h-75 bg-green-500/15 rounded-full blur-3xl float" />

        <div className="relative max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-4xl md:text-6xl font-black uppercase tracking-tight mb-3 leading-none">
            {t("about.cta1")}
            <br />
            <span className="shimmer-text">{t("about.cta2")}</span>
          </h2>
          <p className="text-gray-400 mb-10">{t("about.ctaSub")}</p>
          <Link
            href="/contact"
            className="group inline-flex items-center gap-3 bg-green-400 text-[#0d2b1a] font-black uppercase tracking-wide px-10 py-4 rounded-xl hover:bg-white transition-colors text-base shadow-xl shadow-green-400/20"
          >
            {t("about.ctaBtn")}
            <ArrowRight size={20} className="rtl:rotate-180 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform" />
          </Link>
        </div>
      </section>
    </>
  );
}
