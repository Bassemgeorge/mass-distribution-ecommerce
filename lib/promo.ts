/**
 * lib/promo.ts — SERVER ONLY.
 * Live year-end bundles from the Supabase view `promo_bundles_live`, cached for 60 seconds.
 * Returns [] when the campaign is off (or on any error), so nothing campaign-related renders.
 *
 * Dev fixture: with NODE_ENV=development and PROMO_FIXTURE=1 the 10 bundles come from
 * fixtures/promo-bundles.json instead (built once from promo_bundles + promo_bundle_items + products).
 * The fixture is never used in production builds.
 */
import { unstable_cache } from "next/cache";
import { supabase } from "./supabase";
import { normalizeBundle, type PromoBundle } from "./promo-types";

export const PROMO_REVALIDATE_SECONDS = 60;

async function fetchLiveBundles(): Promise<PromoBundle[]> {
  const { data, error } = await supabase.from("promo_bundles_live").select("*").order("sort_order");
  // Throwing keeps a failed read out of the cache
  if (error) throw new Error(error.message);
  return ((data as Record<string, unknown>[] | null) ?? []).map(normalizeBundle);
}

const getCachedLiveBundles = unstable_cache(fetchLiveBundles, ["promo-bundles-live-v1"], {
  revalidate: PROMO_REVALIDATE_SECONDS,
  tags: ["promo"],
});

function fixtureEnabled() {
  return process.env.NODE_ENV === "development" && process.env.PROMO_FIXTURE === "1";
}

/**
 * Live bundles ordered by sort_order. `fresh` skips the 60s cache (checkout re-validation).
 * Bundles whose end time has passed are dropped even if the cached copy still has them.
 */
export async function getLiveBundles({ fresh = false }: { fresh?: boolean } = {}): Promise<PromoBundle[]> {
  try {
    return await loadLiveBundles(fresh);
  } catch {
    return [];
  }
}

/** Same as getLiveBundles but throws on a failed read (so callers can tell "ended" from "unknown"). */
export async function loadLiveBundles(fresh = false): Promise<PromoBundle[]> {
  let rows: PromoBundle[];
  if (fixtureEnabled()) {
    const fixture = (await import("../fixtures/promo-bundles.json")).default as unknown as Record<string, unknown>[];
    rows = fixture.map(normalizeBundle).sort((a, b) => a.sort_order - b.sort_order);
  } else {
    rows = fresh ? await fetchLiveBundles() : await getCachedLiveBundles();
  }
  const now = Date.now();
  return rows.filter((b) => Date.parse(b.ends_at) > now);
}
