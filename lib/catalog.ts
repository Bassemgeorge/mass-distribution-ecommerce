/**
 * lib/catalog.ts — SERVER ONLY.
 * Cached reads of public catalog data (active products, category names). Every page and the
 * /api/catalog endpoint read through here, so Supabase is queried at most once per 5 minutes
 * per server instance instead of on every page view.
 */
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { supabase, supabaseUrl } from "./supabase";
import type { DbProduct } from "./db";

export const CATALOG_REVALIDATE_SECONDS = 300;

export interface CategoryRow {
  name: string;
  name_ar: string | null;
}

export const getCatalogProducts = unstable_cache(
  async (): Promise<DbProduct[]> => {
    const { data, error } = await supabase.from("products").select("*").eq("is_active", true).order("id");
    // Throwing keeps a failed read out of the cache
    if (error) throw new Error(error.message);
    return (data as DbProduct[]) ?? [];
  },
  ["catalog-products-v1"],
  { revalidate: CATALOG_REVALIDATE_SECONDS, tags: ["catalog"] }
);

// `categories` has RLS with no public read policy, so read it server-side with the service key
// (only name / name_ar, never sent anywhere but the page). Falls back to the public client.
function categoriesClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return key ? createClient(supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } }) : supabase;
}

export const getCategories = unstable_cache(
  async (): Promise<CategoryRow[]> => {
    const { data, error } = await categoriesClient().from("categories").select("name, name_ar").order("name");
    if (error) throw new Error(error.message);
    return (data as CategoryRow[]) ?? [];
  },
  ["catalog-categories-v1"],
  { revalidate: CATALOG_REVALIDATE_SECONDS, tags: ["catalog"] }
);

/** name → name_ar map for category labels; empty on failure so the layout never breaks. */
export async function getCategoryNamesAr(): Promise<Record<string, string>> {
  try {
    const rows = await getCategories();
    return Object.fromEntries(rows.filter((r) => r.name_ar?.trim()).map((r) => [r.name, r.name_ar!.trim()]));
  } catch {
    return {};
  }
}
