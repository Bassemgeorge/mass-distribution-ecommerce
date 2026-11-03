"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { resetPasswordForEmail, verifyRecoveryCode } from "@/lib/auth";
import { AlertCircle, CheckCircle, Eye, EyeOff, Loader2 } from "lucide-react";

const RESEND_SECONDS = 60;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSub] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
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
    if (!em) { setError("Please enter your email address. / اكتب الإيميل."); return false; }
    setError(null);
    setSub(true);
    const { error: err } = await resetPasswordForEmail(em);
    setSub(false);
    if (err) {
      setError("Couldn't send the code, try again in a minute. / مقدرناش نبعت الكود، جرب كمان دقيقة.");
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
      setNotice("A new code was sent. Use the newest one. / بعتنالك كود جديد، استخدم آخر كود.");
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    const tok = code.replace(/\D/g, "");
    if (tok.length !== 6) { setError("Enter the 6-digit code. / اكتب الكود المكون من ٦ أرقام."); return; }
    if (password.length < 6) { setError("Password must be at least 6 characters. / كلمة السر لازم تكون ٦ حروف على الأقل."); return; }
    if (password !== confirmPassword) { setError("Passwords do not match. / كلمتين السر مش متطابقين."); return; }
    setError(null);
    setNotice(null);
    setSub(true);

    // Sign out any other account in this browser so the new password lands on the right one
    const { data: existing } = await supabase.auth.getSession();
    if (existing.session) await supabase.auth.signOut({ scope: "local" });

    const { session, error: err } = await verifyRecoveryCode(email.trim(), tok);
    if (err || !session) {
      setSub(false);
      setError("Code invalid or expired — tap Resend. / الكود غلط أو انتهى — دوس إعادة الإرسال.");
      return;
    }
    const { error: upErr } = await supabase.auth.updateUser({ password });
    if (upErr) {
      setSub(false);
      setError("Couldn't save the password. Please try again. / مقدرناش نحفظ كلمة السر، جرب تاني.");
      return;
    }
    await supabase.auth.signOut({ scope: "local" });
    router.replace("/account/login?reset=email");
  }

  const inp = "w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-[#1B4D2E] transition-colors bg-white";
  const btn = "w-full bg-[#1B4D2E] text-white font-semibold py-3 rounded-lg hover:bg-[#163d24] transition-colors text-sm flex items-center justify-center gap-2 disabled:opacity-60";

  return (
    <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="flex justify-center mb-8">
          <Link href="/">
            <Image src="/logo-color.png.png" alt="Mass Distribution" width={160} height={48} className="h-12 w-auto" />
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-8">
          <h1 className="text-xl font-bold text-[#111111] mb-1">Forgot Password</h1>
          <p className="text-gray-400 text-sm mb-5" dir="rtl">نسيت كلمة المرور</p>

          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2.5 mb-5">
              <AlertCircle size={15} className="flex-shrink-0" /> {error}
            </div>
          )}
          {notice && (
            <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-[#1B4D2E] text-sm rounded-lg px-3 py-2.5 mb-5">
              <CheckCircle size={15} className="flex-shrink-0" /> {notice}
            </div>
          )}

          {step === "email" ? (
            <form onSubmit={handleEmail} className="space-y-4">
              <p className="text-gray-500 text-sm">Enter your account email and we&apos;ll send you a 6-digit code.</p>
              <p className="text-gray-500 text-sm" dir="rtl">اكتب إيميلك وهنبعتلك كود من ٦ أرقام.</p>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1.5">Email · <span dir="rtl">الإيميل</span></label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inp} placeholder="ahmed@restaurant.eg" autoComplete="email" dir="ltr" />
              </div>
              <button type="submit" disabled={submitting} className={btn}>
                {submitting ? <><Loader2 size={15} className="animate-spin" /> Sending…</> : "Send code / ابعت الكود"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              <p className="text-gray-500 text-sm">
                If an account exists for <strong dir="ltr">{email.trim()}</strong>, a code is on its way.
              </p>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1.5">Code · <span dir="rtl">الكود</span></label>
                <input
                  type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                  value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  className={`${inp} text-center text-2xl tracking-[0.5em] font-semibold`} placeholder="••••••" dir="ltr"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1.5">New Password · <span dir="rtl">كلمة السر الجديدة</span></label>
                <div className="relative">
                  <input
                    type={showPw ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)}
                    className={`${inp} pr-10`} placeholder="Min. 6 characters" autoComplete="new-password"
                  />
                  <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1.5">Confirm New Password · <span dir="rtl">تأكيد كلمة السر</span></label>
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inp} placeholder="Repeat password" autoComplete="new-password" />
              </div>
              <button type="submit" disabled={submitting} className={btn}>
                {submitting ? <><Loader2 size={15} className="animate-spin" /> Saving…</> : "Save Password / حفظ كلمة السر"}
              </button>
              <button type="button" onClick={handleResend} disabled={cooldown > 0 || submitting} className="w-full text-sm font-medium text-[#1B4D2E] py-2 disabled:text-gray-400">
                {cooldown > 0 ? `Resend code in ${cooldown}s / إعادة الإرسال بعد ${cooldown} ث` : "Resend code / إعادة إرسال الكود"}
              </button>
            </form>
          )}

          <p className="text-center text-xs text-gray-400 mt-6">
            Remembered your password?{" "}
            <Link href="/account/login" className="text-[#1B4D2E] font-medium hover:underline">Sign In</Link>
          </p>
        </div>

        <p className="text-center text-xs text-gray-400 mt-6">
          <Link href="/" className="hover:text-[#1B4D2E] transition-colors">← Back to store</Link>
        </p>
      </div>
    </div>
  );
}
