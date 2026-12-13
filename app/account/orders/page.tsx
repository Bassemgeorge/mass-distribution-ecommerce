"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useActiveCompany } from "@/context/ActiveCompanyContext";
import { supabase } from "@/lib/supabase";
import { ShoppingBag, ChevronDown, ChevronUp, Loader2, ArrowLeft } from "lucide-react";
import { CreditStatusNote, CreditStatusPill } from "@/components/CreditStatus";
import { useLanguage } from "@/context/LanguageContext";
import type { MessageKey } from "@/locales/en";
import { formatAmount } from "@/lib/catalog-labels";
import { ReorderButton, useReorder } from "@/components/reorder/useReorder";
import { groupOrderLines, ORDER_ITEM_BUNDLE_COLUMNS, type OrderLineLike } from "@/lib/promo-types";

interface OrderItem extends OrderLineLike {
  id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
  products: { name_en: string | null; name_ar: string | null } | null;
}

interface Order {
  id: string;
  created_at: string;
  total: number;
  status: string;
  notes?: string;
  customer_id: string;
  payment_method: string | null;
  credit_status: string | null;
  order_items?: OrderItem[];
}

const STATUS_COLORS: Record<string, string> = {
  pending:    "bg-yellow-50 text-yellow-700 border-yellow-200",
  confirmed:  "bg-blue-50 text-blue-700 border-blue-200",
  processing: "bg-purple-50 text-purple-700 border-purple-200",
  delivered:  "bg-green-50 text-[#1B4D2E] border-green-200",
  cancelled:  "bg-red-50 text-red-700 border-red-200",
};

const ALL_STATUSES = ["All", "pending", "confirmed", "processing", "delivered", "cancelled"];

export default function OrdersPage() {
  const { user, loading } = useAuth();
  const { companies, loading: companiesLoading } = useActiveCompany();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [filter, setFilter] = useState("All");
  const [companyFilter, setCompanyFilter] = useState("All");
  const [loadingItems, setLoadingItems] = useState<string | null>(null);
  const { t, pick, lang } = useLanguage();
  const money = (n: number) => t("common.egp", { amount: formatAmount(n ?? 0) });
  const statusLabel = (st: string) => {
    const key = `status.${st}` as MessageKey;
    const label = t(key);
    return label === key ? st.charAt(0).toUpperCase() + st.slice(1) : label;
  };

  const multiCompany = companies.length > 1;
  const { startReorder, busyOrder, ui: reorderUi } = useReorder();
  const companyName = (id: string) => companies.find((c) => c.id === id)?.business_name ?? "—";
  const companyIdsKey = companies.map((c) => c.id).join(",");

  useEffect(() => {
    if (!loading && !user) router.replace("/account/login");
  }, [user, loading, router]);

  useEffect(() => {
    async function fetchOrders() {
      if (!user || companiesLoading) return;

      setOrdersLoading(true);

      try {
        const companyIds = companyIdsKey ? companyIdsKey.split(",") : [];

        // The logged-in user does not have a customer record yet
        if (companyIds.length === 0) {
          setOrders([]);
          return;
        }

        // Orders for every company on this login (group buyers can have several)
        const { data: ordersData, error: ordersError } = await supabase
          .from("orders")
          .select("id, created_at, total, status, notes, customer_id, payment_method, credit_status")
          .in("customer_id", companyIds)
          .order("created_at", { ascending: false });

        if (ordersError) {
          throw ordersError;
        }

        setOrders((ordersData as Order[]) ?? []);
      } catch (error) {
        console.error("Failed to fetch orders:", error);
        setOrders([]);
      } finally {
        setOrdersLoading(false);
      }
    }

    fetchOrders();
  }, [user, companiesLoading, companyIdsKey]);

  async function toggleExpand(orderId: string) {
    if (expanded === orderId) { setExpanded(null); return; }
    setExpanded(orderId);
    const order = orders.find((o) => o.id === orderId);
    if (order?.order_items) return;
    setLoadingItems(orderId);
    const { data, error } = await supabase
      .from("order_items")
      .select(`id, product_name, quantity, unit_price, subtotal, products ( name_en, name_ar ), ${ORDER_ITEM_BUNDLE_COLUMNS}`)
      .eq("order_id", orderId);
    if (error) {
      console.error("Failed to fetch order items:", error);
    } else {
      setOrders((prev) => prev.map((o) => o.id === orderId ? { ...o, order_items: (data as unknown as OrderItem[]) ?? [] } : o));
    }
    setLoadingItems(null);
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center">
        <Loader2 size={24} className="animate-spin text-[#1B4D2E]" />
      </div>
    );
  }

  const filtered = orders.filter(
    (o) => (filter === "All" || o.status === filter) && (companyFilter === "All" || o.customer_id === companyFilter)
  );

  return (
    <div className="min-h-screen bg-[#F7F7F5]">
      <div className="bg-[#111111] text-white">
        <div className="max-w-4xl mx-auto px-4 py-8">
          <Link href="/account/dashboard" className="inline-flex items-center gap-2 text-gray-400 hover:text-white text-sm mb-4 transition-colors">
            <ArrowLeft size={14} className="rtl:rotate-180" /> {t("nav.dashboard")}
          </Link>
          <h1 className="text-2xl font-bold">{t("order.historyTitle")}</h1>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        {multiCompany && (
          <label className="block max-w-sm">
            <span className="block text-xs font-medium text-gray-500 mb-1.5">
              {t("order.company")}
            </span>
            <select
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              dir="auto"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#1B4D2E]"
            >
              <option value="All">{t("order.allCompanies")}</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.business_name}
                </option>
              ))}
            </select>
          </label>
        )}

        {/* Filter */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {ALL_STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                filter === s
                  ? "bg-[#1B4D2E] text-white border-[#1B4D2E]"
                  : "bg-white text-gray-500 border-gray-200 hover:border-[#1B4D2E]"
              }`}
            >
              {s === "All" ? t("order.allOrders") : statusLabel(s)}
            </button>
          ))}
        </div>

        {/* Orders */}
        {ordersLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 size={24} className="animate-spin text-[#1B4D2E]" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 text-center py-16">
            <ShoppingBag size={32} className="text-gray-200 mx-auto mb-3" />
            <p className="text-gray-400 text-sm">{filter === "All" ? t("order.noOrders") : t("order.noOrdersStatus", { status: statusLabel(filter) })}</p>
            {filter === "All" && (
              <Link href="/products" className="mt-3 inline-block text-sm text-[#1B4D2E] hover:underline">{t("common.browseProducts")}</Link>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((order) => (
              <div key={order.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                {/* Order row */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleExpand(order.id)}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleExpand(order.id);
                    }
                  }}
                  className="w-full flex flex-wrap items-center justify-between gap-3 px-6 py-4 hover:bg-gray-50 transition-colors text-start cursor-pointer"
                >
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0">
                    <div>
                      <p className="text-sm font-semibold text-[#111111]" dir="ltr">#{order.id.slice(0, 8).toUpperCase()}</p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {new Date(order.created_at).toLocaleDateString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-EG", { day: "numeric", month: "short", year: "numeric" })}
                      </p>
                    </div>
                    {multiCompany && (
                      <div className="min-w-0 max-w-[14rem]">
                        <p className="text-[11px] text-gray-400">{t("order.company")}</p>
                        <p className="text-xs font-medium text-[#111111] truncate" dir="auto">{companyName(order.customer_id)}</p>
                      </div>
                    )}
                    {order.payment_method === "credit" ? (
                      <CreditStatusPill status={order.credit_status} />
                    ) : (
                      <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${STATUS_COLORS[order.status] ?? "bg-gray-50 text-gray-600 border-gray-200"}`}>
                        {statusLabel(order.status)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4">
                    {order.status !== "cancelled" && (
                      <ReorderButton orderId={order.id} startReorder={startReorder} busy={busyOrder === order.id} />
                    )}
                    <span className="text-sm font-bold text-[#111111]">{money(order.total)}</span>
                    {expanded === order.id ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
                  </div>
                </div>

                {/* Expanded items */}
                {expanded === order.id && (
                  <div className="border-t border-gray-100 bg-gray-50">
                    {loadingItems === order.id ? (
                      <div className="flex justify-center py-6">
                        <Loader2 size={18} className="animate-spin text-gray-300" />
                      </div>
                    ) : (
                      <div className="px-6 py-4">
                        {order.payment_method === "credit" && (
                          <div className="mb-3">
                            <p className="text-xs text-gray-500">{t("order.payment", { method: t("checkout.credit") })}</p>
                            <CreditStatusNote status={order.credit_status} />
                          </div>
                        )}
                        {order.order_items && order.order_items.length > 0 ? (
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="text-xs text-gray-400 border-b border-gray-200">
                                <th className="text-start pb-2 font-medium">{t("order.product")}</th>
                                <th className="text-end pb-2 font-medium">{t("order.qty")}</th>
                                <th className="text-end pb-2 font-medium">{t("order.unitPrice")}</th>
                                <th className="text-end pb-2 font-medium">{t("order.total")}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {groupOrderLines(order.order_items).flatMap((group) => {
                                const row = (item: OrderItem, inBundle: boolean) => (
                                  <tr key={item.id}>
                                    <td className={`py-2.5 text-[#111111] font-medium pe-4 ${inBundle ? "ps-4" : ""}`}>
                                      {pick(item.products?.name_en || item.product_name, item.products?.name_ar)}
                                      {item.bundle_role === "free" && (
                                        <span className="ms-2 rounded bg-[#EAF4EE] px-1.5 py-0.5 text-[11px] font-bold text-[#177A41]">{t("promo.free")}</span>
                                      )}
                                    </td>
                                    <td className="py-2.5 text-end text-gray-500">{item.quantity}</td>
                                    <td className="py-2.5 text-end text-gray-500">
                                      {item.bundle_role === "free" && item.list_price != null && (
                                        <span className="line-through me-1">{money(item.list_price)}</span>
                                      )}
                                      {money(item.unit_price)}
                                    </td>
                                    <td className="py-2.5 text-end font-semibold text-[#111111]">{money(item.subtotal)}</td>
                                  </tr>
                                );
                                if (group.kind === "item") return [row(group.item, false)];
                                return [
                                  <tr key={`b-${group.bundleId}`}>
                                    <td colSpan={4} className="pt-3 pb-1 text-xs font-semibold text-[#177A41]">
                                      {t("promo.bundle")}: {group.bundle ? pick(group.bundle.name_en, group.bundle.name_ar) : group.bundleId}
                                      {group.bundle && (group.bundle.badge_en || group.bundle.badge_ar) && (
                                        <span className="ms-2 rounded-full bg-[#1B4D2E] px-2 py-0.5 text-[10px] font-bold text-white">
                                          {pick(group.bundle.badge_en ?? "", group.bundle.badge_ar)}
                                        </span>
                                      )}
                                    </td>
                                  </tr>,
                                  ...group.lines.map((item) => row(item, true)),
                                ];
                              })}
                            </tbody>
                            <tfoot>
                              <tr className="border-t border-gray-200">
                                <td colSpan={3} className="pt-3 text-sm font-semibold text-[#111111]">{t("order.orderTotal")}</td>
                                <td className="pt-3 text-end text-sm font-bold text-[#1B4D2E]">{money(order.total)}</td>
                              </tr>
                            </tfoot>
                          </table>
                        ) : (
                          <p className="text-gray-400 text-sm text-center py-4">{t("order.noItems")}</p>
                        )}
                        {order.notes && (
                          <p className="text-xs text-gray-400 mt-3 pt-3 border-t border-gray-200">
                            <span className="font-medium">{t("common.notes")}:</span> {order.notes}
                          </p>
                        )}
                        <div className="mt-4 flex justify-end">
                          <Link
                            href={`/order-confirmation/${order.id}`}
                            className="text-xs text-[#1B4D2E] hover:underline font-medium"
                          >
                            {t("order.viewFull")}
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      {reorderUi}
    </div>
  );
}
