"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { verifySignupCode, resendSignupCode } from "@/lib/auth";
import { AlertCircle, CheckCircle, Loader2 } from "lucide-react";

const RESEND_SECONDS = 60;

export default function VerifyEmailPage() {
  const router = useRouter();
  const [email, setEmail] = useState(() =>
    typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("email") ?? ""
  );
  const [code, setCode] = useState("");
  const [submitting, setSub] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    const em = email.trim();
    const tok = code.replace(/\D/g, "");
    if (!em) { setError("Please enter your email. / اكتب الإيميل."); return; }
    if (tok.length < 6) { setError("Enter the code from the email. / اكتب الكود اللي في الإيميل."); return; }
    setError(null);
    setNotice(null);
    setSub(true);
    const { session, error: err } = await verifySignupCode(em, tok);
    if (err || !session) {
      setSub(false);
      setError("Code invalid or expired — tap Resend. / الكود غلط أو انتهى — دوس إعادة الإرسال.");
      return;
    }
    router.replace("/account/dashboard");
  }

  async function handleResend() {
    const em = email.trim();
    if (!em) { setError("Please enter your email. / اكتب الإيميل."); return; }
    setError(null);
    setCooldown(RESEND_SECONDS);
    const { error: err } = await resendSignupCode(em);
    if (err) {
      setError("Couldn't send the code, try again in a minute. / مقدرناش نبعت الكود، جرب كمان دقيقة.");
    } else {
      setNotice("A new code was sent to your email. Use the newest one. / بعتنالك كود جديد، استخدم آخر كود.");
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
          <h1 className="text-xl font-bold text-[#111111] mb-1">Confirm your email</h1>
          <p className="text-gray-400 text-sm mb-4" dir="rtl">تأكيد الإيميل</p>
          <p className="text-gray-500 text-sm">We emailed you a confirmation code. Enter it below.</p>
          <p className="text-gray-500 text-sm mt-1 mb-5" dir="rtl">اكتب الكود اللي وصلك على الإيميل.</p>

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

          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">Email · <span dir="rtl">الإيميل</span></label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inp} autoComplete="email" dir="ltr" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">Code · <span dir="rtl">الكود</span></label>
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
              {submitting ? <><Loader2 size={15} className="animate-spin" /> Checking…</> : "Confirm / تأكيد"}
            </button>
          </form>

          <button
            type="button" onClick={handleResend} disabled={cooldown > 0}
            className="w-full mt-3 text-sm font-medium text-[#1B4D2E] py-2 disabled:text-gray-400"
          >
            {cooldown > 0 ? `Resend code in ${cooldown}s / إعادة الإرسال بعد ${cooldown} ث` : "Resend code / إعادة إرسال الكود"}
          </button>
        </div>

        <p className="text-center text-xs text-gray-400 mt-6">
          <Link href="/account/login" className="hover:text-[#1B4D2E] transition-colors">← Back to Sign In</Link>
        </p>
      </div>
    </div>
  );
}
