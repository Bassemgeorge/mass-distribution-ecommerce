"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { Loader2, RefreshCw, X, Eye } from "lucide-react";
import { useStaffRole } from "@/context/StaffRoleContext";
import { OrderHistory, OrderStatusControl, PaymentStatusControl, STATUS_COLORS } from "@/components/admin/OrderControls";
import {
  ContactButtons,
  CustomerDrawer,
  FollowUpBadge,
  FollowUpTarget,
  LogFollowUpButton,
  LogFollowUpModal,
  useToast,
} from "@/components/admin/FollowUpUI";
import { timeAgo } from "@/lib/followups";
import { groupOrderLines, ORDER_ITEM_BUNDLE_COLUMNS, type OrderLineLike } from "@/lib/promo-types";

const PAYMENT_COLORS: Record<string, string> = {
  unpaid: "bg-gray-50 text-gray-600 border-gray-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  paid: "bg-green-50 text-[#1B4D2E] border-green-200",
  failed: "bg-red-50 text-red-700 border-red-200",
  amount_mismatch: "bg-orange-50 text-orange-700 border-orange-200",
};

const FILTERS = [
  "All",
  "pending",
  "confirmed",
  "processing",
  "delivered",
  "cancelled",
  "paid",
  "unpaid",
  "failed",
  "amount_mismatch",
  "payment_failed",
];

interface OrderItem extends OrderLineLike {
  id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

interface CreditInfo {
  credit_check: { reason?: string; credit_limit?: number; owed_after?: number } | null;
  decided_by: string | null;
  decision_note: string | null;
}

function creditInfoOf(o: { order_credit_info: CreditInfo | CreditInfo[] | null }): CreditInfo | null {
  const info = o.order_credit_info;
  return Array.isArray(info) ? (info[0] ?? null) : info;
}

interface AdminOrder {
  id: string;
  created_at: string;
  total: number;
  status: string;
  notes: string | null;
  customer_id: string;
  payment_method: string | null;
  payment_status: string | null;
  paymob_transaction_id: string | null;
  credit_status: string | null;
  // staff-only table (one row per credit order); may come back as an object or a 1-item array
  order_credit_info: CreditInfo | CreditInfo[] | null;
  odoo_order_name: string | null;
  customers: {
    business_name: string;
    name: string;
    phone: string;
    address: string;
    follow_up_status: string | null;
    follow_up_updated_by: string | null;
    follow_up_updated_at: string | null;
  } | null;
  items?: OrderItem[];
}

/** Customer's follow-up badge + "who · when"; clicking opens the follow-up history. */
function FollowUpCell({ order, onOpen }: { order: AdminOrder; onOpen: (customerId: string) => void }) {
  const c = order.customers;
  if (!c || !order.customer_id) return <span className="text-xs text-gray-300">—</span>;
  return (
    <button
      type="button"
      onClick={() => onOpen(order.customer_id)}
      className="text-left"
      title="Open follow-up history"
    >
      {c.follow_up_status === "internal" ? (
        <span className="text-xs text-gray-400">Staff/test</span>
      ) : (
        <FollowUpBadge status={c.follow_up_status} />
      )}
      {c.follow_up_updated_at && (
        <span className="block text-[11px] text-gray-400 mt-0.5 whitespace-nowrap">
          {c.follow_up_updated_by ?? "—"} · {timeAgo(c.follow_up_updated_at)}
        </span>
      )}
    </button>
  );
}

function formatLabel(value: string | null | undefined) {
  const safeValue = value || "unknown";

  return safeValue
    .replace(/_/g, " ")
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatMoney(value: number | null | undefined) {
  return `EGP ${Math.round(value ?? 0).toLocaleString("en-US")}`;
}

function getPaymentMethodLabel(method: string | null | undefined) {
  if (!method) return "Cash";

  const normalized = method.toLowerCase();

  if (normalized === "paymob") return "Paymob";
  if (normalized === "cash") return "Cash";
  if (normalized === "credit") return "Credit (on account)";

  return formatLabel(method);
}

const CREDIT_BADGES: Record<string, { label: string; className: string }> = {
  checking: { label: "Credit: Checking", className: "bg-gray-50 text-gray-600 border-gray-200" },
  approved: { label: "Credit: Approved", className: "bg-[#177A41]/10 text-[#177A41] border-[#177A41]/30" },
  held: { label: "Credit: Awaiting approval", className: "bg-amber-50 text-amber-700 border-amber-200" },
  rejected: { label: "Credit: Rejected", className: "bg-red-50 text-red-700 border-red-200" },
};

function CreditBadge({ status }: { status: string | null }) {
  const badge = CREDIT_BADGES[status ?? "checking"] ?? CREDIT_BADGES.checking;
  return (
    <span className={`w-fit whitespace-nowrap text-xs font-medium px-2 py-1 rounded-full border ${badge.className}`}>
      {badge.label}
    </span>
  );
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoad] = useState(true);
  const [filter, setFilter] = useState("All");
  const [modal, setModal] = useState<AdminOrder | null>(null);
  const [modalLoading, setML] = useState(false);
  const [historyKey, setHistoryKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const { role } = useStaffRole();
  const canEdit = role === "admin";
  const isAccounts = role === "accounts"; // accounts: payments only, no follow-ups or status changes
  const [logging, setLogging] = useState<{ customer: FollowUpTarget; orderId: string } | null>(null);
  const [drawerCustomerId, setDrawerCustomerId] = useState<string | null>(null);
  const { toast, showToast } = useToast();

  function openFollowUp(o: AdminOrder) {
    setLogging({
      customer: { id: o.customer_id, business_name: o.customers?.business_name ?? null, name: o.customers?.name ?? null },
      orderId: o.id,
    });
  }

  // quiet = refresh in place (no spinner), e.g. after logging a follow-up
  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoad(true);
    setError(null);

    const { data, error } = await supabase
      .from("orders")
      .select(
        "id, created_at, total, status, notes, customer_id, payment_method, payment_status, paymob_transaction_id, credit_status, odoo_order_name, order_credit_info(credit_check, decided_by, decision_note), customers(business_name, name, phone, address, follow_up_status, follow_up_updated_by, follow_up_updated_at)"
      )
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Orders fetch error:", error.message);
      setError(error.message);
      setOrders([]);
    } else {
      setOrders((data as unknown as AdminOrder[]) ?? []);
    }

    setLoad(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Status/payment changes go through RPCs (which also write order_status_log); this just updates the screen
  function applyChange(id: string, patch: Partial<Pick<AdminOrder, "status" | "payment_status">>) {
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
    setModal((m) => (m && m.id === id ? { ...m, ...patch } : m));
    setHistoryKey((k) => k + 1);
  }

  async function openModal(order: AdminOrder) {
    setModal(order);

    if (order.items) return;

    setML(true);

    const { data, error } = await supabase
      .from("order_items")
      .select(`id, product_name, quantity, unit_price, subtotal, ${ORDER_ITEM_BUNDLE_COLUMNS}`)
      .eq("order_id", order.id);

    if (error) {
      console.error("Order items fetch error:", error.message);
      setError(error.message);
      setML(false);
      return;
    }

    const items = (data as unknown as OrderItem[]) ?? [];

    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? { ...o, items } : o))
    );

    setModal((m) => (m ? { ...m, items } : null));
    setML(false);
  }

  const paymentStatusFilters = new Set(["paid", "unpaid", "failed", "amount_mismatch"]);
  const filtered =
    filter === "All"
      ? orders
      : paymentStatusFilters.has(filter)
        ? orders.filter((o) => (o.payment_status ?? "unpaid") === filter)
        : filter === "payment_failed"
          ? orders.filter((o) => o.status === "payment_failed" || o.payment_status === "failed")
          : orders.filter((o) => o.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#111111]">Orders</h1>
          <p className="text-gray-400 text-sm">{orders.length} total orders</p>
        </div>

        <button
          onClick={() => load()}
          disabled={loading}
          className="flex items-center gap-2 text-sm text-gray-500 hover:text-[#1B4D2E] transition-colors"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
          <strong>Supabase error:</strong> {error}
        </div>
      )}

      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => {
          const count =
            f === "All"
              ? orders.length
              : paymentStatusFilters.has(f)
                ? orders.filter((o) => (o.payment_status ?? "unpaid") === f).length
                : f === "payment_failed"
                  ? orders.filter((o) => o.status === "payment_failed" || o.payment_status === "failed").length
                  : orders.filter((o) => o.status === f).length;

          return (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                filter === f
                  ? "bg-[#111111] text-white border-[#111111]"
                  : "bg-white text-gray-500 border-gray-200 hover:border-gray-400"
              }`}
            >
              {f === "All" ? `All (${count})` : `${formatLabel(f)} (${count})`}
            </button>
          );
        })}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 size={24} className="animate-spin text-gray-300" />
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-center text-gray-400 text-sm py-16">
            No orders in this category.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  {["Order #", "Customer", "Date", "Total", "Payment", "Status", ...(isAccounts ? [] : ["Follow-up"]), "Actions"].map((h) => (
                    <th
                      key={h}
                      title={h === "Status" ? "Order status (changed by admin)" : undefined}
                      className={`px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide ${
                        h === "Total" || h === "Actions" ? "text-right" : "text-left"
                      } ${h === "Date" ? "hidden sm:table-cell" : ""} ${h === "Follow-up" ? "hidden md:table-cell" : ""}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-50">
                {filtered.map((o) => {
                  const paymentStatus = o.payment_status ?? "unpaid";

                  return (
                    <tr key={o.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs text-gray-500">
                        #{o.id.slice(0, 8).toUpperCase()}
                      </td>

                      <td className="px-4 py-3">
                        <p className="text-sm font-medium text-[#111111] leading-tight" dir="auto">
                          {o.customers?.business_name ?? "—"}
                        </p>
                        <p className="text-xs text-gray-400" dir="auto">{o.customers?.name}</p>
                        {o.customers?.phone && (
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="text-xs text-gray-500" dir="ltr">{o.customers.phone}</span>
                            <ContactButtons phone={o.customers.phone} name={o.customers.name} compact />
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 text-xs text-gray-400 hidden sm:table-cell whitespace-nowrap">
                        {new Date(o.created_at).toLocaleDateString("en-EG", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>

                      <td className="px-4 py-3 text-right text-sm font-bold text-[#111111]">
                        {formatMoney(o.total)}
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <span className="text-xs font-medium text-gray-500">
                            {getPaymentMethodLabel(o.payment_method)}
                          </span>

                          {o.payment_method === "credit" && (
                            <>
                              <CreditBadge status={o.credit_status} />
                              {o.odoo_order_name && (
                                <span className="text-xs font-mono text-gray-500">Odoo {o.odoo_order_name}</span>
                              )}
                            </>
                          )}
                          <span
                            className={`w-fit text-xs font-medium px-2 py-1 rounded-full border ${
                              PAYMENT_COLORS[paymentStatus] ?? PAYMENT_COLORS.unpaid
                            }`}
                          >
                            {formatLabel(paymentStatus)}
                          </span>
                          <PaymentStatusControl
                            orderId={o.id}
                            paymentMethod={o.payment_method}
                            paymentStatus={o.payment_status}
                            role={role}
                            notify={showToast}
                            onChanged={(payment_status) => applyChange(o.id, { payment_status })}
                          />
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <OrderStatusControl
                          orderId={o.id}
                          status={o.status}
                          role={role}
                          notify={showToast}
                          onChanged={(status) => applyChange(o.id, { status })}
                        />
                        {/* on small screens the follow-up badge sits under the order status */}
                        {!isAccounts && (
                          <div className="md:hidden mt-2">
                            <FollowUpCell order={o} onOpen={setDrawerCustomerId} />
                          </div>
                        )}
                      </td>

                      {!isAccounts && (
                        <td className="px-4 py-3 hidden md:table-cell">
                          <FollowUpCell order={o} onOpen={setDrawerCustomerId} />
                        </td>
                      )}

                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openModal(o)}
                            className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 transition-colors flex items-center gap-1"
                          >
                            <Eye size={11} />
                            View
                          </button>

                          {!isAccounts && o.customer_id && <LogFollowUpButton onClick={() => openFollowUp(o)} label="Log" />}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white">
              <div>
                <h2 className="font-bold text-[#111111]">
                  Order #{modal.id.slice(0, 8).toUpperCase()}
                </h2>
                <p className="text-xs text-gray-400">
                  {new Date(modal.created_at).toLocaleDateString("en-EG", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`text-xs font-medium px-2.5 py-1 rounded-full border ${
                    STATUS_COLORS[modal.status] ?? "bg-gray-50 text-gray-600 border-gray-200"
                  }`}
                >
                  {formatLabel(modal.status)}
                </span>

                <button
                  onClick={() => setModal(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {modal.customers && (
                <div className="bg-gray-50 rounded-xl p-4">
                  <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">
                    Customer Details
                  </h3>

                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-gray-400">Business</p>
                      <p className="font-semibold">{modal.customers.business_name}</p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">Contact</p>
                      <p className="font-semibold">{modal.customers.name}</p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">Phone</p>
                      <p className="font-semibold" dir="ltr">{modal.customers.phone}</p>
                      <div className="mt-1">
                        <ContactButtons phone={modal.customers.phone} name={modal.customers.name} compact />
                      </div>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">Address</p>
                      <p className="font-semibold">{modal.customers.address}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-[#E8F5E9] rounded-xl p-4">
                <h3 className="text-xs font-semibold text-[#1B4D2E] uppercase tracking-wide mb-3">
                  Payment Details
                </h3>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Method</p>
                    <p className="font-semibold">
                      {getPaymentMethodLabel(modal.payment_method)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Payment Status</p>
                    <span
                      className={`inline-flex text-xs font-medium px-2 py-1 rounded-full border ${
                        PAYMENT_COLORS[modal.payment_status ?? "unpaid"] ?? PAYMENT_COLORS.unpaid
                      }`}
                    >
                      {formatLabel(modal.payment_status ?? "unpaid")}
                    </span>
                  </div>

                  {modal.paymob_transaction_id && (
                    <div className="col-span-2">
                      <p className="text-xs text-gray-500">Paymob Transaction ID</p>
                      <p className="font-mono text-xs text-[#111111] break-all">
                        {modal.paymob_transaction_id}
                      </p>
                    </div>
                  )}

                  {modal.payment_method === "credit" && (
                    <div className="col-span-2 border-t border-[#1B4D2E]/10 pt-3 grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-gray-500">Credit</p>
                        <CreditBadge status={modal.credit_status} />
                      </div>
                      {modal.odoo_order_name && (
                        <div>
                          <p className="text-xs text-gray-500">Odoo quotation</p>
                          <p className="font-mono text-xs font-semibold text-[#111111]">{modal.odoo_order_name}</p>
                        </div>
                      )}
                      {(() => {
                        const info = creditInfoOf(modal);
                        const check = info?.credit_check;
                        return (
                          <>
                            {check?.reason && (
                              <div className="col-span-2">
                                <p className="text-xs text-gray-500">Reason</p>
                                <p className="text-sm text-[#111111]">{check.reason}</p>
                              </div>
                            )}
                            {canEdit && check?.credit_limit != null && (
                              <div>
                                <p className="text-xs text-gray-500">Credit limit</p>
                                <p className="font-semibold">{formatMoney(check.credit_limit)}</p>
                              </div>
                            )}
                            {canEdit && check?.owed_after != null && (
                              <div>
                                <p className="text-xs text-gray-500">Owed after this order</p>
                                <p className="font-semibold">{formatMoney(check.owed_after)}</p>
                              </div>
                            )}
                            {canEdit && info?.decided_by && (
                              <div className="col-span-2">
                                <p className="text-xs text-gray-500">Decided by</p>
                                <p className="text-sm text-[#111111]">{info.decided_by}</p>
                              </div>
                            )}
                            {canEdit && info?.decision_note && (
                              <div className="col-span-2">
                                <p className="text-xs text-gray-500">Decision note</p>
                                <p className="text-sm text-[#111111] whitespace-pre-line" dir="auto">{info.decision_note}</p>
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">
                  Order Items
                </h3>

                {modalLoading ? (
                  <div className="flex justify-center py-6">
                    <Loader2 size={18} className="animate-spin text-gray-300" />
                  </div>
                ) : modal.items && modal.items.length > 0 ? (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100 text-xs text-gray-400">
                        <th className="text-left pb-2 font-medium">Product</th>
                        <th className="text-right pb-2 font-medium">Qty</th>
                        <th className="text-right pb-2 font-medium">Unit</th>
                        <th className="text-right pb-2 font-medium">Total</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-50">
                      {groupOrderLines(modal.items).flatMap((group) => {
                        const row = (item: OrderItem, inBundle: boolean) => (
                          <tr key={item.id}>
                            <td className={`py-2.5 font-medium text-[#111111] pr-4 ${inBundle ? "pl-4" : ""}`}>
                              {item.product_name}
                              {item.bundle_role === "free" && (
                                <span className="ml-2 rounded bg-[#EAF4EE] px-1.5 py-0.5 text-[11px] font-bold text-[#177A41]">FREE</span>
                              )}
                            </td>
                            <td className="py-2.5 text-right text-gray-500">
                              {item.quantity}
                            </td>
                            <td className="py-2.5 text-right text-gray-500">
                              {item.bundle_id && item.list_price != null && item.list_price !== item.unit_price && (
                                <span className="line-through mr-1 text-gray-400">{formatMoney(item.list_price)}</span>
                              )}
                              {formatMoney(item.unit_price)}
                            </td>
                            <td className="py-2.5 text-right font-bold">
                              {formatMoney(item.subtotal)}
                            </td>
                          </tr>
                        );
                        if (group.kind === "item") return [row(group.item, false)];
                        return [
                          <tr key={`b-${group.bundleId}`}>
                            <td colSpan={4} className="pt-3 pb-1 text-xs font-semibold text-[#177A41]">
                              Bundle {group.bundleId}
                              {group.bundle ? ` · ${group.bundle.name_en}` : ""}
                              {group.bundle?.badge_en && (
                                <span className="ml-2 rounded-full bg-[#1B4D2E] px-2 py-0.5 text-[10px] font-bold text-white">{group.bundle.badge_en}</span>
                              )}
                            </td>
                          </tr>,
                          ...group.lines.map((item) => row(item, true)),
                        ];
                      })}
                    </tbody>

                    <tfoot>
                      <tr className="border-t border-gray-200">
                        <td colSpan={3} className="pt-3 font-semibold text-sm">
                          Order Total
                        </td>
                        <td className="pt-3 text-right font-bold text-[#1B4D2E]">
                          {formatMoney(modal.total)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                ) : (
                  <p className="text-gray-400 text-sm">No items found.</p>
                )}
              </div>

              {modal.notes && (
                <div className="bg-amber-50 rounded-xl p-4">
                  <p className="text-xs font-semibold text-amber-700 mb-1">
                    Notes / Delivery Instructions
                  </p>
                  <p className="text-sm text-amber-800">{modal.notes}</p>
                </div>
              )}

              {!isAccounts && modal.customer_id && (
                <div className="flex justify-end">
                  <LogFollowUpButton onClick={() => openFollowUp(modal)} />
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Order status</h3>
                  <OrderStatusControl
                    orderId={modal.id}
                    status={modal.status}
                    role={role}
                    notify={showToast}
                    onChanged={(status) => applyChange(modal.id, { status })}
                  />
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Payment</h3>
                  <div className="flex flex-col gap-1.5">
                    <span
                      className={`w-fit text-xs font-medium px-2 py-1 rounded-full border ${
                        PAYMENT_COLORS[modal.payment_status ?? "unpaid"] ?? PAYMENT_COLORS.unpaid
                      }`}
                    >
                      {formatLabel(modal.payment_status ?? "unpaid")}
                    </span>
                    <PaymentStatusControl
                      orderId={modal.id}
                      paymentMethod={modal.payment_method}
                      paymentStatus={modal.payment_status}
                      role={role}
                      notify={showToast}
                      onChanged={(payment_status) => applyChange(modal.id, { payment_status })}
                    />
                  </div>
                </div>
              </div>

              <OrderHistory orderId={modal.id} refreshKey={historyKey} />
            </div>
          </div>
        </div>
      )}

      {logging && (
        <LogFollowUpModal
          customer={logging.customer}
          defaultOrderId={logging.orderId}
          onClose={() => setLogging(null)}
          onSaved={() => {
            setLogging(null);
            showToast("Follow-up saved");
            load(true);
          }}
        />
      )}
      {drawerCustomerId && (
        <CustomerDrawer customerId={drawerCustomerId} onClose={() => setDrawerCustomerId(null)} onChanged={() => load(true)} />
      )}
      {toast}
    </div>
  );
}