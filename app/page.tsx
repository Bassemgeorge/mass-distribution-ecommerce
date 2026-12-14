import { toProduct, availabilityRank } from "@/lib/db";
import { getCatalogProducts } from "@/lib/catalog";
import HomeClient from "@/components/HomeClient";
import CountdownHero from "@/components/promo/CountdownHero";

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

  return (
    <>
      {/* Countdown to 2027 sits in the Offers slot (renders nothing unless bundles are live) */}
      <HomeClient featured={featured} totalCount={totalCount} categoryCounts={categoryCounts} offers={<CountdownHero key="countdown-2027" />} />
    </>
  );
}
