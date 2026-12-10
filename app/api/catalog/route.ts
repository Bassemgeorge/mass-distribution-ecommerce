import { NextResponse } from "next/server";
import { getCatalogProducts, CATALOG_REVALIDATE_SECONDS } from "@/lib/catalog";

// Public catalog (active products). Data is cached server-side by unstable_cache, and the
// response is cacheable by the CDN, so browsing the shop doesn't hit Supabase per view.
export async function GET() {
  try {
    const products = await getCatalogProducts();
    return NextResponse.json(
      { products },
      {
        headers: {
          "Cache-Control": `public, s-maxage=${CATALOG_REVALIDATE_SECONDS}, stale-while-revalidate=600`,
        },
      }
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to load products" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
