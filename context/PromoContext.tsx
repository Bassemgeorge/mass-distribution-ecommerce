"use client";

import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { campaignEndsAt, type PromoBundle } from "@/lib/promo-types";
import { useCountdown } from "@/lib/useCountdown";

interface PromoContextType {
  /** Live bundles (from promo_bundles_live, sorted by sort_order); [] when the campaign is off or just ended */
  bundles: PromoBundle[];
  byId: Map<string, PromoBundle>;
  /** Campaign end (ms since epoch), null when nothing is live */
  endsAt: number | null;
  live: boolean;
}

const EMPTY: PromoContextType = { bundles: [], byId: new Map(), endsAt: null, live: false };
const PromoContext = createContext<PromoContextType>(EMPTY);

/**
 * Filled once per server render of the root layout (cached 60s). When the countdown reaches 0 every
 * campaign element disappears at once and the page is refreshed so the server drops the bundles too.
 */
export function PromoProvider({ bundles, children }: { bundles: PromoBundle[]; children: ReactNode }) {
  const endsAt = campaignEndsAt(bundles);
  const { done } = useCountdown(endsAt);
  const ended = bundles.length > 0 && done;

  const router = useRouter();
  const refreshed = useRef(false);
  useEffect(() => {
    if (!ended || refreshed.current) return;
    refreshed.current = true;
    router.refresh();
  }, [ended, router]);

  const value = useMemo<PromoContextType>(
    () =>
      ended || bundles.length === 0
        ? EMPTY
        : { bundles, byId: new Map(bundles.map((b) => [b.id, b])), endsAt: campaignEndsAt(bundles), live: true },
    [bundles, ended]
  );
  return <PromoContext.Provider value={value}>{children}</PromoContext.Provider>;
}

export function usePromo() {
  return useContext(PromoContext);
}
