"use client";

import Link from "next/link";
import Image from "next/image";
import { useCart } from "@/lib/cartStore";
import { useAuth } from "@/context/AuthContext";
import { ShoppingCart, Menu, X, User, LayoutDashboard, ClipboardList, LogOut, ChevronDown, PackageSearch, Search } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useActiveCompany } from "@/context/ActiveCompanyContext";
import CompanySwitcher from "@/components/CompanySwitcher";
import { displayEmail } from "@/lib/identity";
import { isSourcingStaffPath } from "@/lib/sourcing";
import LanguageToggle from "@/components/LanguageToggle";
import { useLanguage } from "@/context/LanguageContext";
import { usePromo } from "@/context/PromoContext";
import { OFFERS_PATH } from "@/lib/promo-types";

export default function Navbar() {
  const { count } = useCart();
  const { t } = useLanguage();
  const { live: promoLive } = usePromo();
  const { user, signOut } = useAuth();
  const { activeCompany, companies } = useActiveCompany();
  const visibleEmail = displayEmail(user?.email);
  const accountLabel = activeCompany?.business_name ?? visibleEmail?.split("@")[0] ?? activeCompany?.login_phone ?? t("nav.myAccount");
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  
  async function handleSignOut() {
    setDropdownOpen(false);
    setOpen(false);
    await signOut();
    router.push("/");
  }
  
  if (pathname.startsWith("/admin") || isSourcingStaffPath(pathname)) return null;

  const links: { href: string; label: string; dot?: boolean }[] = [
    { href: "/", label: t("nav.home") },
    { href: "/products", label: t("nav.products") },
    // Countdown 2027: only while bundles are live, with a small green dot
    ...(promoLive ? [{ href: OFFERS_PATH, label: t("nav.offers"), dot: true }] : []),
    { href: "/about", label: t("nav.about") },
    { href: "/contact", label: t("nav.contact") },
  ];

  return (
    <header className="sticky top-0 z-50 bg-[#111111] border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
        {/* Logo */}
        <Link href="/" className="flex items-center shrink-0">
          <Image
            src="/logo-green.png.png"
            alt="Mass Distribution"
            width={260}
            height={95}
            className="h-12 w-auto object-contain"
            priority
            quality={100}
            sizes="260px"
          />
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-5 lg:gap-8">
          {links.map(({ href, label, dot }) => (
            <Link key={href} href={href} className="relative inline-flex items-center gap-1.5 text-white/70 hover:text-white text-sm font-medium transition-colors">
              {label}
              {dot && <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#3AE18B]" />}
            </Link>
          ))}
        </nav>

        {/* Right side */}
        <div className="flex items-center gap-3">
          <Link
            href="/sourcing/new"
            className="hidden md:inline-flex items-center gap-1.5 border border-white/25 text-white/85 hover:text-white hover:border-white/60 text-xs font-semibold px-3 py-2 rounded-lg transition-colors"
          >
            <PackageSearch size={14} />
            {t("nav.cantFind")}
          </Link>
          <LanguageToggle />
          <Link href="/cart" aria-label={t("nav.cart")} className="relative p-2 text-white/70 hover:text-white transition-colors">
            <ShoppingCart size={20} />
            {count > 0 && (
              <span
                className="absolute -top-0.5 -end-0.5 bg-[#1B4D2E] text-white font-bold rounded-full flex items-center justify-center"
                style={{ width: 18, height: 18, fontSize: 10 }}
              >
                {count > 9 ? "9+" : count}
              </span>
            )}
          </Link>

          {user ? (
            /* Auth dropdown */
            <div className="hidden sm:block relative" ref={dropdownRef}>
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                title={accountLabel}
                className="flex items-center gap-2 bg-[#1B4D2E] text-white text-sm font-medium px-3 py-2 rounded-lg hover:bg-[#163d24] transition-colors"
              >
                <User size={15} />
                {/* Below lg the header has no room for the name: icon only (name kept for screen readers) */}
                <span className="sr-only lg:not-sr-only lg:max-w-[160px] lg:truncate" dir="auto">{accountLabel}</span>
                <ChevronDown size={13} className={`transition-transform ${dropdownOpen ? "rotate-180" : ""}`} />
              </button>

              {dropdownOpen && (
                <div className="absolute end-0 mt-2 w-64 bg-white rounded-xl border border-gray-200 shadow-lg py-1.5 overflow-hidden">
                  <div className="px-3 py-2 border-b border-gray-100 mb-1 space-y-2">
                    <div>
                      <p className="text-xs font-semibold text-[#111111] truncate" dir="auto">{activeCompany?.business_name ?? t("nav.myAccount")}</p>
                      <p className="text-xs text-gray-400 truncate">{visibleEmail ?? activeCompany?.login_phone ?? ""}</p>
                    </div>
                    <CompanySwitcher />
                  </div>
                  <Link href="/account/dashboard" onClick={() => setDropdownOpen(false)} className="flex items-center gap-2.5 px-3 py-2 text-sm text-[#111111] hover:bg-gray-50 transition-colors">
                    <LayoutDashboard size={14} className="text-[#1B4D2E]" /> {t("nav.dashboard")}
                  </Link>
                  <Link href="/account/orders" onClick={() => setDropdownOpen(false)} className="flex items-center gap-2.5 px-3 py-2 text-sm text-[#111111] hover:bg-gray-50 transition-colors">
                    <ClipboardList size={14} className="text-[#1B4D2E]" /> {t("nav.myOrders")}
                  </Link>
                  <Link href="/account/requests" onClick={() => setDropdownOpen(false)} className="flex items-center gap-2.5 px-3 py-2 text-sm text-[#111111] hover:bg-gray-50 transition-colors">
                    <PackageSearch size={14} className="text-[#1B4D2E]" /> {t("nav.myRequests")}
                  </Link>
                  <Link href="/sourcing/new" onClick={() => setDropdownOpen(false)} className="flex items-center gap-2.5 px-3 py-2 text-sm text-[#111111] hover:bg-gray-50 transition-colors">
                    <Search size={14} className="text-[#1B4D2E]" /> {t("nav.cantFind")}
                  </Link>
                  <div className="border-t border-gray-100 mt-1 pt-1">
                    <button onClick={handleSignOut} className="flex items-center gap-2.5 px-3 py-2 text-sm text-red-600 hover:bg-red-50 w-full text-start transition-colors">
                      <LogOut size={14} /> {t("nav.signOut")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/account/login"
              className="hidden sm:inline-flex items-center gap-1.5 bg-[#1B4D2E] text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-[#163d24] transition-colors"
            >
              {t("nav.signIn")}
            </Link>
          )}

          <button
            className="md:hidden text-white/70 hover:text-white p-2 transition-colors"
            onClick={() => setOpen(!open)}
            aria-label={t("nav.toggleMenu")}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="md:hidden bg-[#111111] border-t border-white/10 px-4 py-4 flex flex-col gap-1">
          {links.map(({ href, label, dot }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className="text-white/70 hover:text-white font-medium py-2.5 border-b border-white/10 transition-colors flex items-center gap-2"
            >
              {label}
              {dot && <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#3AE18B]" />}
            </Link>
          ))}

          <Link
            href="/sourcing/new"
            onClick={() => setOpen(false)}
            className="text-white font-semibold py-2.5 border-b border-white/10 transition-colors flex items-center gap-2"
          >
            <PackageSearch size={14} /> {t("nav.cantFind")}
          </Link>

          {user ? (
            <>
              {companies.length > 1 && (
                <div className="py-2.5 border-b border-white/10">
                  <CompanySwitcher dark />
                </div>
              )}
              <Link href="/account/dashboard" onClick={() => setOpen(false)} className="text-white/70 hover:text-white font-medium py-2.5 border-b border-white/10 transition-colors flex items-center gap-2">
                <LayoutDashboard size={14} /> {t("nav.dashboard")}
              </Link>
              <Link href="/account/orders" onClick={() => setOpen(false)} className="text-white/70 hover:text-white font-medium py-2.5 border-b border-white/10 transition-colors flex items-center gap-2">
                <ClipboardList size={14} /> {t("nav.myOrders")}
              </Link>
              <Link href="/account/requests" onClick={() => setOpen(false)} className="text-white/70 hover:text-white font-medium py-2.5 border-b border-white/10 transition-colors flex items-center gap-2">
                <PackageSearch size={14} /> {t("nav.myRequests")}
              </Link>
              <button onClick={handleSignOut} className="text-red-400 hover:text-red-300 font-medium py-2.5 text-start flex items-center gap-2 transition-colors">
                <LogOut size={14} /> {t("nav.signOut")}
              </button>
            </>
          ) : (
            <Link href="/account/login" onClick={() => setOpen(false)} className="text-white/70 hover:text-white font-medium py-2.5 transition-colors">
              {t("nav.signIn")}
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
