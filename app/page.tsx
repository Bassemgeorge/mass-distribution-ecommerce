import { toProduct, availabilityRank } from "@/lib/db";
import { getCatalogProducts } from "@/lib/catalog";
import HomeClient from "@/components/HomeClient";
import { BEST_SELLER_IDS, BEST_SELLER_POOL, pickRandom } from "@/lib/best-sellers";

export default async function HomePage() {
  // Cached for 5 minutes (lib/catalog.ts) — the page renders per request for the language cookie,
  // but Supabase is not queried on every view.
  const rows = await getCatalogProducts().catch(() => []);
  const all = rows.map(toProduct);

  // Available products first; sold-out / coming-soon only fill in if there aren't enough
  const featured = all
    .slice(0, 32)
    .sort((a, b) => availabilityRank(a) - availabilityRank(b))
    .slice(0, 8);
  const totalCount = all.length;

  const catMap: Record<string, number> = {};
  all.forEach(({ category }) => {
    catMap[category] = (catMap[category] ?? 0) + 1;
  });
  const categoryCounts = Object.entries(catMap)
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  // "Best seller" tile: 3 different products from the ERP pool, picked at random on every page load.
  // Only products that are on the site and orderable; never replaced by others.
  const pool = BEST_SELLER_IDS.map((id) => all.find((p) => p.id === id)).filter(
    (p): p is (typeof all)[number] => !!p && !p.isSoldOut && !p.comingSoon
  );
  const bestSellers = pickRandom(pool).map((product) => ({ product, style: BEST_SELLER_POOL[product.id] }));

  return (
    <>
      {/* Countdown to 2027 is shown in the hero panel (components/promo/HeroBundlePanel.tsx) */}
      <HomeClient featured={featured} totalCount={totalCount} categoryCounts={categoryCounts} bestSellers={bestSellers} />
    </>
  );
}
