import { NextResponse } from "next/server";
import { loadLiveBundles } from "@/lib/promo";

// Live year-end bundles, read fresh (no cache) — the cart/checkout use this to drop offers that ended.
export async function GET() {
  try {
    const bundles = await loadLiveBundles(true);
    return NextResponse.json({ bundles }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to load offers" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
