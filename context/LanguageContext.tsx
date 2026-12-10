"use client";

import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from "react";
import en, { MessageKey } from "@/locales/en";
import ar from "@/locales/ar";

export type Lang = "en" | "ar";
export const LANG_COOKIE = "lang";

const DICTS = { en, ar };
const EMPTY: Record<string, string> = {};

interface LanguageContextType {
  lang: Lang;
  dir: "ltr" | "rtl";
  setLang: (lang: Lang) => void;
  /** Translate a key; {name} placeholders are filled from vars. */
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
  /** Pick the value for the current language, falling back to the other one if empty. */
  pick: (enValue: string | null | undefined, arValue: string | null | undefined) => string;
  /** Category label: categories.name_ar in Arabic (when set), categories.name in English. */
  categoryLabel: (name: string) => string;
}

const LanguageContext = createContext<LanguageContextType | null>(null);

export function LanguageProvider({
  initialLang,
  categoriesAr = EMPTY,
  children,
}: {
  initialLang: Lang;
  categoriesAr?: Record<string, string>;
  children: ReactNode;
}) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  // Switching is client-side only: no navigation, so the cart, page and filters stay as they are.
  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
    document.documentElement.dir = next === "ar" ? "rtl" : "ltr";
  }, []);

  const value = useMemo<LanguageContextType>(() => {
    const dict = DICTS[lang];
    return {
      lang,
      dir: lang === "ar" ? "rtl" : "ltr",
      setLang,
      t: (key, vars) => {
        let s: string = dict[key] ?? en[key] ?? key;
        if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
        return s;
      },
      pick: (enValue, arValue) => {
        const primary = lang === "ar" ? arValue : enValue;
        const fallback = lang === "ar" ? enValue : arValue;
        return (primary?.trim() ? primary : fallback) ?? "";
      },
      categoryLabel: (name) => (lang === "ar" ? categoriesAr[name] ?? name : name),
    };
  }, [lang, setLang, categoriesAr]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}
