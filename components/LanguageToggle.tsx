"use client";

import { useRouter } from "next/navigation";
import { useLanguage, type Lang } from "@/context/LanguageContext";

export default function LanguageToggle() {
  const { lang, setLang: setLangCtx, t } = useLanguage();
  const router = useRouter();
  // Client text switches instantly; the soft refresh re-renders server-rendered parts in the new language
  // without losing client state (cart, filters, form input) or the URL.
  function setLang(next: Lang) {
    if (next === lang) return;
    setLangCtx(next);
    router.refresh();
  }
  const base = "px-2 py-1 text-xs font-bold rounded-md transition-colors";
  return (
    <div className="flex items-center rounded-lg border border-white/25 p-0.5" role="group" aria-label={t("lang.toggleLabel")}>
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        className={`${base} ${lang === "en" ? "bg-white text-[#111111]" : "text-white/70 hover:text-white"}`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang("ar")}
        aria-pressed={lang === "ar"}
        lang="ar"
        className={`${base} ${lang === "ar" ? "bg-white text-[#111111]" : "text-white/70 hover:text-white"}`}
      >
        ع
      </button>
    </div>
  );
}
