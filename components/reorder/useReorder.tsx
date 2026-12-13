"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useCart } from "@/lib/cartStore";
import { DbProduct, toProduct } from "@/lib/db";
import { setOrderVia } from "@/lib/source";
import { track } from "@/lib/track";
import { useLanguage } from "@/context/LanguageContext";
import { usePromo } from "@/context/PromoContext";
import { clampBundleQty } from "@/lib/promo-types";

const NOTICE_KEY = "md_reorder_notice";

export interface ReorderNotice {
  /** Unavailable items, with both names so the notice follows the language switch */
  skipped: { en: string; ar: string }[];
  special: boolean;
}

interface OrderRow {
  id: string;
  status: string;
  sourcing_request_id: string | null;
  order_items: { product_id: number | null; quantity: number; product_name: string; bundle_id: string | null; bundle_role: string | null }[];
}

function isAvailable(p: DbProduct) {
  return p.is_active !== false && p.coming_soon !== true && !(p.stock !== null && p.stock <= 0);
}

export function saveReorderNotice(notice: ReorderNotice) {
  try {
    sessionStorage.setItem(NOTICE_KEY, JSON.stringify(notice));
  } catch {
    // ignore
  }
}

export function takeReorderNotice(): ReorderNotice | null {
  try {
    const raw = sessionStorage.getItem(NOTICE_KEY);
    sessionStorage.removeItem(NOTICE_KEY);
    return raw ? (JSON.parse(raw) as ReorderNotice) : null;
  } catch {
    return null;
  }
}

export function ReorderNoticeText({ notice }: { notice: ReorderNotice }) {
  const { t, pick, lang } = useLanguage();
  // Notices saved before names were stored per language are plain strings
  const names = (notice.skipped ?? []).map((n) => (typeof n === "string" ? n : pick(n.en, n.ar)));
  return (
    <div className="space-y-1">
      {names.length > 0 && <p>{t("reorder.skipped", { items: names.join(lang === "ar" ? "، " : ", ") })}</p>}
      {notice.special && (
        <p>
          {t("reorder.special")}{" "}
          <a href="/sourcing/new" className="underline font-semibold">
            {t("reorder.sourcingDesk")}
          </a>
        </p>
      )}
    </div>
  );
}

type Via = "reorder" | "reorder_email";

/**
 * Rebuilds the cart from a past order: same carton quantities, today's prices (always from `products`).
 * Unavailable and special-order items are skipped.
 */
export function useReorder() {
  const { items, bundleLines, add, update, clear, addBundle } = useCart();
  const { byId: liveBundles } = usePromo();
  const router = useRouter();
  const { t } = useLanguage();
  const [busyOrder, setBusyOrder] = useState<string | null>(null);
  const [ask, setAsk] = useState<{ orderId: string; via: Via } | null>(null);
  const [message, setMessage] = useState<ReorderNotice | { error: true } | null>(null);

  async function run(orderId: string, via: Via, mode: "add" | "replace") {
    setAsk(null);
    setBusyOrder(orderId);
    setMessage(null);

    const { data } = await supabase
      .from("orders")
      .select("id, status, sourcing_request_id, order_items(product_id, quantity, product_name, bundle_id, bundle_role)")
      .eq("id", orderId)
      .maybeSingle();
    const order = data as OrderRow | null;
    if (!order) {
      setBusyOrder(null);
      setMessage({ error: true });
      return false;
    }

    // Year-end bundle lines come back as the bundle (if it is still live), never as loose cartons —
    // otherwise free cartons would be re-added at full price.
    const bundlesWanted = new Map<string, number>();
    for (const it of order.order_items ?? []) {
      if (!it.bundle_id || it.bundle_role !== "paid" || bundlesWanted.has(it.bundle_id)) continue;
      const live = liveBundles.get(it.bundle_id);
      const perBundle = live?.items.find((i) => i.role === "paid" && i.product_id === it.product_id)?.cartons;
      if (live && perBundle) bundlesWanted.set(it.bundle_id, clampBundleQty(it.quantity / perBundle));
    }

    // Combine repeated lines of the same product
    const wanted = new Map<number, { quantity: number; name: string }>();
    for (const it of order.order_items ?? []) {
      if (it.product_id == null || it.bundle_id) continue;
      const prev = wanted.get(it.product_id);
      wanted.set(it.product_id, { quantity: (prev?.quantity ?? 0) + it.quantity, name: prev?.name ?? it.product_name });
    }

    const ids = [...wanted.keys()];
    const { data: rows } = ids.length
      ? await supabase.from("products").select("*").in("id", ids)
      : { data: [] as DbProduct[] };
    const byId = new Map(((rows as DbProduct[] | null) ?? []).map((p) => [p.id, p]));

    const toAdd: { product: ReturnType<typeof toProduct>; quantity: number }[] = [];
    const skipped: ReorderNotice["skipped"] = [];
    let special = !!order.sourcing_request_id;
    for (const [id, w] of wanted) {
      const p = byId.get(id);
      if (order.sourcing_request_id || p?.brand === "Special order") {
        special = true;
        continue;
      }
      if (!p || !isAvailable(p)) {
        skipped.push({ en: p?.name_en || w.name, ar: p?.name_ar || "" });
        continue;
      }
      toAdd.push({ product: toProduct(p), quantity: w.quantity });
    }

    if (toAdd.length === 0 && bundlesWanted.size === 0) {
      setBusyOrder(null);
      setMessage({ skipped, special });
      return false;
    }

    if (mode === "replace") clear();
    for (const { product, quantity } of toAdd) {
      const existing = mode === "add" ? (items.find((i) => i.product.id === product.id)?.quantity ?? 0) : 0;
      add(product);
      update(product.id, existing + quantity);
    }
    for (const [bundleId, qty] of bundlesWanted) addBundle(bundleId, qty);

    setOrderVia(via);
    track("reorder_click", { order_ref: order.id.slice(0, 8).toUpperCase(), items: toAdd.length + bundlesWanted.size });
    if (skipped.length || special) saveReorderNotice({ skipped, special });
    router.push("/cart");
    return true;
  }

  /** Starts a reorder; asks "add or replace?" first when the cart already has items. */
  function startReorder(orderId: string, via: Via = "reorder") {
    if (items.length > 0 || bundleLines.length > 0) setAsk({ orderId, via });
    else run(orderId, via, "add");
  }

  const ui = (
    <>
      {ask && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onClick={() => setAsk(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <p className="font-bold text-[#111111]">{t("reorder.ask")}</p>
            <div className="mt-5 grid gap-2">
              <button
                onClick={() => run(ask.orderId, ask.via, "add")}
                className="w-full rounded-lg bg-[#1B4D2E] py-2.5 text-sm font-semibold text-white hover:bg-[#163d24]"
              >
                {t("reorder.add")}
              </button>
              <button
                onClick={() => run(ask.orderId, ask.via, "replace")}
                className="w-full rounded-lg border border-gray-300 py-2.5 text-sm font-semibold text-gray-700 hover:border-[#1B4D2E]"
              >
                {t("reorder.replace")}
              </button>
              <button onClick={() => setAsk(null)} className="w-full py-2 text-sm text-gray-500">
                {t("common.cancel")}
              </button>
            </div>
          </div>
        </div>
      )}
      {message && (
        <div className="fixed bottom-5 left-1/2 z-[70] flex w-max max-w-[92vw] -translate-x-1/2 items-start gap-2 rounded-xl bg-[#111111] px-4 py-3 text-sm text-white shadow-lg">
          <AlertCircle size={16} className="mt-0.5 flex-shrink-0 text-amber-300" />
          <div>{"error" in message ? t("order.notFound") : <ReorderNoticeText notice={message} />}</div>
          <button onClick={() => setMessage(null)} className="text-white/60 hover:text-white" aria-label={t("common.close")}>
            <X size={14} />
          </button>
        </div>
      )}
    </>
  );

  return { startReorder, busyOrder, ui };
}

export function ReorderButton({
  orderId,
  startReorder,
  busy,
  className = "",
}: {
  orderId: string;
  startReorder: (id: string) => void;
  busy: boolean;
  className?: string;
}) {
  const { t } = useLanguage();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        startReorder(orderId);
      }}
      disabled={busy}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#1B4D2E] px-3 py-1.5 text-xs font-semibold text-[#1B4D2E] hover:bg-[#1B4D2E] hover:text-white transition-colors disabled:opacity-60 ${className}`}
    >
      {busy && <Loader2 size={12} className="animate-spin" />}
      {t("reorder.button")}
    </button>
  );
}
