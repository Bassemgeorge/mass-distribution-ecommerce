"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useActiveCompany } from "@/context/ActiveCompanyContext";
import CompanySwitcher from "@/components/CompanySwitcher";
import { displayEmail } from "@/lib/identity";
import { supabase } from "@/lib/supabase";
import { useLanguage } from "@/context/LanguageContext";
import type { MessageKey } from "@/locales/en";
import { formatAmount } from "@/lib/catalog-labels";
import { ShoppingBag, Clock, DollarSign, CalendarDays, LogOut, ChevronRight, Loader2, PackageSearch } from "lucide-react";

interface Order {
  id: string;
  created_at: string;
  total: number;
  status: string;
  items_count?: number;
}

const STATUS_COLORS: Record<string, string> = {
  pending:    "bg-yellow-50 text-yellow-700 border-yellow-200",
  confirmed:  "bg-blue-50 text-blue-700 border-blue-200",
  processing: "bg-purple-50 text-purple-700 border-purple-200",
  delivered:  "bg-green-50 text-[#1B4D2E] border-green-200",
  cancelled:  "bg-red-50 text-red-700 border-red-200",
};

export default function DashboardPage() {
  const { user, loading, signOut } = useAuth();
  const { activeCompany: customer, companies, loading: companiesLoading } = useActiveCompany();
  const router = useRouter();
  const { t, lang } = useLanguage();
  const dateLocale = lang === "ar" ? "ar-EG-u-nu-latn" : "en-EG";
  const money = (n: number) => t("common.egp", { amount: formatAmount(n ?? 0) });
  const statusLabel = (st: string) => {
    const key = `status.${st}` as MessageKey;
    const label = t(key);
    return label === key ? st.charAt(0).toUpperCase() + st.slice(1) : label;
  };
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const companyIdsKey = companies.map((c) => c.id).join(",");

  useEffect(() => {
    if (!loading && !user) router.replace("/account/login");
  }, [user, loading, router]);

  useEffect(() => {
    if (!user || companiesLoading) return;
    const ids = companyIdsKey ? companyIdsKey.split(",") : [];
    if (ids.length === 0) {
      setOrders([]);
      setOrdersLoading(false);
      return;
    }
    supabase
      .from("orders")
      .select("id, created_at, total, status")
      .in("customer_id", ids)
      .order("created_at", { ascending: false })
      .limit(5)
      .then(({ data }) => {
        setOrders((data as Order[]) ?? []);
        setOrdersLoading(false);
      });
  }, [user, companiesLoading, companyIdsKey]);

  const visibleEmail = displayEmail(customer?.email) ?? displayEmail(user?.email);

  async function handleSignOut() {
    await signOut();
    router.push("/");
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center">
        <Loader2 size={24} className="animate-spin text-[#1B4D2E]" />
      </div>
    );
  }

  const totalOrders = orders.length;
  const pendingOrders = orders.filter((o) => o.status === "pending" || o.status === "confirmed").length;
  const totalSpent = orders.reduce((s, o) => s + (o.total ?? 0), 0);
  const memberSince = customer?.created_at
    ? new Date(customer.created_at).toLocaleDateString(dateLocale, { month: "long", year: "numeric" })
    : "—";

  return (
    <div className="min-h-screen bg-[#F7F7F5]">
      {/* Header */}
      <div className="bg-[#111111] text-white">
        <div className="max-w-5xl mx-auto px-4 py-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-gray-400 mb-1">{t("dash.welcome")}</p>
              <h1 className="text-2xl font-bold" dir="auto">{customer?.business_name ?? visibleEmail ?? t("nav.myAccount")}</h1>
              {customer?.name && <p className="text-gray-400 text-sm mt-1" dir="auto">{customer.name}</p>}
              {companies.length > 1 && (
                <div className="mt-4 max-w-xs">
                  <CompanySwitcher dark />
                </div>
              )}
            </div>
            <button onClick={handleSignOut} className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors text-sm bg-white/10 hover:bg-white/20 px-3 py-2 rounded-lg">
              <LogOut size={14} /> {t("nav.signOut")}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: t("dash.totalOrders"), value: totalOrders, icon: ShoppingBag },
            { label: t("dash.pending"), value: pendingOrders, icon: Clock },
            { label: t("dash.totalSpent"), value: money(totalSpent), icon: DollarSign },
            { label: t("dash.memberSince"), value: memberSince, icon: CalendarDays },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="bg-white rounded-xl border border-gray-200 p-5">
              <div className="w-9 h-9 rounded-lg bg-[#E8F5E9] flex items-center justify-center mb-3">
                <Icon size={18} className="text-[#1B4D2E]" />
              </div>
              <p className="text-2xl font-bold text-[#111111]">{value}</p>
              <p className="text-xs text-gray-400 mt-0.5">{label}</p>
            </div>
          ))}
        </div>

        {/* Recent Orders */}
        <div className="bg-white rounded-xl border border-gray-200">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-[#111111]">{t("dash.recentOrders")}</h2>
            <Link href="/account/orders" className="text-xs text-[#1B4D2E] hover:underline flex items-center gap-1">
              {t("dash.viewAll")} <ChevronRight size={12} className="rtl:rotate-180" />
            </Link>
          </div>

          {ordersLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 size={20} className="animate-spin text-gray-300" />
            </div>
          ) : orders.length === 0 ? (
            <div className="text-center py-12">
              <ShoppingBag size={32} className="text-gray-200 mx-auto mb-3" />
              <p className="text-gray-400 text-sm">{t("order.noOrders")}</p>
              <Link href="/products" className="mt-3 inline-block text-sm text-[#1B4D2E] hover:underline">{t("common.browseProducts")} <span className="inline-block rtl:rotate-180">→</span></Link>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {orders.map((order) => (
                <Link key={order.id} href={`/order-confirmation/${order.id}`} className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors group">
                  <div>
                    <p className="text-sm font-medium text-[#111111] group-hover:text-[#1B4D2E] transition-colors">
                      {t("dash.orderNo", { id: order.id.slice(0, 8).toUpperCase() })}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {new Date(order.created_at).toLocaleDateString(dateLocale, { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${STATUS_COLORS[order.status] ?? "bg-gray-50 text-gray-600 border-gray-200"}`}>
                      {statusLabel(order.status)}
                    </span>
                    <span className="text-sm font-semibold text-[#111111]">{money(order.total ?? 0)}</span>
                    <ChevronRight size={14} className="rtl:rotate-180 text-gray-300 group-hover:text-[#1B4D2E] transition-colors" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Account Details */}
        {customer && (
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="font-semibold text-[#111111] mb-5">{t("dash.accountDetails")}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              {[
                { label: t("checkout.businessName"), value: customer.business_name },
                { label: t("checkout.contactName"), value: customer.name },
                { label: t("auth.emailShort"), value: visibleEmail, ltr: true },
                { label: t("dash.loginMobile"), value: customer.login_phone, ltr: true },
                { label: t("checkout.phone"), value: customer.phone, ltr: true },
                { label: t("dash.paymentTerms"), value: customer.is_credit ? t("dash.creditTerms", { terms: customer.credit_terms ?? "" }) : null },
                { label: t("dash.address"), value: customer.address },
              ].map(({ label, value, ltr }) => value ? (
                <div key={label}>
                  <p className="text-xs text-gray-400 mb-0.5">{label}</p>
                  <p className="text-[#111111] font-medium" dir={ltr ? "ltr" : "auto"}>{value}</p>
                </div>
              ) : null)}
            </div>
          </div>
        )}

        {/* Quick Links */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link href="/products" className="flex items-center gap-3 bg-[#1B4D2E] text-white rounded-xl p-5 hover:bg-[#163d24] transition-colors">
            <ShoppingBag size={20} />
            <div>
              <p className="font-semibold text-sm">{t("common.browseProducts")}</p>
              <p className="text-green-300 text-xs">{t("dash.browseSub")}</p>
            </div>
            <ChevronRight size={16} className="ms-auto rtl:rotate-180" />
          </Link>
          <Link href="/account/orders" className="flex items-center gap-3 bg-white border border-gray-200 text-[#111111] rounded-xl p-5 hover:border-[#1B4D2E] transition-colors">
            <Clock size={20} className="text-[#1B4D2E]" />
            <div>
              <p className="font-semibold text-sm">{t("order.historyTitle")}</p>
              <p className="text-gray-400 text-xs">{t("dash.orderHistorySub")}</p>
            </div>
            <ChevronRight size={16} className="ms-auto rtl:rotate-180 text-gray-300" />
          </Link>
          <Link href="/account/requests" className="flex items-center gap-3 bg-white border border-gray-200 text-[#111111] rounded-xl p-5 hover:border-[#1B4D2E] transition-colors md:col-span-2">
            <PackageSearch size={20} className="text-[#1B4D2E]" />
            <div>
              <p className="font-semibold text-sm">{t("nav.myRequests")}</p>
              <p className="text-gray-400 text-xs">{t("dash.requestsSub")}</p>
            </div>
            <ChevronRight size={16} className="ms-auto rtl:rotate-180 text-gray-300" />
          </Link>
        </div>
      </div>
    </div>
  );
}
