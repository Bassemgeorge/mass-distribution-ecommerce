"use client";

import { customerStatus } from "@/lib/sourcing";
import { useLanguage } from "@/context/LanguageContext";

/** Customer-facing status (pending_approval shows as "Preparing your quote"). */
export default function SourcingStatusPill({ status }: { status: string }) {
  const { pick } = useLanguage();
  const s = customerStatus(status);
  return (
    <span className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full border ${s.className}`}>
      {pick(s.en, s.ar)}
    </span>
  );
}
