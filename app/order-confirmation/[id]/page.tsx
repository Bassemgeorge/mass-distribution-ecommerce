"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { CheckCircle, MessageCircle, ArrowRight, Package } from "lucide-react";
import { CreditStatusNote, CreditStatusPill } from "@/components/CreditStatus";
import { useLanguage } from "@/context/LanguageContext";
import { formatMoney } from "@/lib/catalog-labels";
import { ReorderButton, useReorder } from "@/components/reorder/useReorder";
import { groupOrderLines, ORDER_ITEM_BUNDLE_COLUMNS, type OrderLineLike } from "@/lib/promo-types";

const CREDIT_POLL_MS = 10_000;
const CREDIT_POLL_MAX = 12; // 2 minutes

interface OrderItem extends OrderLineLike {
  product_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
  vat_rate: number | null;
  products: { name_en: string | null; name_ar: string | null } | null;
}

interface Order {
  id: string;
  status: string;
  total: number;
  vat_amount: number | null;
  total_incl_vat: number | null;
  notes: string | null;
  created_at: string;
  payment_method: string | null;
  credit_status: string | null;
  customers: { name: string; business_name: string; phone: string; address: string } | null;
  order_items: OrderItem[];
}

export default function OrderConfirmationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { startReorder, busyOrder, ui: reorderUi } = useReorder();
  const { t, pick } = useLanguage();
  const money = (n: number) => t("common.money", { amount: formatMoney(n) });

  useEffect(() => {
    async function load() {
      const { data, error: err } = await supabase
        .from("orders")
        .select(`
          id, status, total, vat_amount, total_incl_vat, notes, created_at, payment_method, credit_status,
          customers ( name, business_name, phone, address ),
          order_items ( product_name, quantity, unit_price, subtotal, vat_rate, products ( name_en, name_ar ), ${ORDER_ITEM_BUNDLE_COLUMNS} )
        `)
        .eq("id", id)
        .single();

      if (err || !data) {
        setError("not_found");
      } else {
        setOrder(data as unknown as Order);
      }
      setLoading(false);
    }
    load();
  }, [id]);

  // Credit orders are checked against Odoo by n8n ~30–60s after placing; poll until the decision lands
  const awaitingCredit = order?.payment_method === "credit" && (order.credit_status ?? "checking") === "checking";
  useEffect(() => {
    if (!awaitingCredit) return;
    let tries = 0;
    const timer = window.setInterval(async () => {
      tries += 1;
      const { data } = await supabase.from("orders").select("status, credit_status").eq("id", id).single();
      if (data) setOrder((prev) => (prev ? { ...prev, status: data.status, credit_status: data.credit_status } : prev));
      if (tries >= CREDIT_POLL_MAX) window.clearInterval(timer);
    }, CREDIT_POLL_MS);
    return () => window.clearInterval(timer);
  }, [awaitingCredit, id]);

  // Short readable order reference from UUID
  const shortId = id.split("-")[0].toUpperCase();

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-gray-400">
          <div className="w-8 h-8 border-2 border-[#1B4D2E] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm">{t("order.loading")}</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 text-sm mb-4">{t("order.notFound")}</p>
          <Link href="/products" className="text-sm text-[#1B4D2E] font-medium hover:underline">
            {t("product.back")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F7F5]">
      <div className="max-w-2xl mx-auto px-4 py-12">
        {/* Success header */}
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center mb-4">
          <div className="w-16 h-16 bg-[#1B4D2E]/10 rounded-2xl flex items-center justify-center mx-auto mb-5">
            <CheckCircle size={36} className="text-[#1B4D2E]" />
          </div>

          <h1 className="text-2xl font-bold text-[#111111] mb-4">{t("order.received")}</h1>

          <div className="bg-[#F7F7F5] rounded-xl px-5 py-3 inline-block mb-5">
            <p className="text-xs text-gray-400 mb-0.5">{t("order.reference")}</p>
            <p className="text-xl font-bold text-[#1B4D2E] font-mono" dir="ltr">#{shortId}</p>
          </div>

          {order.customers?.business_name && (
            <p className="text-sm text-gray-500 mb-4">
              {t("order.for")}{" "}
              <span className="font-semibold text-[#111111]" dir="auto">{order.customers.business_name}</span>
            </p>
          )}

          {order.payment_method === "credit" && (
            <div className="mb-5">
              <p className="text-xs text-gray-400 mb-1.5">{t("order.payment", { method: t("checkout.credit") })}</p>
              <CreditStatusPill status={order.credit_status} />
              <CreditStatusNote status={order.credit_status} />
            </div>
          )}

          {(() => {
            const credit = order.payment_method === "credit";
            const creditStatus = order.credit_status ?? "checking";
            if (credit && creditStatus === "rejected") return null; // the red pill already explains it
            if (credit && (creditStatus === "checking" || creditStatus === "held")) {
              return (
                <>
                  <p className="text-gray-600 text-sm leading-relaxed">{t("order.emailOnConfirm")}</p>
                </>
              );
            }
            return (
              <>
                <p className="text-gray-600 text-sm leading-relaxed">{t("order.confirmationOnWay")}</p>
              </>
            );
          })()}
        </div>

        {/* Order items */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-4">
          <h2 className="text-sm font-bold text-[#111111] uppercase tracking-wider mb-4 flex items-center gap-2">
            <Package size={15} className="text-[#1B4D2E]" /> {t("order.items")}
          </h2>
          <div className="space-y-2.5 mb-4">
            {groupOrderLines(order.order_items).map((group, gi) => {
              const line = (item: OrderItem, i: number) => (
                <div key={i} className="flex justify-between items-start text-sm">
                  <div className="flex-1 me-4">
                    <p className="font-medium text-[#111111] leading-snug">
                      {pick(item.products?.name_en || item.product_name, item.products?.name_ar)}
                      {item.bundle_role === "free" && (
                        <span className="ms-2 rounded bg-[#EAF4EE] px-1.5 py-0.5 text-[11px] font-bold text-[#177A41]">{t("promo.free")}</span>
                      )}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {item.quantity} ×{" "}
                      {item.bundle_role === "free" && item.list_price != null && (
                        <span className="line-through me-1">{money(item.list_price)}</span>
                      )}
                      {money(item.unit_price)}
                    </p>
                  </div>
                  <p className="font-semibold text-[#111111] flex-shrink-0">{money(item.subtotal)}</p>
                </div>
              );
              if (group.kind === "item") return line(group.item, gi);
              return (
                <div key={`b-${group.bundleId}`} className="rounded-xl border border-[#1B4D2E]/20 p-3 space-y-2">
                  <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#177A41]">
                    {t("promo.bundle")}: {group.bundle ? pick(group.bundle.name_en, group.bundle.name_ar) : group.bundleId}
                    {group.bundle && (group.bundle.badge_en || group.bundle.badge_ar) && (
                      <span className="rounded-full bg-[#1B4D2E] px-2 py-0.5 text-[10px] font-bold text-white">
                        {pick(group.bundle.badge_en ?? "", group.bundle.badge_ar)}
                      </span>
                    )}
                  </p>
                  {group.lines.map(line)}
                </div>
              );
            })}
          </div>
          <div className="border-t border-gray-200 pt-3 space-y-2 text-sm">
            <div className="flex justify-between text-gray-500">
              <span>{t("cart.subtotal")}</span>
              <span className="font-semibold text-[#111111]">{money(order.total)}</span>
            </div>
            {order.vat_amount != null && (
              <div className="flex justify-between text-gray-500">
                <span>{t("cart.vat")}</span>
                <span className="font-semibold text-[#111111]">{money(order.vat_amount)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold pt-1 border-t border-gray-200">
              <span>{t("cart.total")}</span>
              <span className="text-[#1B4D2E]">{money(order.total_incl_vat ?? order.total)}</span>
            </div>
          </div>
          {(() => {
            // Checkout appends "Payment: credit" to notes; it duplicates the payment line for credit orders
            const notes =
              order.payment_method === "credit"
                ? (order.notes ?? "").split(" | ").filter((part) => part.trim() !== "Payment: credit").join(" | ")
                : order.notes;
            return notes ? (
              <p className="text-xs text-gray-400 mt-3 pt-3 border-t border-gray-100">
                <span className="font-medium">{t("common.notes")}:</span> {notes}
              </p>
            ) : null;
          })()}
        </div>

        {/* Customer info */}
        {order.customers && (
          <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-4">
            <h2 className="text-sm font-bold text-[#111111] uppercase tracking-wider mb-3">{t("order.deliveryTo")}</h2>
            <p className="text-sm font-semibold text-[#111111]">{order.customers.business_name}</p>
            <p className="text-sm text-gray-500">{order.customers.name}</p>
            <p className="text-sm text-gray-500" dir="ltr">{order.customers.phone}</p>
            <p className="text-sm text-gray-500">{order.customers.address}</p>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <a
            href="https://wa.me/201288895916"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 flex items-center justify-center gap-2 bg-[#25D366] text-white font-semibold py-3 rounded-xl hover:bg-[#1ebe5d] transition-colors text-sm"
          >
            <MessageCircle size={18} />
            {t("order.whatsapp")}
          </a>
          <Link
            href="/products"
            className="flex-1 flex items-center justify-center gap-2 border border-gray-200 text-gray-700 font-semibold py-3 rounded-xl hover:border-[#1B4D2E] hover:text-[#1B4D2E] transition-colors text-sm"
          >
            {t("common.continueShopping")} <ArrowRight size={16} className="rtl:rotate-180" />
          </Link>
        </div>
        {order.status !== "cancelled" && (
          <div className="mt-3">
            <ReorderButton orderId={order.id} startReorder={startReorder} busy={busyOrder === order.id} className="w-full py-3 text-sm rounded-xl" />
          </div>
        )}
      </div>
      {reorderUi}
    </div>
  );
}
