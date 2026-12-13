"use client";

import { useState, Suspense, useEffect, useRef } from "react";
import { useCart, useVerifyCartBundles } from "@/lib/cartStore";
import EndedOfferNotice from "@/components/promo/EndedOfferNotice";
import { useAuth } from "@/context/AuthContext";
import { useActiveCompany } from "@/context/ActiveCompanyContext";
import { useCartAvailability } from "@/components/ProductAvailability";
import { getMinOrderTotal } from "@/lib/orderRules";
import { useLanguage } from "@/context/LanguageContext";
import { areaLabel, cartonsLabel, formatAmount, formatMoney } from "@/lib/catalog-labels";
import { clearOrderVia, orderSource, signupSource } from "@/lib/source";
import { track } from "@/lib/track";
import { supabase } from "@/lib/supabase";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ShoppingBag, Loader2, LogIn } from "lucide-react";

type FormState = {
  businessName: string;
  contactName: string;
  phone: string;
  address: string;
  area: string;
  paymentMethod: string;
  notes: string;
};

const AREAS = ["Cairo", "Giza", "Alexandria", "New Cairo", "Sheikh Zayed", "6th of October", "Sharm El Sheikh", "Hurghada", "Mansoura", "Other"];

// customers.address is stored as "street, area". Split it back for pre-filling, dropping any area suffixes
// that older checkouts appended repeatedly ("street, Cairo, Cairo, Cairo" → street "street", area "Cairo").
function splitAddress(saved: string | null | undefined): { street: string; area: string | null } {
  let street = (saved ?? "").trim();
  if (AREAS.includes(street)) return { street: "", area: street };
  let area: string | null = null;
  for (;;) {
    const m = street.match(/^(.*\S)\s*,\s*([^,]+)$/);
    if (!m || !AREAS.includes(m[2].trim())) break;
    area ??= m[2].trim(); // the last segment is the most recently chosen area
    street = m[1].trim();
  }
  return { street, area };
}

function joinAddress(street: string, area: string) {
  const s = street.trim();
  return s ? `${s}, ${area}` : area;
}


const emptyForm: FormState = {
  businessName: "", contactName: "", phone: "",
  address: "", area: "Cairo", paymentMethod: "cash", notes: "",
};

function CheckoutContent() {
  const { items, total, count, clear, vatTotal, totalInclVat, bundleLines, isEmpty, dropEndedBundles } = useCart();
  useVerifyCartBundles();
  const { user } = useAuth();
  const { companies, activeCompany, setActiveCompanyId } = useActiveCompany();
  const { toast: availabilityToast, recheck } = useCartAvailability();
  // Checked against the subtotal before the first-order discount
  const MIN_ORDER_TOTAL = getMinOrderTotal();
  const { t, pick, lang } = useLanguage();
  const minAmount = formatAmount(MIN_ORDER_TOTAL);

  // begin_checkout once per visit, after the cart has loaded
  const checkoutTracked = useRef(false);
  useEffect(() => {
    if (checkoutTracked.current || count === 0) return;
    checkoutTracked.current = true;
    track("begin_checkout", { cart_value: Math.round(total * 100) / 100 });
  }, [count, total]);
  const router = useRouter();
  const searchParams = useSearchParams();

  const [form, setForm] = useState<FormState>({ ...emptyForm, notes: searchParams.get("notes") ?? "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Group buyers (2+ companies on one login) must explicitly pick the company for this order
  const multiCompany = companies.length > 1;
  const [chosenCompanyId, setChosenCompanyId] = useState("");
  const company = multiCompany ? (companies.find((c) => c.id === chosenCompanyId) ?? null) : activeCompany;

  // Pre-fill from the ordering company; credit companies default to the Credit option
useEffect(() => {
  if (!company) return;

  const saved = splitAddress(company.address);

  const timer = window.setTimeout(() => {
    setForm((f) => ({
      ...f,
      businessName: company.business_name ?? f.businessName,
      contactName: company.name ?? f.contactName,
      phone: company.phone ?? f.phone,
      address: company.address ? saved.street : f.address,
      area: saved.area ?? f.area,
      paymentMethod: company.is_credit ? "credit" : f.paymentMethod === "credit" ? "cash" : f.paymentMethod,
    }));
  }, 0);

  return () => window.clearTimeout(timer);
}, [company]);

  function set(field: keyof FormState, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function submitOrder() {
  if (total < MIN_ORDER_TOTAL) {
    setError(t("cart.minOrder", { amount: minAmount }));
    return;
  }

  if (multiCompany && !company) {
    setError(t("checkout.errCompany"));
    return;
  }

  if (!form.businessName || !form.contactName || !form.phone || !form.address) {
    setError(t("checkout.errRequired"));
    return;
  }

  if (form.paymentMethod === "credit" && !company?.is_credit) {
    setError(t("checkout.errCredit"));
    return;
  }

  setError(null);
  setLoading(true);

  // 0a — year-end bundles: make sure every bundle in the cart is still live (fresh read, no cache)
  if (bundleLines.length > 0) {
    let liveIds: string[] | null = null;
    try {
      const res = await fetch("/api/promo", { cache: "no-store" });
      const data = res.ok ? ((await res.json()) as { bundles?: { id: string }[] }) : null;
      liveIds = data?.bundles ? data.bundles.map((b) => b.id) : null;
    } catch {
      liveIds = null;
    }
    if (!liveIds) {
      setError(t("promo.errCheck"));
      setLoading(false);
      return;
    }
    if (dropEndedBundles(liveIds) > 0) {
      setError(t("promo.ended"));
      setLoading(false);
      return;
    }
  }

  // 0b — re-check stock / coming-soon against the database right before ordering
  const { removed, error: availabilityError } = await recheck(items.map((i) => i.product.id));
  if (availabilityError) {
    setError(t("checkout.errAvailability"));
    setLoading(false);
    return;
  }
  if (removed.length > 0) {
    setError(t("checkout.errRemoved"));
    setLoading(false);
    return;
  }

  try {
    // 1 — resolve customer ID (the ordering company for logged-in users)
    let customerId: string;

    if (user) {
      if (company) {
        const { error: updateCustomerError } = await supabase
          .from("customers")
          .update({
            name: form.contactName,
            business_name: form.businessName,
            phone: form.phone,
            address: joinAddress(form.address, form.area),
          })
          .eq("id", company.id);

        if (updateCustomerError) throw new Error(updateCustomerError.message);
        customerId = company.id;
      } else {
        const { data: newCustomer, error: custErr } = await supabase
          .from("customers")
          .insert({
            user_id: user.id,
            name: form.contactName,
            business_name: form.businessName,
            phone: form.phone,
            email: user.email ?? null,
            address: joinAddress(form.address, form.area),
            signup_source: signupSource(),
          })
          .select("id")
          .single();

        if (custErr) throw new Error(custErr.message);
        customerId = newCustomer.id;
      }
    } else {
      const { data: newCustomer, error: custErr } = await supabase
        .from("customers")
        .insert({
          name: form.contactName,
          business_name: form.businessName,
          phone: form.phone,
          address: joinAddress(form.address, form.area),
          signup_source: signupSource(),
        })
        .select("id")
        .single();

      if (custErr) throw new Error(custErr.message);

      customerId = (newCustomer as { id: string }).id;
    }

    // 2 — insert order (with where the customer came from and whether the cart was a reorder)
    const source = orderSource();
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .insert({
        customer_id: customerId,
        status: "pending",
        total,
        payment_method: form.paymentMethod,
        // for credit the database also forces payment_status = 'unpaid' and credit_status = 'checking'
        payment_status: form.paymentMethod === "paymob" ? "pending" : "unpaid",
        notes: [form.notes, `Payment: ${form.paymentMethod}`].filter(Boolean).join(" | ") || null,
        source,
      })
      .select("id")
      .single();

    if (orderErr) throw new Error(orderErr.message);

    // 3 — insert order items
    const itemRows = items.map(({ product, quantity }) => ({
      order_id: order.id,
      product_id: parseInt(product.id, 10),
      product_name: product.nameEn,
      quantity,
      unit_price: product.pricePerCarton,
      subtotal: product.pricePerCarton * quantity,
    }));

    if (itemRows.length > 0) {
      const { error: itemErr } = await supabase.from("order_items").insert(itemRows);
      if (itemErr) throw new Error(itemErr.message);
    }

    // 3b — year-end bundles. The database function is the only way to insert free cartons (0 EGP) and
    // discounted bundle lines, and it only works on this pending order within 30 minutes of creating it.
    for (const { bundle, entry } of bundleLines) {
      const { error: bundleErr } = await supabase.rpc("add_bundle_to_order", {
        p_order: order.id,
        p_bundle: bundle.id,
        p_qty: entry.qty,
      });
      if (bundleErr) {
        console.error("[checkout] add_bundle_to_order failed", bundle.id, bundleErr.message);
        // Stop here: no payment is started for an order that is missing its bundle.
        // NOTE: the order row already exists and customers cannot cancel it (only admins can change
        // orders.status), so it stays pending/unpaid for staff to cancel.
        // Drop the bundle from the cart if it has ended, so a retry doesn't hit the same error
        fetch("/api/promo", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((data: { bundles?: { id: string }[] } | null) => {
            if (data?.bundles) dropEndedBundles(data.bundles.map((b) => b.id));
          })
          .catch(() => {});
        throw new Error(t("promo.unavailable"));
      }
    }

    // 3c — the database recalculates total / VAT after the items go in; that is the amount that counts.
    // (Paymob reads it server-side too; guests can't read orders back, so fall back to the cart preview.)
    const { data: dbTotals } = await supabase
      .from("orders")
      .select("total, vat_amount, total_incl_vat")
      .eq("id", order.id)
      .maybeSingle();
    const finalTotalInclVat = dbTotals?.total_incl_vat ?? totalInclVat;

    track("purchase", {
      order_ref: order.id.slice(0, 8).toUpperCase(),
      value: Math.round(finalTotalInclVat * 100) / 100,
      payment_method: form.paymentMethod,
      via: source.via,
    });
    clearOrderVia();

    // 4 — if Paymob, create payment intention and redirect
    if (form.paymentMethod === "paymob") {
      // Amount is computed server-side from the DB — only send orderId + auth token
      const { data: { session } } = await supabase.auth.getSession();
      const accessToken = session?.access_token;

      const response = await fetch("/api/paymob/create-intention", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({ orderId: order.id }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || t("checkout.errPaymob"));
      }

      if (!data.checkoutUrl) {
        throw new Error(t("checkout.errPaymob"));
      }

      clear();
      window.location.href = data.checkoutUrl;
      return;
    }

    // 5 — cash / credit: normal flow (credit is checked against Odoo in the background)
    clear();
    router.push(`/order-confirmation/${order.id}`);
  } catch (err: unknown) {
    setError(err instanceof Error ? err.message : t("common.error"));
    setLoading(false);
  }
}

  if (isEmpty) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="max-w-sm mx-auto px-4 text-center">
          <div className="w-16 h-16 bg-[#F7F7F5] rounded-2xl flex items-center justify-center mx-auto mb-5">
            <ShoppingBag size={28} className="text-gray-300" />
          </div>
          <h1 className="text-xl font-bold text-[#111111] mb-2">{t("checkout.emptyTitle")}</h1>
          <p className="text-gray-500 text-sm mb-6">{t("checkout.emptyDesc")}</p>
          <Link href="/products" className="inline-flex items-center gap-2 bg-[#1B4D2E] text-white font-semibold px-6 py-3 rounded-lg hover:bg-[#163d24] transition-colors text-sm">
            {t("common.shopNow")}
          </Link>
        </div>
        {availabilityToast}
      </div>
    );
  }

  const inp = "w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-[#1B4D2E] transition-colors bg-white";
  const lbl = "block text-xs font-medium text-gray-500 mb-1.5";
  const req = <span className="text-red-400 ms-0.5">*</span>;

  return (
    <div className="min-h-screen bg-white">
      <div className="bg-[#F7F7F5] border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <Link href="/cart" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#1B4D2E] font-medium transition-colors">
            <ArrowLeft size={15} className="rtl:rotate-180" /> {t("checkout.back")}
          </Link>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-2xl font-bold text-[#111111] mb-6">{t("checkout.title")}</h1>

        {/* Guest banner */}
        {!user && (
          <div className="mb-6 flex items-center gap-3 bg-[#E8F5E9] border border-green-200 rounded-xl px-4 py-3">
            <LogIn size={16} className="text-[#1B4D2E] flex-shrink-0" />
            <p className="text-sm text-[#1B4D2E]">
              <Link href="/account/login" className="font-semibold hover:underline">{t("checkout.guestSignIn")}</Link> {t("checkout.guestRest")}
            </p>
          </div>
        )}

        {error && (
          <div role="alert" className="mb-6 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>
        )}
        {!error && <EndedOfferNotice className="mb-6" />}

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">
          {/* ── Form ─────────────────────────────────────────────────────── */}
          <div className="lg:col-span-3 space-y-8">
            {/* Company choice — required for logins with several companies */}
            {multiCompany && (
              <section>
                <h2 className="text-sm font-semibold text-[#111111] uppercase tracking-wider mb-4 pb-2 border-b border-gray-100">
                  {t("checkout.chooseCompany")}
                </h2>
                <label className={lbl}>{t("checkout.whichCompany")} {req}</label>
                <select
                  value={chosenCompanyId}
                  onChange={(e) => {
                    setChosenCompanyId(e.target.value);
                    if (e.target.value) setActiveCompanyId(e.target.value);
                  }}
                  dir="auto"
                  className={`${inp} ${!company ? "border-amber-300 bg-amber-50/40" : ""}`}
                >
                  <option value="">{t("checkout.chooseCompanyOption")}</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.business_name}
                    </option>
                  ))}
                </select>
              </section>
            )}

            {/* Business & Contact */}
            <section>
              <h2 className="text-sm font-semibold text-[#111111] uppercase tracking-wider mb-4 pb-2 border-b border-gray-100">{t("checkout.business")}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className={lbl}>{t("checkout.businessName")} {req}</label>
                  <input type="text" value={form.businessName} onChange={(e) => set("businessName", e.target.value)} className={inp} placeholder={t("checkout.businessPh")} />
                </div>
                <div className="sm:col-span-2">
                  <label className={lbl}>{t("checkout.contactName")} {req}</label>
                  <input type="text" value={form.contactName} onChange={(e) => set("contactName", e.target.value)} className={inp} placeholder={t("checkout.contactPh")} />
                </div>
                <div className="sm:col-span-2">
                  <label className={lbl}>{t("checkout.phone")} {req}</label>
                  <input type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} className={inp} dir="ltr" placeholder="+20 10 xxxx xxxx" />
                </div>
              </div>
            </section>

            {/* Delivery */}
            <section>
              <h2 className="text-sm font-semibold text-[#111111] uppercase tracking-wider mb-4 pb-2 border-b border-gray-100">{t("checkout.delivery")}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className={lbl}>{t("checkout.street")} {req}</label>
                  <input type="text" value={form.address} onChange={(e) => set("address", e.target.value)} className={inp} placeholder={t("checkout.streetPh")} />
                </div>
                <div className="sm:col-span-2">
                  <label className={lbl}>{t("checkout.area")}</label>
                  <select value={form.area} onChange={(e) => set("area", e.target.value)} className={inp}>
                    {AREAS.map((a) => <option key={a} value={a}>{areaLabel(a, lang)}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className={lbl}>{t("checkout.deliveryNotes")}</label>
                  <textarea rows={2} value={form.notes} onChange={(e) => set("notes", e.target.value)} className={`${inp} resize-none`} placeholder={t("checkout.deliveryNotesPh")} />
                </div>
              </div>
            </section>

            {/* Payment method */}
            <section>
              <h2 className="text-sm font-semibold text-[#111111] uppercase tracking-wider mb-4 pb-2 border-b border-gray-100">{t("checkout.payment")}</h2>
              <div className="space-y-2">
                {[
                  ...(company?.is_credit
                    ? [
                        {
                          value: "credit",
                          label: t("checkout.credit"),
                          desc: company.credit_terms
                            ? t("checkout.creditTerms", { terms: company.credit_terms })
                            : t("checkout.creditDefault"),
                        },
                      ]
                    : []),
                  { value: "cash", label: t("checkout.cash"), desc: t("checkout.cashDesc") },
                  { value: "paymob", label: t("checkout.paymob"), desc: t("checkout.paymobDesc") },
                    ].map(({ value, label, desc }) => (
                  <label key={value} className={`flex items-start gap-3 p-4 border rounded-xl cursor-pointer transition-colors ${form.paymentMethod === value ? "border-[#1B4D2E] bg-[#1B4D2E]/5" : "border-gray-200 hover:border-gray-300"}`}>
                    <input
                      type="radio"
                      name="payment"
                      value={value}
                      checked={form.paymentMethod === value}
                      onChange={() => set("paymentMethod", value)}
                      className="mt-0.5 accent-[#1B4D2E]"
                    />
                    <div>
                      <p className="text-sm font-semibold text-[#111111]">{label}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{desc}</p>
                      {value === "paymob" && form.paymentMethod === "paymob" && (
                        <p className="text-xs font-semibold text-[#1B4D2E] mt-1">
                          {t("checkout.youllPay", { amount: formatMoney(totalInclVat) })}
                        </p>
                      )}
                    </div>
                  </label>
                ))}
              </div>
            </section>
 
            <button
              onClick={submitOrder}
              disabled={loading || total < MIN_ORDER_TOTAL}
              className="w-full bg-[#1B4D2E] text-white font-semibold py-3.5 rounded-lg hover:bg-[#163d24] transition-colors text-sm flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> {t("checkout.placing")}
                </>
              ) : total < MIN_ORDER_TOTAL ? (
                <span>{t("cart.minOrderBtn", { amount: minAmount })}</span>
              ) : (
                form.paymentMethod === "paymob" ? t("checkout.payOnline") : form.paymentMethod === "credit" ? t("checkout.placeCredit") : t("checkout.place")
              )}
            </button>
            <p className="text-xs text-gray-400 text-center -mt-4">{t("checkout.terms")}</p>
          </div>

          {/* ── Order summary ─────────────────────────────────────────────── */}
          <div className="lg:col-span-2">
            <div className="bg-[#F7F7F5] rounded-xl p-5 border border-gray-200 sticky top-24">
              <h2 className="text-sm font-bold text-[#111111] uppercase tracking-wider mb-4">{t("cart.summary")}</h2>
              {user && (multiCompany || company) && (
                <div className="mb-4 rounded-lg border border-gray-200 bg-white px-3 py-2">
                  <p className="text-[11px] text-gray-400">
                    {t("nav.orderingFor")}
                  </p>
                  <p className={`text-sm font-semibold ${company ? "text-[#111111]" : "text-amber-700"}`} dir="auto">
                    {company?.business_name ?? t("checkout.chooseFirst")}
                  </p>
                </div>
              )}
              <div className="space-y-2 mb-4 max-h-72 overflow-y-auto">
                {items.map(({ product, quantity }) => (
                  <div key={product.id} className="flex justify-between text-xs">
                    <span className="text-gray-600 truncate me-3 leading-snug">
                      {pick(product.nameEn, product.nameAr)}
                      <span className="text-gray-400"> × {quantity}</span>
                      {(product.vatRate ?? 0.14) === 0 && (
                        <span className="ms-1 bg-gray-100 text-gray-500 px-1 py-0.5 rounded text-[10px]">{t("cart.vatExempt")}</span>
                      )}
                    </span>
                    <span className="font-semibold flex-shrink-0">{t("common.money", { amount: formatMoney(product.pricePerCarton * quantity) })}</span>
                  </div>
                ))}
                {bundleLines.map(({ bundle, entry }) => (
                  <div key={bundle.id} className="text-xs rounded-lg border border-[#1B4D2E]/20 bg-white px-2.5 py-2">
                    <div className="flex justify-between gap-3">
                      <span className="font-semibold text-[#111111] leading-snug">
                        {pick(bundle.name_en, bundle.name_ar)}
                        <span className="text-gray-400 font-normal"> × {entry.qty}</span>
                      </span>
                      <span className="font-semibold flex-shrink-0">{t("common.money", { amount: formatMoney(bundle.customer_pays * entry.qty) })}</span>
                    </div>
                    <ul className="mt-1 space-y-0.5 text-gray-500">
                      {[...bundle.items]
                        .sort((a, b) => (a.role === "free" ? 1 : 0) - (b.role === "free" ? 1 : 0))
                        .map((i) => (
                          <li key={`${i.role}-${i.product_id}`} className="flex justify-between gap-3">
                            <span className="truncate">
                              {pick(i.name_en, i.name_ar)} × {i.cartons * entry.qty}
                            </span>
                            {i.role === "free" && <span className="font-bold text-[#177A41] flex-shrink-0">{t("promo.free")}</span>}
                          </li>
                        ))}
                    </ul>
                  </div>
                ))}
              </div>
              <div className="border-t border-gray-200 pt-3 space-y-2 text-sm">
                <div className="flex justify-between text-gray-500">
                  <span>{t("cart.subtotalCartons", { cartons: cartonsLabel(count, t) })}</span>
                  <span className="font-semibold text-[#111111]">{t("common.money", { amount: formatMoney(total) })}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>{items.some(i => (i.product.vatRate ?? 0.14) === 0) && items.some(i => (i.product.vatRate ?? 0.14) > 0) ? t("cart.vatMixed") : t("cart.vat")}</span>
                  <span className="font-semibold text-[#111111]">{t("common.money", { amount: formatMoney(vatTotal) })}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>{t("cart.shipping")}</span>
                  <span className="text-[#1B4D2E] font-medium">{t("cart.shippingTbc")}</span>
                </div>
                <div className="flex justify-between font-bold text-sm pt-2 border-t border-gray-200">
                  <span>{t("cart.total")}</span>
                  <span className="text-[#1B4D2E]">{t("common.money", { amount: formatMoney(totalInclVat) })}</span>
                </div>

                {total < MIN_ORDER_TOTAL && (
                  <p className="mt-3 text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {t("cart.minOrder", { amount: minAmount })}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      {availabilityToast}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white flex items-center justify-center text-gray-400 text-sm" />}>
      <CheckoutContent />
    </Suspense>
  );
}
