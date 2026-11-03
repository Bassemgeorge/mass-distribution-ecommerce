"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { looksLikePhone } from "@/lib/identity";
import { track } from "@/lib/track";
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle } from "lucide-react";

const PHONE_ERROR = "Wrong mobile number or password / رقم الموبايل أو كلمة السر غير صحيحة";

export default function LoginPage() {
  const { signIn, user, loading } = useAuth();
  const router = useRouter();

  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [showPw,   setShowPw]   = useState(false);
  const [submitting, setSub]    = useState(false);
  const [error,    setError]    = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);

  // Coming back from the reset-password page
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  useEffect(() => {
    const reset = new URLSearchParams(window.location.search).get("reset");
    if (!reset) return;
    setResetNotice(
      reset === "phone"
        ? "Password saved. Please sign in with your mobile number. / تم حفظ كلمة السر، سجل دخول برقم موبايلك."
        : "Password saved. Please sign in. / تم حفظ كلمة السر، سجل دخول."
    );
  }, []);

  // Where to go after signing in: a same-site path from ?next=, else the dashboard
  const [nextPath] = useState(() => {
    const next = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("next");
    return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/account/dashboard";
  });

  // Already logged in → go on
  useEffect(() => {
    if (!loading && user) router.replace(nextPath);
  }, [user, loading, router, nextPath]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const identifier = email.trim();
    if (!identifier || !password) { setError("Please enter your email or mobile number and password."); return; }

    if (!identifier.includes("@") && !looksLikePhone(identifier)) {
      setError("Please enter a valid email or mobile number. / برجاء إدخال إيميل أو رقم موبايل صحيح.");
      return;
    }

    setError(null);
    setSub(true);

    if (identifier.includes("@")) {
      const { error: err } = await signIn(identifier, password);
      if (err && /not confirmed/i.test(err)) {
        setUnconfirmed(true);
        setError("Your email isn't confirmed yet. / إيميلك لسه متأكدش.");
        setSub(false);
      } else if (err) {
        setUnconfirmed(false);
        setError(err.includes("Invalid") ? "Incorrect email or password." : err);
        setSub(false);
      } else {
        track("login");
        router.push(nextPath);
      }
      return;
    }

    // Mobile number: the server resolves the account and returns a session
    try {
      const res = await fetch("/api/auth/phone-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: identifier, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.access_token) {
        setError(data.error ?? PHONE_ERROR);
        setSub(false);
        return;
      }
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
      });
      if (sessionError) {
        setError(PHONE_ERROR);
        setSub(false);
        return;
      }
      track("login");
      router.push(nextPath);
    } catch {
      setError("Something went wrong. Please try again.");
      setSub(false);
    }
  }

  const phoneInput = looksLikePhone(email.trim());

  const inp = "w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-[#1B4D2E] transition-colors bg-white";

  return (
    <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex justify-center mb-8">
          <Link href="/">
            <Image src="/logo-color.png.png" alt="Mass Distribution" width={160} height={48} className="h-12 w-auto" />
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-8">
          <h1 className="text-xl font-bold text-[#111111] mb-1">Sign In</h1>
          <p className="text-gray-400 text-sm mb-6" dir="rtl">تسجيل الدخول</p>

          {resetNotice && !error && (
            <div className="flex items-start gap-2 bg-[#177A41]/10 border border-[#177A41]/30 text-[#177A41] text-sm rounded-lg px-3 py-2.5 mb-5">
              <CheckCircle size={15} className="flex-shrink-0 mt-0.5" /> {resetNotice}
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2.5 mb-5">
              <AlertCircle size={15} className="flex-shrink-0" /> {error}
            </div>
          )}
          {unconfirmed && (
            <Link
              href={`/account/verify?email=${encodeURIComponent(email.trim())}`}
              className="mb-5 flex w-full items-center justify-center bg-[#1B4D2E] text-white font-semibold py-3 rounded-lg hover:bg-[#163d24] transition-colors text-sm"
            >
              Confirm with code / أكد بالكود
            </Link>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">
                Email or mobile number · <span dir="rtl">الإيميل أو رقم الموبايل</span>
              </label>
              <input
                type="text" inputMode={phoneInput ? "tel" : "email"} value={email} onChange={(e) => setEmail(e.target.value)}
                className={inp} placeholder="ahmed@restaurant.eg / 010xxxxxxxx" autoComplete="username"
                autoCapitalize="none" spellCheck={false}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)}
                  className={`${inp} pr-10`} placeholder="••••••••" autoComplete="current-password"
                />
                <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {phoneInput ? (
              <div className="text-xs text-gray-500 bg-[#F7F7F5] rounded-lg px-3 py-2.5 leading-relaxed">
                <p>
                  Forgot your password? Contact us on{" "}
                  <a href="https://wa.me/201288895916" target="_blank" rel="noopener noreferrer" className="text-[#1B4D2E] font-semibold hover:underline">
                    WhatsApp <span dir="ltr">+20 128 889 5916</span>
                  </a>{" "}
                  and we&apos;ll send you a new link.
                </p>
                <p dir="rtl" className="mt-1">نسيت كلمة السر؟ كلمنا واتساب وهنبعتلك لينك جديد.</p>
              </div>
            ) : (
              <div className="flex justify-end">
                <Link href="/account/forgot-password" className="text-xs text-[#1B4D2E] hover:underline">
                  Forgot password?
                </Link>
              </div>
            )}

            <button
              type="submit" disabled={submitting}
              className="w-full bg-[#1B4D2E] text-white font-semibold py-3 rounded-lg hover:bg-[#163d24] transition-colors text-sm flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting ? <><Loader2 size={15} className="animate-spin" /> Signing in…</> : "Sign In"}
            </button>
          </form>

          <p className="text-center text-xs text-gray-400 mt-6">
            Don&apos;t have an account?{" "}
            <Link href="/account/register" className="text-[#1B4D2E] font-medium hover:underline">Register</Link>
          </p>
        </div>

        <p className="text-center text-xs text-gray-400 mt-6">
          <Link href="/" className="hover:text-[#1B4D2E] transition-colors">← Back to store</Link>
        </p>
      </div>
    </div>
  );
}
