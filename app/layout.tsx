import type { Metadata } from "next";
import "./globals.css";
import { CartProvider } from "@/lib/cartStore";
import { AuthProvider } from "@/context/AuthContext";
import { ActiveCompanyProvider } from "@/context/ActiveCompanyContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SiteAnalytics from "@/components/SiteAnalytics";
import AnalyticsBridge from "@/components/AnalyticsBridge";
import Script from "next/script";
import { IBM_Plex_Sans_Arabic, Space_Grotesk } from "next/font/google";
import { cookies } from "next/headers";
import { PromoProvider } from "@/context/PromoContext";
import AnnouncementBar from "@/components/promo/AnnouncementBar";
import { PROMO_BAR_COOKIE } from "@/lib/promo-types";
import { getLiveBundles } from "@/lib/promo";
import { LanguageProvider } from "@/context/LanguageContext";
import { getServerLang } from "@/lib/lang-server";
import { getCategoryNamesAr } from "@/lib/catalog";

const arabicFont = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-arabic",
  display: "swap",
});

// Countdown 2027 campaign: Latin headings and numbers
const groteskFont = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

// Google Analytics 4 is optional: it only loads when NEXT_PUBLIC_GA_ID is set.
const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

export const metadata: Metadata = {
  title: "Mass Distribution — HORECA Supplies Egypt",
  description:
    "B2B FMCG distribution for hotels, restaurants, and cafés across Egypt. 275 products from top brands.",
  keywords: "HORECA, Egypt, distribution, FMCG, wholesale, Mass Distribution",
  icons: {
    icon: "/logo-color.png.png",
    apple: "/logo-color.png.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [lang, categoriesAr, bundles, cookieStore] = await Promise.all([
    getServerLang(),
    getCategoryNamesAr(),
    getLiveBundles(),
    cookies(),
  ]);
  // The offer bar can be dismissed for the browser session (session cookie, so no flash on reload)
  const promoBarDismissed = cookieStore.get(PROMO_BAR_COOKIE)?.value === "0";
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className={`h-full ${arabicFont.variable} ${groteskFont.variable}`}>
      <body className="min-h-full flex flex-col bg-white text-[#111111] font-sans">
        <LanguageProvider initialLang={lang} categoriesAr={categoriesAr}>
        <PromoProvider bundles={bundles}>
        <AuthProvider>
          <ActiveCompanyProvider>
            <CartProvider>
              {!promoBarDismissed && <AnnouncementBar />}
              <Navbar />
              <main className="flex-1">{children}</main>
              <Footer />
            </CartProvider>
          </ActiveCompanyProvider>
        </AuthProvider>
        </PromoProvider>
        </LanguageProvider>
        <SiteAnalytics />
        <AnalyticsBridge />
        {GA_ID && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`} strategy="afterInteractive" />
            <Script id="ga-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
gtag('js', new Date());
var cfg = {};
// staff sourcing links carry a secret token in the query string; report the path only
if (/^\\/sourcing\\/(quote|approve)/.test(location.pathname)) { cfg.page_location = location.origin + location.pathname; }
gtag('config', ${JSON.stringify(GA_ID)}, cfg);`}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}
