"use client";

import { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";

/**
 * Per-language product photos. `image_url` is the main photo; `image_url_ar` is an optional Arabic
 * pack shot. On the Arabic site the Arabic photo comes first, and the main photo is always next in
 * line, so an empty or broken Arabic photo falls back to the main one (then to the caller's extras).
 */
export function photoSources(
  lang: string,
  main: string | null | undefined,
  ar: string | null | undefined,
  extras: string[] = []
): string[] {
  const usable = (s: string | null | undefined): s is string => !!s && !s.includes("placeholder");
  const first = lang === "ar" && usable(ar) ? [ar] : [];
  const list = [...first, ...(usable(main) ? [main] : []), ...extras];
  return list.filter((s, i) => list.indexOf(s) === i);
}

/**
 * The first source that has not failed yet. Failures are remembered by URL, so switching language
 * re-orders the list without getting stuck on an index from the other language.
 */
export function usePhotoFallback(srcs: string[]) {
  const [failed, setFailed] = useState<string[]>([]);
  const src = srcs.find((s) => !failed.includes(s)) ?? null;
  const onError = () => {
    if (src) setFailed((f) => (f.includes(src) ? f : [...f, src]));
  };
  return { src, onError };
}

/** Current site language, for photoSources(). */
export function usePhotoLang() {
  return useLanguage().lang;
}
