"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import type { MessageKey } from "@/locales/en";
import { areaLabel } from "@/lib/catalog-labels";
import { track } from "@/lib/track";
import { getFirstTouch } from "@/lib/source";
import { Eye, EyeOff, Loader2, AlertCircle } from "lucide-react";

// Stored values stay English; only the labels are translated.
const AREAS = ["Cairo", "Giza", "Alexandria", "New Cairo", "Sheikh Zayed", "6th of October", "Other"];
const CUSTOMER_TYPES: { value: string; key: MessageKey }[] = [
  { value: "Restaurant", key: "auth.type.restaurant" },
  { value: "Hotel",      key: "auth.type.hotel" },
  { value: "Café",       key: "auth.type.cafe" },
  { value: "Catering",   key: "auth.type.catering" },
  { value: "Other",      key: "auth.type.other" },
];

export default function RegisterPage() {
  const { signUp, user, loading } = useAuth();
  const { t, lang } = useLanguage();
  const router = useRouter();

  const [form, setForm] = useState({
    businessName: "", contactName: "", phone: "",
    email: "", password: "", confirmPassword: "",
    area: "Cairo", customerType: "Restaurant", agreed: false,
  });
  const [showPw,   setShowPw]   = useState(false);
  const [submitting, setSub]    = useState(false);
  const [error,    setError]    = useState<MessageKey | null>(null);

  useEffect(() => {
    if (!loading && user) router.replace("/account/dashboard");
  }, [user, loading, router]);

  function set(field: string, value: string | boolean) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!form.businessName || !form.contactName || !form.phone || !form.email || !form.password) {
      setError("auth.err.fillRequired"); return;
    }
    if (form.password.length < 6) {
      setError("auth.err.pwShort"); return;
    }
    if (form.password !== form.confirmPassword) {
      setError("auth.err.pwMismatch"); return;
    }
    if (!form.agreed) {
      setError("auth.err.agree"); return;
    }

    setSub(true);
    const { error: err, needsConfirmation } = await signUp({
      email: form.email, password: form.password,
      businessName: form.businessName, contactName: form.contactName,
      phone: form.phone, area: form.area, customerType: form.customerType,
    });

    if (!err) track("sign_up", { source: getFirstTouch()?.utm_source ?? "direct" });

    if (err) {
      setError(err.includes("already registered") ? "auth.err.exists" : "common.error");
      setSub(false);
    } else if (needsConfirmation) {
      router.push(`/account/verify?email=${encodeURIComponent(form.email.trim())}`);
    } else {
      router.push("/account/dashboard");
    }
  }

  const inp = "w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-[#1B4D2E] transition-colors bg-white";
  const lbl = "block text-xs font-medium text-gray-500 mb-1.5";
  const req = <span className="text-red-400">*</span>;

  return (
    <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-8">
          <Link href="/">
            <Image src="/logo-color.png.png" alt="Mass Distribution" width={160} height={48} className="h-12 w-auto" />
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-8">
          <h1 className="text-xl font-bold text-[#111111] mb-6">{t("auth.createAccount")}</h1>

          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2.5 mb-5">
              <AlertCircle size={15} className="flex-shrink-0" /> {t(error)}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className={lbl}>{t("checkout.businessName")} {req}</label>
              <input type="text" value={form.businessName} onChange={(e) => set("businessName", e.target.value)} className={inp} placeholder={t("checkout.businessPh")} />
            </div>
            <div>
              <label className={lbl}>{t("checkout.contactName")} {req}</label>
              <input type="text" value={form.contactName} onChange={(e) => set("contactName", e.target.value)} className={inp} placeholder={t("checkout.contactPh")} />
            </div>
            <div>
              <label className={lbl}>{t("checkout.phone")} {req}</label>
              <input type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} className={inp} placeholder="+20 10 xxxx xxxx" dir="ltr" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={lbl}>{t("checkout.area")}</label>
                <select value={form.area} onChange={(e) => set("area", e.target.value)} className={inp}>
                  {AREAS.map((a) => <option key={a} value={a}>{areaLabel(a, lang)}</option>)}
                </select>
              </div>
              <div>
                <label className={lbl}>{t("auth.businessType")}</label>
                <select value={form.customerType} onChange={(e) => set("customerType", e.target.value)} className={inp}>
                  {CUSTOMER_TYPES.map((c) => <option key={c.value} value={c.value}>{t(c.key)}</option>)}
                </select>
              </div>
            </div>

            <div className="border-t border-gray-100 pt-4">
              <div>
                <label className={lbl}>{t("auth.email")} {req}</label>
                <input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} className={inp} placeholder="ahmed@restaurant.eg" autoComplete="email" dir="ltr" />
              </div>
            </div>
            <div>
              <label className={lbl}>{t("auth.password")} {req}</label>
              <div className="relative">
                <input type={showPw ? "text" : "password"} value={form.password} onChange={(e) => set("password", e.target.value)} className={`${inp} pe-10`} placeholder={t("auth.passwordMin")} autoComplete="new-password" />
                <button type="button" onClick={() => setShowPw(!showPw)} aria-label={t("auth.showPassword")} className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
            <div>
              <label className={lbl}>{t("auth.confirmPassword")} {req}</label>
              <input type="password" value={form.confirmPassword} onChange={(e) => set("confirmPassword", e.target.value)} className={inp} placeholder={t("auth.repeatPassword")} autoComplete="new-password" />
            </div>

            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" checked={form.agreed} onChange={(e) => set("agreed", e.target.checked)} className="mt-0.5 accent-[#1B4D2E]" />
              <span className="text-xs text-gray-500 leading-relaxed">
                {t("auth.agreeA")} <span className="text-[#1B4D2E] font-medium">{t("auth.terms")}</span> {t("auth.agreeB")}
              </span>
            </label>

            <button type="submit" disabled={submitting} className="w-full bg-[#1B4D2E] text-white font-semibold py-3 rounded-lg hover:bg-[#163d24] transition-colors text-sm flex items-center justify-center gap-2 disabled:opacity-60">
              {submitting ? <><Loader2 size={15} className="animate-spin" /> {t("auth.creating")}</> : t("auth.createAccount")}
            </button>
          </form>

          <p className="text-center text-xs text-gray-400 mt-6">
            {t("auth.haveAccount")}{" "}
            <Link href="/account/login" className="text-[#1B4D2E] font-medium hover:underline">{t("auth.signIn")}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
