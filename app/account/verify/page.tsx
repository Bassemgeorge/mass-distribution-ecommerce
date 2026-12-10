"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { verifySignupCode, resendSignupCode } from "@/lib/auth";
import { useLanguage } from "@/context/LanguageContext";
import type { MessageKey } from "@/locales/en";
import { AlertCircle, CheckCircle, Loader2 } from "lucide-react";

const RESEND_SECONDS = 60;

export default function VerifyEmailPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [email, setEmail] = useState(() =>
    typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("email") ?? ""
  );
  const [code, setCode] = useState("");
  const [submitting, setSub] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [notice, setNotice] = useState<MessageKey | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    const em = email.trim();
    const tok = code.replace(/\D/g, "");
    if (!em) { setError("auth.err.enterEmail"); return; }
    if (tok.length < 6) { setError("auth.err.enterCode"); return; }
    setError(null);
    setNotice(null);
    setSub(true);
    const { session, error: err } = await verifySignupCode(em, tok);
    if (err || !session) {
      setSub(false);
      setError("auth.err.codeInvalid");
      return;
    }
    router.replace("/account/dashboard");
  }

  async function handleResend() {
    const em = email.trim();
    if (!em) { setError("auth.err.enterEmail"); return; }
    setError(null);
    setCooldown(RESEND_SECONDS);
    const { error: err } = await resendSignupCode(em);
    if (err) {
      setError("auth.err.sendFailed");
    } else {
      setNotice("auth.newCodeSentEmail");
      setCode("");
    }
  }

  const inp = "w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-[#1B4D2E] transition-colors bg-white";

  return (
    <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="flex justify-center mb-8">
          <Link href="/">
            <Image src="/logo-color.png.png" alt="Mass Distribution" width={160} height={48} className="h-12 w-auto" />
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-8">
          <h1 className="text-xl font-bold text-[#111111] mb-4">{t("auth.verifyTitle")}</h1>
          <p className="text-gray-500 text-sm mb-5">{t("auth.verifyIntro")}</p>

          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2.5 mb-5">
              <AlertCircle size={15} className="flex-shrink-0" /> {t(error)}
            </div>
          )}
          {notice && (
            <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-[#1B4D2E] text-sm rounded-lg px-3 py-2.5 mb-5">
              <CheckCircle size={15} className="flex-shrink-0" /> {t(notice)}
            </div>
          )}

          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">{t("auth.emailShort")}</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inp} autoComplete="email" dir="ltr" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">{t("auth.code")}</label>
              <input
                type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={8}
                value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
                className={`${inp} text-center text-2xl tracking-[0.35em] font-semibold`} placeholder="••••••••" dir="ltr"
              />
            </div>
            <button
              type="submit" disabled={submitting}
              className="w-full bg-[#1B4D2E] text-white font-semibold py-3 rounded-lg hover:bg-[#163d24] transition-colors text-sm flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting ? <><Loader2 size={15} className="animate-spin" /> {t("auth.checking")}</> : t("auth.confirm")}
            </button>
          </form>

          <button
            type="button" onClick={handleResend} disabled={cooldown > 0}
            className="w-full mt-3 text-sm font-medium text-[#1B4D2E] py-2 disabled:text-gray-400"
          >
            {cooldown > 0 ? t("auth.resendIn", { n: cooldown }) : t("auth.resend")}
          </button>
        </div>

        <p className="text-center text-xs text-gray-400 mt-6">
          <Link href="/account/login" className="hover:text-[#1B4D2E] transition-colors">
            <span className="inline-block rtl:rotate-180">←</span> {t("auth.backToSignIn")}
          </Link>
        </p>
      </div>
    </div>
  );
}
