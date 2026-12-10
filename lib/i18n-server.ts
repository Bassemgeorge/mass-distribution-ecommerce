/** Server-side translator for server components, using the request's language cookie. */
import en, { type MessageKey } from "@/locales/en";
import ar from "@/locales/ar";
import { getServerLang } from "./lang-server";

export async function getServerT() {
  const lang = await getServerLang();
  const dict = lang === "ar" ? ar : en;
  const t = (key: MessageKey, vars?: Record<string, string | number>) => {
    let s: string = dict[key] ?? en[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  };
  return { lang, t };
}
