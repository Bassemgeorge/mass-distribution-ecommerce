/**
 * lib/promo-types.ts — shared (client + server) types and pure helpers for year-end bundles.
 * Rows come from the Supabase view `promo_bundles_live` (only bundles that are live right now and
 * whose products are all orderable). Server fetch lives in lib/promo.ts.
 */

export type BundleRole = "paid" | "free";

export interface PromoBundleItem {
  product_id: number;
  role: BundleRole;
  cartons: number;
  /** Carton list price, excl. VAT */
  carton_price: number;
  /** Per-piece price, excl. VAT */
  price: number;
  case_count: string | null;
  vat_rate: number;
  name_en: string;
  name_ar: string | null;
  image_url: string | null;
  /** Optional Arabic pack shot (Arabic site); falls back to image_url */
  image_url_ar: string | null;
}

export interface PromoBundle {
  id: string;
  campaign_id: string;
  campaign_name_en: string;
  campaign_name_ar: string | null;
  ends_at: string;
  name_en: string;
  name_ar: string | null;
  /** Short name for tight spaces like the home hero (max ~40 chars); null → fall back to name_en/name_ar */
  short_name_en: string | null;
  short_name_ar: string | null;
  badge_en: string | null;
  badge_ar: string | null;
  discount_rate: number;
  sort_order: number;
  items: PromoBundleItem[];
  paid_value: number;
  free_value: number;
  customer_pays: number;
}

export const BUNDLE_QTY_MIN = 1;
export const BUNDLE_QTY_MAX = 20;

export const clampBundleQty = (n: number) =>
  Math.min(BUNDLE_QTY_MAX, Math.max(BUNDLE_QTY_MIN, Math.round(Number.isFinite(n) ? n : 1)));

const num = (v: unknown) => (typeof v === "number" ? v : Number(v ?? 0) || 0);

/** PostgREST returns numerics as numbers or strings depending on precision; normalise once. */
export function normalizeBundle(row: Record<string, unknown>): PromoBundle {
  const items = (Array.isArray(row.items) ? row.items : []) as Record<string, unknown>[];
  return {
    id: String(row.id),
    campaign_id: String(row.campaign_id),
    campaign_name_en: String(row.campaign_name_en ?? ""),
    campaign_name_ar: (row.campaign_name_ar as string | null) ?? null,
    ends_at: String(row.ends_at),
    name_en: String(row.name_en ?? ""),
    name_ar: (row.name_ar as string | null) ?? null,
    short_name_en: (row.short_name_en as string | null) || null,
    short_name_ar: (row.short_name_ar as string | null) || null,
    badge_en: (row.badge_en as string | null) ?? null,
    badge_ar: (row.badge_ar as string | null) ?? null,
    discount_rate: num(row.discount_rate),
    sort_order: num(row.sort_order),
    items: items.map((i) => ({
      product_id: num(i.product_id),
      role: i.role === "free" ? "free" : "paid",
      cartons: num(i.cartons),
      carton_price: num(i.carton_price),
      price: num(i.price),
      case_count: (i.case_count as string | null) ?? null,
      vat_rate: num(i.vat_rate),
      name_en: String(i.name_en ?? ""),
      name_ar: (i.name_ar as string | null) ?? null,
      image_url: (i.image_url as string | null) || null,
      image_url_ar: (i.image_url_ar as string | null) || null,
    })),
    paid_value: num(row.paid_value),
    free_value: num(row.free_value),
    customer_pays: num(row.customer_pays),
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Paid items first, larger carton counts first (B02: "Pasta ×10 + Olives ×1"). */
export const paidItems = (b: PromoBundle) =>
  b.items.filter((i) => i.role === "paid").sort((a, c) => c.cartons - a.cartons);
export const freeItems = (b: PromoBundle) => b.items.filter((i) => i.role === "free");

export const bundleWorth = (b: PromoBundle) => round2(b.paid_value + b.free_value);
export const bundleSaving = (b: PromoBundle) => round2(b.paid_value - b.customer_pays + b.free_value);
export const bundleSavingPct = (b: PromoBundle) => {
  const worth = bundleWorth(b);
  return worth > 0 ? Math.round((bundleSaving(b) / worth) * 100) : 0;
};

/**
 * VAT preview for one bundle, per item vat_rate (free lines are 0 EGP, so 0 VAT). Only the VAT needs a
 * per-line base; the bundle PRICE is always customer_pays from promo_bundles_live, never recomputed here.
 * The real VAT is set by the database on the order.
 */
export const bundleVat = (b: PromoBundle) =>
  b.items.reduce(
    (s, i) => s + (i.role === "free" ? 0 : round2(i.carton_price * (1 - b.discount_rate)) * i.cartons * i.vat_rate),
    0
  );

export const bundleCartons = (b: PromoBundle) => b.items.reduce((s, i) => s + i.cartons, 0);

/** Total cartons the customer pays for, and gets free. */
export const paidCartons = (b: PromoBundle) => paidItems(b).reduce((s, i) => s + i.cartons, 0);
export const freeCartons = (b: PromoBundle) => freeItems(b).reduce((s, i) => s + i.cartons, 0);

/** Deal strength used to rank bundles: free carton value ÷ bundle price (0 for discount-only bundles). */
export const dealStrength = (b: PromoBundle) => (b.customer_pays > 0 ? b.free_value / b.customer_pays : 0);

/**
 * Bundles shown in the home hero, in this order (approved 2026-12-15 from the deal-strength ranking).
 * Any that are not live are replaced by the next strongest free-carton deals.
 */
export const HERO_BUNDLE_IDS = ["B04", "B01", "B10"];
export const HERO_BUNDLE_COUNT = 3;

export function heroBundles(bundles: PromoBundle[]): PromoBundle[] {
  const picked = HERO_BUNDLE_IDS.map((id) => bundles.find((b) => b.id === id)).filter((b): b is PromoBundle => !!b);
  const rest = bundles
    .filter((b) => !picked.includes(b) && freeCartons(b) > 0)
    .sort((a, c) => dealStrength(c) - dealStrength(a));
  return [...picked, ...rest].slice(0, HERO_BUNDLE_COUNT);
}

export function campaignStats(bundles: PromoBundle[]) {
  return {
    total: bundles.length,
    withFree: bundles.filter((b) => b.items.some((i) => i.role === "free")).length,
    withDiscount: bundles.filter((b) => b.discount_rate > 0).length,
    /** The largest discount among discounted bundles, as a whole percent */
    discountPct: Math.round(Math.max(0, ...bundles.map((b) => b.discount_rate)) * 100),
  };
}

/** Earliest end time across the live bundles (ms since epoch), or null when nothing is live. */
export function campaignEndsAt(bundles: PromoBundle[]): number | null {
  const times = bundles.map((b) => Date.parse(b.ends_at)).filter((t) => Number.isFinite(t));
  return times.length ? Math.min(...times) : null;
}

export const OFFERS_PATH = "/offers";
export const offersHref = (medium: "hero" | "bar" | "nav") =>
  `${OFFERS_PATH}?utm_source=site&utm_medium=${medium}&utm_campaign=countdown_2027`;

// ── Order display ─────────────────────────────────────────────────────────────

export interface BundleRef {
  id: string;
  name_en: string;
  name_ar: string | null;
  badge_en: string | null;
  badge_ar: string | null;
}

export interface OrderLineLike {
  bundle_id?: string | null;
  bundle_role?: BundleRole | null;
  list_price?: number | null;
  /** Many-to-one embed: an object at runtime (typed as an array by the untyped client) */
  promo_bundles?: BundleRef | BundleRef[] | null;
}

export type OrderLineGroup<T> =
  | { kind: "item"; item: T }
  | { kind: "bundle"; bundleId: string; bundle: BundleRef | null; lines: T[] };

/** Keeps normal lines as they are and gathers bundle lines under one heading per bundle (paid first). */
export function groupOrderLines<T extends OrderLineLike>(items: T[]): OrderLineGroup<T>[] {
  const out: OrderLineGroup<T>[] = [];
  const byBundle = new Map<string, Extract<OrderLineGroup<T>, { kind: "bundle" }>>();
  for (const item of items) {
    if (!item.bundle_id) {
      out.push({ kind: "item", item });
      continue;
    }
    let g = byBundle.get(item.bundle_id);
    if (!g) {
      const ref = Array.isArray(item.promo_bundles) ? item.promo_bundles[0] : item.promo_bundles;
      g = { kind: "bundle", bundleId: item.bundle_id, bundle: ref ?? null, lines: [] };
      byBundle.set(item.bundle_id, g);
      out.push(g);
    }
    g.lines.push(item);
  }
  for (const g of byBundle.values()) {
    g.lines.sort((a, b) => (a.bundle_role === "free" ? 1 : 0) - (b.bundle_role === "free" ? 1 : 0));
  }
  return out;
}

/** Columns to add to an order_items select so lines can be grouped by bundle. */
export const ORDER_ITEM_BUNDLE_COLUMNS = "bundle_id, bundle_role, list_price, promo_bundles ( id, name_en, name_ar, badge_en, badge_ar )";

/** Session cookie set when the visitor closes the offer bar ("0" = hidden for this browser session). */
export const PROMO_BAR_COOKIE = "md_promo_bar";
