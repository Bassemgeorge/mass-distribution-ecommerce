import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLiveBundles } from "@/lib/promo";
import OffersClient from "@/components/promo/OffersClient";

export const metadata: Metadata = {
  title: "Year-end bundles — Countdown to 2027 | Mass Distribution",
  description: "Year-end bundles for restaurants, cafés and hotels: buy by the carton and get cartons free.",
};

export default async function OffersPage() {
  // Same cached read as the root layout. No live bundles → no offers page (old links land on the catalog).
  const bundles = await getLiveBundles();
  if (bundles.length === 0) redirect("/products");
  return <OffersClient />;
}
