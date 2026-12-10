"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { isSourcingStaffPath } from "@/lib/sourcing";
import { useLanguage } from "@/context/LanguageContext";
import { getMinOrderTotal } from "@/lib/orderRules";
import { formatAmount } from "@/lib/catalog-labels";

export default function Footer() {
  const pathname = usePathname();
  const { t, categoryLabel } = useLanguage();
  if (pathname.startsWith("/admin") || isSourcingStaffPath(pathname)) return null;

  return (
    <footer className="bg-[#111111] text-white mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div>
            <Link href="/" className="inline-flex mb-5">
              <Image
                src="/logo-green.png.png"
                alt="Mass Distribution"
                width={120}
                height={36}
                className="h-9 w-auto"
              />
            </Link>
            <p className="text-white/60 text-sm leading-relaxed">{t("footer.desc")}</p>
          </div>

          {/* Shop links */}
          <div>
            <h4 className="text-white font-semibold text-sm mb-4">{t("footer.shop")}</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/products" className="text-white/60 hover:text-white transition-colors">
                  {t("footer.allProducts")}
                </Link>
              </li>
              <li>
                <Link href="/products?category=Oil%20%26%20Ghee" className="text-white/60 hover:text-white transition-colors">
                  {categoryLabel("Oil & Ghee")}
                </Link>
              </li>
              <li>
                <Link href="/products?category=Pasta" className="text-white/60 hover:text-white transition-colors">
                  {categoryLabel("Pasta")}
                </Link>
              </li>
              <li>
                <Link href="/products?category=Beverages" className="text-white/60 hover:text-white transition-colors">
                  {categoryLabel("Beverages")}
                </Link>
              </li>
              <li>
                <Link href="/cart" className="text-white/60 hover:text-white transition-colors">
                  {t("nav.cart")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Policies */}
          <div>
            <h4 className="text-white font-semibold text-sm mb-4">{t("footer.policies")}</h4>
            <ul className="space-y-3 text-sm text-white/60">
              <li>
                <span className="block text-white/80 font-medium">{t("footer.privacy")}</span>
                <span className="text-xs text-white/45">{t("footer.privacyDesc")}</span>
              </li>
              <li>
                <span className="block text-white/80 font-medium">{t("footer.refund")}</span>
                <span className="text-xs text-white/45">{t("footer.refundDesc")}</span>
              </li>
              <li>
                <span className="block text-white/80 font-medium">{t("footer.shipping")}</span>
                <span className="text-xs text-white/45">{t("footer.shippingDesc", { amount: formatAmount(getMinOrderTotal()) })}</span>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-white font-semibold text-sm mb-4">{t("footer.contact")}</h4>
            <ul className="space-y-2.5 text-sm">
              <li className="text-white/60">
                {t("footer.mobile")}: <a href="tel:+201288895916" dir="ltr" className="hover:text-white transition-colors">+20 1288895916</a>
              </li>
              <li className="text-white/60">
                {t("footer.email")}: <a href="mailto:info@mass-dis.com" className="hover:text-white transition-colors">info@mass-dis.com</a>
              </li>
              <li className="text-white/60">{t("footer.address")}: {t("footer.addressValue")}</li>
              <li>
                <Link href="/contact" className="text-white/60 hover:text-white transition-colors">
                  {t("footer.inquiry")}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between text-xs gap-2">
          <p className="text-white/40">{t("footer.rights", { year: new Date().getFullYear() })}</p>
          <p className="text-white/40">{t("footer.tagline")}</p>
        </div>
      </div>
    </footer>
  );
}
