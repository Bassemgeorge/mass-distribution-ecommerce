/**
 * lib/best-sellers.ts — the home page "Best seller" tile in the category grid.
 *
 * The pool is the ERP best-seller list (website product IDs, matched by Arabic name). Each page load
 * picks 3 at random (server-side, so the HTML and the browser agree). Products that are not on the
 * site, not orderable, or have no real photo are left out — never replaced by other products.
 *
 * Not in the pool yet:
 *  - "مكرونه ايطاليانو فرن 1 كجم" (Italiano Oven Pasta 1kg): no matching product on the website.
 */

export interface BestSellerStyle {
  /** Background gradient, taken from the packaging */
  from: string;
  to: string;
  /** Packaging accent (badge, price) */
  accent: string;
  /** Text colour on the background */
  ink: "light" | "dark";
}

/** ERP order of the list; the colours come from each product's packaging. */
export const BEST_SELLER_POOL: Record<string, BestSellerStyle> = {
  // 1. Juhayna Barista Milk 1L — blue carton
  "372": { from: "#2346B8", to: "#0B1F66", accent: "#A9C2FF", ink: "light" },
  // 2. Extra Virgin Olive Oil 5L — black label, gold oil
  "13": { from: "#3A2A0C", to: "#0E0E0E", accent: "#E0A72E", ink: "light" },
  // 3. Sliced Black Olives 3kg tin — magenta label, black olives
  "44": { from: "#B8124A", to: "#3B0F1C", accent: "#FF9EBB", ink: "light" },
  // 4. Sweet Corn 400g tin — red label, yellow corn
  "33": { from: "#C8182E", to: "#6E0D14", accent: "#FFD23F", ink: "light" },
  // 5. Juhayna Full Cream Milk 1.5L — blue carton
  "371": { from: "#2F72BE", to: "#0F3A75", accent: "#CFE3FA", ink: "light" },
  // 6. Bekheiro Full Cream Milk 1L — sky blue, red logo
  "373": { from: "#1D93D6", to: "#0A4E86", accent: "#FF5A5A", ink: "light" },
  // 7. Afia Sunflower Oil 2.2L — yellow bottle, red cap
  "130": { from: "#FFE066", to: "#F2B705", accent: "#C81E1E", ink: "dark" },
  // 8. Al-Tahi Olein 20L jerrycan — yellow, red print
  "150": { from: "#F5D90A", to: "#D8A600", accent: "#D7191F", ink: "dark" },
  // 10. ElMaleka Spaghetti 1kg — red pack, gold logo
  "114": { from: "#C92B2B", to: "#741212", accent: "#E8B850", ink: "light" },
};

export const BEST_SELLER_IDS = Object.keys(BEST_SELLER_POOL);
export const BEST_SELLER_PICKS = 3;

/** Up to `n` different items in random order (Fisher–Yates on a copy). */
export function pickRandom<T>(items: T[], n = BEST_SELLER_PICKS): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}
