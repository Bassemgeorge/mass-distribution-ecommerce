"use client";

import React, { createContext, useContext, useReducer, useEffect, useRef, ReactNode } from "react";
import { clearOrderVia } from "@/lib/source";
import { usePromo } from "@/context/PromoContext";
import { bundleCartons, bundleVat, clampBundleQty, type PromoBundle } from "@/lib/promo-types";

// ── Cart item shape ────────────────────────────────────────────────────────────
// Uses only the fields we need — compatible with both Product and MappedProduct.
export interface CartProduct {
  id: string;
  nameEn: string;
  nameAr: string;
  brand: string;
  category: string;
  packSize: string;       // e.g. "Case of 12 pcs"
  caseCount: number;      // numeric pieces per carton
  pricePerPiece: number;
  pricePerCarton: number; // selling price — 1 carton minimum
  hasTax: boolean;
  image: string;
  /** Optional Arabic pack shot (Arabic site); falls back to image */
  imageAr?: string | null;
  isOnSale?: boolean;
  originalCartonPrice?: number | null;
  isSoldOut?: boolean;
  comingSoon?: boolean;
  vatRate?: number;
  sizeValue?: number | null;
  sizeUnit?: string | null;
}

export interface CartItem {
  product: CartProduct;
  quantity: number;
}

/**
 * A year-end bundle is ONE cart entry; its cartons are never merged with normal lines of the same
 * product. Prices always come from the live bundle (promo_bundles_live), never from storage.
 */
export interface BundleCartEntry {
  type: "bundle";
  bundleId: string;
  qty: number;
}

/** A bundle entry joined with its live data */
export interface CartBundleLine {
  entry: BundleCartEntry;
  bundle: PromoBundle;
}

// ── Reducer ───────────────────────────────────────────────────────────────────
interface CartState {
  items: CartItem[];
  bundles: BundleCartEntry[];
  /** Saved cart has been read from localStorage */
  hydrated: boolean;
  /** Bundles were removed because their offer ended */
  endedNotice: boolean;
}

type CartAction =
  | { type: "ADD";    product: CartProduct }
  | { type: "REMOVE"; id: string }
  | { type: "UPDATE"; id: string; quantity: number }
  | { type: "ADD_BUNDLE"; bundleId: string; qty: number }
  | { type: "UPDATE_BUNDLE"; bundleId: string; qty: number }
  | { type: "REMOVE_BUNDLES"; bundleIds: string[] }
  | { type: "PRUNE_BUNDLES"; liveIds: Set<string> }
  | { type: "DISMISS_ENDED" }
  | { type: "CLEAR" }
  | { type: "HYDRATE"; items: CartItem[]; bundles: BundleCartEntry[]; endedNotice: boolean };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "ADD": {
      // Safety net: never add a product that is sold out or not yet available
      if (action.product.isSoldOut || action.product.comingSoon) return state;
      const existing = state.items.find((i) => i.product.id === action.product.id);
      if (existing) {
        return {
          ...state,
          items: state.items.map((i) =>
            i.product.id === action.product.id ? { ...i, quantity: i.quantity + 1 } : i
          ),
        };
      }
      return { ...state, items: [...state.items, { product: action.product, quantity: 1 }] };
    }
    case "REMOVE":
      return { ...state, items: state.items.filter((i) => i.product.id !== action.id) };
    case "UPDATE": {
      if (action.quantity <= 0) {
        return { ...state, items: state.items.filter((i) => i.product.id !== action.id) };
      }
      return {
        ...state,
        items: state.items.map((i) =>
          i.product.id === action.id ? { ...i, quantity: action.quantity } : i
        ),
      };
    }
    case "ADD_BUNDLE": {
      const existing = state.bundles.find((b) => b.bundleId === action.bundleId);
      if (existing) {
        return {
          ...state,
          bundles: state.bundles.map((b) =>
            b.bundleId === action.bundleId ? { ...b, qty: clampBundleQty(b.qty + action.qty) } : b
          ),
        };
      }
      return { ...state, bundles: [...state.bundles, { type: "bundle", bundleId: action.bundleId, qty: clampBundleQty(action.qty) }] };
    }
    case "UPDATE_BUNDLE": {
      if (action.qty <= 0) return { ...state, bundles: state.bundles.filter((b) => b.bundleId !== action.bundleId) };
      return {
        ...state,
        bundles: state.bundles.map((b) => (b.bundleId === action.bundleId ? { ...b, qty: clampBundleQty(action.qty) } : b)),
      };
    }
    case "REMOVE_BUNDLES":
      return { ...state, bundles: state.bundles.filter((b) => !action.bundleIds.includes(b.bundleId)) };
    case "PRUNE_BUNDLES": {
      const kept = state.bundles.filter((b) => action.liveIds.has(b.bundleId));
      if (kept.length === state.bundles.length) return state;
      return { ...state, bundles: kept, endedNotice: true };
    }
    case "DISMISS_ENDED":
      return state.endedNotice ? { ...state, endedNotice: false } : state;
    case "CLEAR":
      return { ...state, items: [], bundles: [] };
    case "HYDRATE":
      // Nothing saved: keep the same arrays so the persist effect doesn't run again
      if (action.items.length === 0 && action.bundles.length === 0) {
        return { ...state, hydrated: true, endedNotice: state.endedNotice || action.endedNotice };
      }
      return {
        ...state,
        items: action.items,
        bundles: action.bundles,
        hydrated: true,
        endedNotice: state.endedNotice || action.endedNotice,
      };
    default:
      return state;
  }
}

const STORAGE_KEY = "mass_dist_cart";
/** Kept for the browser session until the shopper has seen/closed the "offer ended" notice */
const ENDED_NOTICE_KEY = "md_offer_ended";

/**
 * Storage format: one array. Product lines are `{ product, quantity }` (unchanged, so carts saved
 * before bundles existed load as they are); bundles are `{ type: "bundle", bundleId, qty }`.
 */
function parseStoredCart(raw: string | null): { items: CartItem[]; bundles: BundleCartEntry[] } {
  const items: CartItem[] = [];
  const bundles: BundleCartEntry[] = [];
  if (!raw) return { items, bundles };
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return { items, bundles };
  for (const e of parsed as Record<string, unknown>[]) {
    if (!e || typeof e !== "object") continue;
    if (e.type === "bundle") {
      if (typeof e.bundleId === "string" && !bundles.some((b) => b.bundleId === e.bundleId)) {
        bundles.push({ type: "bundle", bundleId: e.bundleId, qty: clampBundleQty(Number(e.qty)) });
      }
    } else if (e.product && typeof (e.product as CartProduct).id === "string") {
      items.push(e as unknown as CartItem);
    }
  }
  return { items, bundles };
}

// ── Context ───────────────────────────────────────────────────────────────────
interface CartContextType {
  /** Normal product lines (bundles are separate, see bundleLines) */
  items: CartItem[];
  add: (product: CartProduct) => void;
  remove: (id: string) => void;
  update: (id: string, quantity: number) => void;
  clear: () => void;
  /** Live bundles in the cart, in the order they were added */
  bundleLines: CartBundleLine[];
  addBundle: (bundleId: string, qty: number) => void;
  updateBundle: (bundleId: string, qty: number) => void;
  removeBundle: (bundleId: string) => void;
  /** Drops bundles that are no longer live (e.g. after a fresh check at checkout) and shows the "ended" notice */
  dropEndedBundles: (liveIds: string[]) => number;
  /** Set when bundles were removed because their offer ended; cleared by dismissEndedNotice */
  endedNotice: boolean;
  dismissEndedNotice: () => void;
  /** Subtotal excl. VAT: normal lines + Σ(customer_pays × qty) */
  total: number;
  /** Cartons in the cart, bundle cartons (paid + free) included */
  count: number;
  cartCount: number;
  cartTotal: number;
  vatTotal: number;
  totalInclVat: number;
  /** True when nothing (no product, no bundle) is in the cart */
  isEmpty: boolean;
}

const CartContext = createContext<CartContextType | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, { items: [], bundles: [], hydrated: false, endedNotice: false });
  const { byId: liveBundles } = usePromo();

  // Hydrate from localStorage on mount
  useEffect(() => {
    let saved: ReturnType<typeof parseStoredCart> = { items: [], bundles: [] };
    let endedNotice = false;
    try {
      saved = parseStoredCart(localStorage.getItem(STORAGE_KEY));
    } catch {
      // ignore corrupt storage
    }
    try {
      endedNotice = sessionStorage.getItem(ENDED_NOTICE_KEY) === "1";
    } catch {
      // storage blocked
    }
    dispatch({ type: "HYDRATE", ...saved, endedNotice });
  }, []);

  // Bundles whose offer is no longer live are removed, with a notice ("This offer has ended")
  useEffect(() => {
    if (!state.hydrated) return;
    dispatch({ type: "PRUNE_BUNDLES", liveIds: new Set(liveBundles.keys()) });
  }, [state.hydrated, state.bundles, liveBundles]);

  // The notice survives page loads until it is closed (bundles may be removed on a page that doesn't show it)
  useEffect(() => {
    if (!state.hydrated) return;
    try {
      if (state.endedNotice) sessionStorage.setItem(ENDED_NOTICE_KEY, "1");
      else sessionStorage.removeItem(ENDED_NOTICE_KEY);
    } catch {
      // storage blocked
    }
  }, [state.hydrated, state.endedNotice]);

  // Persist to localStorage on every change
  const firstPersist = useRef(true);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...state.items, ...state.bundles]));
    } catch {
      // ignore storage errors (private mode, quota exceeded)
    }
    // An emptied cart is no longer a reorder (skip the first run, before the saved cart is restored)
    if (firstPersist.current) firstPersist.current = false;
    else if (state.items.length === 0 && state.bundles.length === 0) clearOrderVia();
  }, [state.items, state.bundles]);

  const bundleLines: CartBundleLine[] = state.bundles.flatMap((entry) => {
    const bundle = liveBundles.get(entry.bundleId);
    return bundle ? [{ entry, bundle }] : [];
  });

  const productTotal = state.items.reduce((sum, i) => sum + i.product.pricePerCarton * i.quantity, 0);
  const bundleTotal = bundleLines.reduce((sum, l) => sum + l.bundle.customer_pays * l.entry.qty, 0);
  const total = Math.round((productTotal + bundleTotal) * 100) / 100;
  const count =
    state.items.reduce((sum, i) => sum + i.quantity, 0) +
    bundleLines.reduce((sum, l) => sum + bundleCartons(l.bundle) * l.entry.qty, 0);
  const vatTotal = parseFloat(
    (
      state.items.reduce((sum, i) => sum + i.product.pricePerCarton * i.quantity * (i.product.vatRate ?? 0.14), 0) +
      bundleLines.reduce((sum, l) => sum + bundleVat(l.bundle) * l.entry.qty, 0)
    ).toFixed(2)
  );
  const totalInclVat = parseFloat((total + vatTotal).toFixed(2));

  function dropEndedBundles(liveIds: string[]) {
    const live = new Set(liveIds);
    dispatch({ type: "PRUNE_BUNDLES", liveIds: live });
    return state.bundles.filter((b) => !live.has(b.bundleId)).length;
  }

  return (
    <CartContext.Provider value={{
      items:     state.items,
      add:       (product) => dispatch({ type: "ADD",    product }),
      remove:    (id)      => dispatch({ type: "REMOVE", id }),
      update:    (id, qty) => dispatch({ type: "UPDATE", id, quantity: qty }),
      clear:     ()        => dispatch({ type: "CLEAR" }),
      bundleLines,
      addBundle:    (bundleId, qty) => dispatch({ type: "ADD_BUNDLE", bundleId, qty }),
      updateBundle: (bundleId, qty) => dispatch({ type: "UPDATE_BUNDLE", bundleId, qty }),
      removeBundle: (bundleId)      => dispatch({ type: "REMOVE_BUNDLES", bundleIds: [bundleId] }),
      dropEndedBundles,
      endedNotice: state.endedNotice,
      dismissEndedNotice: () => dispatch({ type: "DISMISS_ENDED" }),
      total,
      count,
      cartCount: count,
      cartTotal: total,
      vatTotal,
      totalInclVat,
      isEmpty: state.items.length === 0 && bundleLines.length === 0,
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}

/**
 * Re-checks the cart's bundles against a fresh read of promo_bundles_live once the saved cart has loaded
 * (the layout's copy can be up to a minute old). Ended bundles are removed with the "offer ended" notice.
 */
export function useVerifyCartBundles() {
  const { bundleLines, dropEndedBundles } = useCart();
  const hasBundles = bundleLines.length > 0;
  const checked = useRef(false);
  useEffect(() => {
    if (!hasBundles || checked.current) return;
    checked.current = true;
    fetch("/api/promo", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { bundles?: { id: string }[] } | null) => {
        if (data?.bundles) dropEndedBundles(data.bundles.map((b) => b.id));
      })
      .catch(() => {
        // offline: checkout re-checks before ordering anyway
      });
  }, [hasBundles, dropEndedBundles]);
}
