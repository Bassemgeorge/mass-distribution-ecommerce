import { cookies, headers } from "next/headers";
import type { Lang } from "@/context/LanguageContext";

/** Language for this request: the "lang" cookie, else Arabic unless the browser prefers English. */
export async function getServerLang(): Promise<Lang> {
  const cookie = (await cookies()).get("lang")?.value;
  if (cookie === "en" || cookie === "ar") return cookie;
  const accept = ((await headers()).get("accept-language") ?? "").toLowerCase();
  const first = accept.split(",")[0]?.trim() ?? "";
  return first.startsWith("en") ? "en" : "ar";
}
