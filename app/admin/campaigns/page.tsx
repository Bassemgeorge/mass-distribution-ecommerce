"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Megaphone, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { formatMoney } from "@/lib/catalog-labels";

// Admin-only (layout: canAccess → admin; database: promo_* write policies require is_admin()).

interface Campaign {
  id: string;
  name_en: string;
  name_ar: string | null;
  starts_at: string;
  ends_at: string;
  active: boolean;
}

interface BundleProduct {
  name_en: string | null;
  is_active: boolean | null;
  stock: number | null;
  coming_soon: boolean | null;
  carton_price: number | null;
}

interface BundleRow {
  id: string;
  campaign_id: string;
  name_en: string;
  badge_en: string | null;
  discount_rate: number;
  sort_order: number;
  active: boolean;
  promo_bundle_items: { role: "paid" | "free"; cartons: number; product_id: number; products: BundleProduct | BundleProduct[] | null }[];
}

const cairo = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    timeZone: "Africa/Cairo",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const productOf = (p: BundleProduct | BundleProduct[] | null) => (Array.isArray(p) ? p[0] : p) ?? null;

function Switch({ on, onClick, disabled, label }: { on: boolean; onClick: () => void; disabled?: boolean; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
        on ? "bg-[#1B4D2E]" : "bg-gray-300"
      }`}
    >
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-5" : "translate-x-0.5"}`} />
    </button>
  );
}

export default function AdminCampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [bundles, setBundles] = useState<BundleRow[]>([]);
  const [liveIds, setLiveIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmCampaign, setConfirmCampaign] = useState<string | null>(null);
  const [now, setNow] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [c, b, l] = await Promise.all([
      supabase.from("promo_campaigns").select("id, name_en, name_ar, starts_at, ends_at, active").order("starts_at"),
      supabase
        .from("promo_bundles")
        .select("id, campaign_id, name_en, badge_en, discount_rate, sort_order, active, promo_bundle_items ( role, cartons, product_id, products ( name_en, is_active, stock, coming_soon, carton_price ) )")
        .order("sort_order"),
      supabase.from("promo_bundles_live").select("id"),
    ]);
    const err = c.error ?? b.error ?? l.error;
    if (err) setError(err.message);
    setCampaigns((c.data as Campaign[] | null) ?? []);
    setBundles((b.data as unknown as BundleRow[] | null) ?? []);
    setLiveIds(new Set(((l.data as { id: string }[] | null) ?? []).map((r) => r.id)));
    setNow(Date.now());
    setLoading(false);
  }, []);

  useEffect(() => {
    // Initial load; state is set after the requests resolve
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function setCampaignActive(id: string, active: boolean) {
    setConfirmCampaign(null);
    setBusy(id);
    const { error: e } = await supabase.from("promo_campaigns").update({ active }).eq("id", id);
    if (e) setError(e.message);
    await load();
    setBusy(null);
  }

  async function setBundleActive(id: string, active: boolean) {
    setBusy(id);
    const { error: e } = await supabase.from("promo_bundles").update({ active }).eq("id", id);
    if (e) setError(e.message);
    await load();
    setBusy(null);
  }

  function whyNotLive(b: BundleRow, c: Campaign | undefined): string {
    if (!c) return "No campaign";
    if (!c.active) return "Campaign is off";
    if (now < Date.parse(c.starts_at)) return `Starts ${cairo(c.starts_at)}`;
    if (now >= Date.parse(c.ends_at)) return "Campaign ended";
    if (!b.active) return "Bundle is off";
    // Same rules as promo_bundles_live: active, not coming soon, stock > 0 (empty = 0), carton price > 0
    const reason = (p: BundleProduct | null) =>
      !p || !p.is_active
        ? "inactive"
        : p.coming_soon
          ? "coming soon"
          : (p.stock ?? 0) <= 0
            ? "out of stock"
            : !(Number(p.carton_price) > 0)
              ? "no price"
              : null;
    const blocked = b.promo_bundle_items
      .map((i) => ({ i, p: productOf(i.products) }))
      .map(({ i, p }) => ({ i, p, why: reason(p) }))
      .filter(({ why }) => why);
    if (blocked.length) {
      return `Not orderable: ${blocked.map(({ i, p, why }) => `${p?.name_en ?? `#${i.product_id}`} (${why})`).join(", ")}`;
    }
    return "Not live";
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#111111] flex items-center gap-2">
            <Megaphone size={18} className="text-[#1B4D2E]" /> Campaigns
          </h1>
          <p className="text-gray-400 text-sm">The storefront picks up changes within about a minute.</p>
        </div>
        <button onClick={load} disabled={loading} className="flex items-center gap-2 text-sm text-gray-500 hover:text-[#1B4D2E] transition-colors">
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {loading && campaigns.length === 0 ? (
        <div className="flex justify-center py-10">
          <Loader2 size={20} className="animate-spin text-gray-300" />
        </div>
      ) : campaigns.length === 0 ? (
        <p className="text-sm text-gray-400">No campaigns.</p>
      ) : (
        campaigns.map((c) => {
          const cb = bundles.filter((b) => b.campaign_id === c.id);
          const liveCount = cb.filter((b) => liveIds.has(b.id)).length;
          return (
            <section key={c.id} className="rounded-xl border border-gray-200 bg-white">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-100 p-5">
                <div>
                  <p className="text-xs font-mono text-gray-400">{c.id}</p>
                  <h2 className="text-lg font-bold text-[#111111]">{c.name_en}</h2>
                  {c.name_ar && <p className="text-sm text-gray-500" dir="rtl" lang="ar">{c.name_ar}</p>}
                  <p className="mt-1 text-sm text-gray-500">
                    {cairo(c.starts_at)} → {cairo(c.ends_at)} <span className="text-gray-400">(Cairo)</span>
                  </p>
                  <p className="mt-1 text-sm">
                    <span className={liveCount > 0 ? "font-semibold text-[#177A41]" : "text-gray-500"}>
                      {liveCount} of {cb.length} bundles live on the site
                    </span>
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-gray-600">{c.active ? "Active" : "Off"}</span>
                    <Switch
                      on={c.active}
                      disabled={busy === c.id}
                      label={`Campaign ${c.id} active`}
                      onClick={() => (c.active ? setCampaignActive(c.id, false) : setConfirmCampaign(c.id))}
                    />
                  </div>
                  {confirmCampaign === c.id && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 max-w-xs">
                      <p>Turn this campaign on? Its bundles go live for all customers (between the dates above).</p>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          onClick={() => setCampaignActive(c.id, true)}
                          className="rounded-md bg-[#1B4D2E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163d24]"
                        >
                          Turn on
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCampaign(null)}
                          className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 text-xs text-gray-400">
                      <th className="px-5 py-2 text-left font-medium">Bundle</th>
                      <th className="px-3 py-2 text-left font-medium">Items</th>
                      <th className="px-3 py-2 text-left font-medium">Site status</th>
                      <th className="px-5 py-2 text-right font-medium">Active</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {cb.map((b) => {
                      const live = liveIds.has(b.id);
                      return (
                        <tr key={b.id} className="align-top">
                          <td className="px-5 py-3">
                            <p className="font-mono text-xs text-gray-400">{b.id}</p>
                            <p className="font-medium text-[#111111]">{b.name_en}</p>
                            {b.badge_en && (
                              <span className="mt-1 inline-block rounded-full bg-[#1B4D2E] px-2 py-0.5 text-[10px] font-bold text-white">{b.badge_en}</span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-xs text-gray-600">
                            {[...b.promo_bundle_items]
                              .sort((x, y) => (x.role === "free" ? 1 : 0) - (y.role === "free" ? 1 : 0))
                              .map((i) => {
                                const p = productOf(i.products);
                                return (
                                  <p key={`${i.role}-${i.product_id}`}>
                                    {i.role === "free" ? <span className="font-bold text-[#177A41]">FREE </span> : null}
                                    {i.cartons} × {p?.name_en ?? `#${i.product_id}`}
                                    {p?.carton_price != null && <span className="text-gray-400"> · {formatMoney(p.carton_price)}/ctn</span>}
                                  </p>
                                );
                              })}
                            {b.discount_rate > 0 && <p className="font-semibold text-[#177A41]">−{Math.round(b.discount_rate * 100)}% on paid lines</p>}
                          </td>
                          <td className="px-3 py-3 text-xs">
                            {live ? (
                              <span className="rounded-full bg-green-50 px-2 py-0.5 font-semibold text-[#177A41] border border-green-200">Live</span>
                            ) : (
                              <span className="text-gray-500">{whyNotLive(b, c)}</span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <Switch on={b.active} disabled={busy === b.id} label={`Bundle ${b.id} active`} onClick={() => setBundleActive(b.id, !b.active)} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
