"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { resetPasswordForEmail, verifyRecoveryCode } from "@/lib/auth";
import { useLanguage } from "@/context/LanguageContext";
import type { MessageKey } from "@/locales/en";
import { AlertCircle, CheckCircle, Eye, EyeOff, Loader2 } from "lucide-react";

const RESEND_SECONDS = 60;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSub] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [notice, setNotice] = useState<MessageKey | null>(null);
  const [cooldown, setCooldown] = useState(0);

  function startCooldown() {
    setCooldown(RESEND_SECONDS);
    const id = window.setInterval(() => {
      setCooldown((c) => {
        if (c <= 1) { window.clearInterval(id); return 0; }
        return c - 1;
      });
    }, 1000);
  }

  async function sendCode() {
    const em = email.trim();
    if (!em) { setError("auth.err.enterEmail"); return false; }
    setError(null);
    setSub(true);
    const { error: err } = await resetPasswordForEmail(em);
    setSub(false);
    if (err) {
      setError("auth.err.sendFailed");
      return false;
    }
    startCooldown();
    return true;
  }

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault();
    if (await sendCode()) setStep("code");
  }

  async function handleResend() {
    if (await sendCode()) {
      setCode("");
      setNotice("auth.newCodeSent");
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    const tok = code.replace(/\D/g, "");
    if (tok.length < 6) { setError("auth.err.enterCode"); return; }
    if (password.length < 6) { setError("auth.err.pwShort"); return; }
    if (password !== confirmPassword) { setError("auth.err.pwMismatch"); return; }
    setError(null);
    setNotice(null);
    setSub(true);

    // Sign out any other account in this browser so the new password lands on the right one
    const { data: existing } = await supabase.auth.getSession();
    if (existing.session) await supabase.auth.signOut({ scope: "local" });

    const { session, error: err } = await verifyRecoveryCode(email.trim(), tok);
    if (err || !session) {
      setSub(false);
      setError("auth.err.codeInvalid");
      return;
    }
    const { error: upErr } = await supabase.auth.updateUser({ password });
    if (upErr) {
      setSub(false);
      setError("auth.err.saveFailed");
      return;
    }
    await supabase.auth.signOut({ scope: "local" });
    router.replace("/account/login?reset=email");
  }

  const inp = "w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-[#1B4D2E] transition-colors bg-white";
  const btn = "w-full bg-[#1B4D2E] text-white font-semibold py-3 rounded-lg hover:bg-[#163d24] transition-colors text-sm flex items-center justify-center gap-2 disabled:opacity-60";
  const lbl = "block text-xs font-medium text-gray-500 mb-1.5";

  return (
    <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="flex justify-center mb-8">
          <Link href="/">
            <Image src="/logo-color.png.png" alt="Mass Distribution" width={160} height={48} className="h-12 w-auto" />
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-8">
          <h1 className="text-xl font-bold text-[#111111] mb-5">{t("auth.forgotTitle")}</h1>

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

          {step === "email" ? (
            <form onSubmit={handleEmail} className="space-y-4">
              <p className="text-gray-500 text-sm">{t("auth.forgotIntro")}</p>
              <div>
                <label className={lbl}>{t("auth.emailShort")}</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inp} placeholder="ahmed@restaurant.eg" autoComplete="email" dir="ltr" />
              </div>
              <button type="submit" disabled={submitting} className={btn}>
                {submitting ? <><Loader2 size={15} className="animate-spin" /> {t("auth.sending")}</> : t("auth.sendCode")}
              </button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              <p className="text-gray-500 text-sm">
                {t("auth.codeSentA")} <strong dir="ltr">{email.trim()}</strong>{t("auth.codeSentB")}
              </p>
              <div>
                <label className={lbl}>{t("auth.code")}</label>
                <input
                  type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={8}
                  value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
                  className={`${inp} text-center text-2xl tracking-[0.35em] font-semibold`} placeholder="••••••••" dir="ltr"
                />
              </div>
              <div>
                <label className={lbl}>{t("auth.newPassword")}</label>
                <div className="relative">
                  <input
                    type={showPw ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)}
                    className={`${inp} pe-10`} placeholder={t("auth.passwordMin")} autoComplete="new-password"
                  />
                  <button type="button" onClick={() => setShowPw(!showPw)} aria-label={t("auth.showPassword")} className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <div>
                <label className={lbl}>{t("auth.confirmNewPassword")}</label>
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inp} placeholder={t("auth.repeatPassword")} autoComplete="new-password" />
              </div>
              <button type="submit" disabled={submitting} className={btn}>
                {submitting ? <><Loader2 size={15} className="animate-spin" /> {t("auth.saving")}</> : t("auth.savePassword")}
              </button>
              <button type="button" onClick={handleResend} disabled={cooldown > 0 || submitting} className="w-full text-sm font-medium text-[#1B4D2E] py-2 disabled:text-gray-400">
                {cooldown > 0 ? t("auth.resendIn", { n: cooldown }) : t("auth.resend")}
              </button>
            </form>
          )}

          <p className="text-center text-xs text-gray-400 mt-6">
            {t("auth.remembered")}{" "}
            <Link href="/account/login" className="text-[#1B4D2E] font-medium hover:underline">{t("auth.signIn")}</Link>
          </p>
        </div>

        <p className="text-center text-xs text-gray-400 mt-6">
          <Link href="/" className="hover:text-[#1B4D2E] transition-colors">
            <span className="inline-block rtl:rotate-180">←</span> {t("auth.backToStore")}
          </Link>
        </p>
      </div>
    </div>
  );
}
