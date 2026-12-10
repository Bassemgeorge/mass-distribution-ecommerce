"use client";

import { useEffect, useState } from "react";
import { toProduct, type DbProduct, type MappedProduct } from "./db";

// One shared request per browser session (refreshed after 5 minutes), served from the cached /api/catalog.
const MAX_AGE_MS = 5 * 60 * 1000;
let pending: Promise<DbProduct[]> | null = null;
let fetchedAt = 0;

export function loadCatalog(): Promise<DbProduct[]> {
  if (!pending || Date.now() - fetchedAt > MAX_AGE_MS) {
    fetchedAt = Date.now();
    pending = fetch("/api/catalog")
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body?.error ?? "Failed to load products");
        return body.products as DbProduct[];
      })
      .catch((e) => {
        pending = null;
        throw e;
      });
  }
  return pending;
}

export function useCatalog() {
  const [products, setProducts] = useState<MappedProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    loadCatalog()
      .then((rows) => alive && setProducts(rows.map(toProduct)))
      .catch((e) => alive && setError(e instanceof Error ? e.message : "Failed to load products"))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  return { products, loading, error };
}
