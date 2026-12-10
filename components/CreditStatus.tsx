"use client";

import { Loader2, MessageCircle, Mail, Phone } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import type { MessageKey } from "@/locales/en";

const PILLS: Record<string, { key: MessageKey; className: string }> = {
  checking: { key: "credit.checking", className: "bg-gray-100 text-gray-600 border-gray-200" },
  approved: { key: "credit.approved", className: "bg-[#177A41]/10 text-[#177A41] border-[#177A41]/30" },
  held: { key: "credit.held", className: "bg-amber-50 text-amber-800 border-amber-200" },
  rejected: { key: "credit.rejected", className: "bg-red-50 text-red-700 border-red-200" },
};

// Customer-facing only: never pass credit_check details or staff names into these.
export function CreditStatusPill({ status }: { status: string | null | undefined }) {
  const { t } = useLanguage();
  const pill = PILLS[status ?? "checking"] ?? PILLS.checking;
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-medium px-2.5 py-1 rounded-full border ${pill.className}`}>
      {(status ?? "checking") === "checking" && <Loader2 size={11} className="animate-spin" />}
      <span>{t(pill.key)}</span>
    </span>
  );
}

export function CreditStatusNote({ status }: { status: string | null | undefined }) {
  const { t } = useLanguage();
  if (status === "held") {
    return (
      <p className="text-xs text-amber-800 mt-2">{t("credit.heldNote")}</p>
    );
  }
  if (status === "rejected") {
    return (
      <div className="flex flex-wrap items-center justify-center gap-2 mt-3 text-xs">
        <a
          href="https://wa.me/201288895916"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-lg bg-[#25D366]/10 text-[#128C4A] px-2.5 py-1.5 font-semibold"
        >
          <MessageCircle size={13} /> WhatsApp
        </a>
        <a href="tel:+201288895916" className="inline-flex items-center gap-1 rounded-lg bg-gray-100 text-gray-700 px-2.5 py-1.5 font-semibold" dir="ltr">
          <Phone size={13} /> +20 128 889 5916
        </a>
        <a href="mailto:info@mass-dis.com" className="inline-flex items-center gap-1 rounded-lg bg-gray-100 text-gray-700 px-2.5 py-1.5 font-semibold">
          <Mail size={13} /> info@mass-dis.com
        </a>
      </div>
    );
  }
  return null;
}
