/**
 * Language-specific labels for catalog values stored in English in the database
 * (product_type, pack_type, size_band, size units). Pure functions, safe on server and client.
 */
import type { Lang } from "@/context/LanguageContext";

const PRODUCT_TYPE_AR: Record<string, string> = {
  Sunflower: "عباد الشمس",
  Corn: "ذرة",
  Blend: "خليط",
  Ghee: "سمن",
  "Frying oil": "زيت قلي (أولين)",
  "Soft drink": "مشروبات غازية",
  Juice: "عصير",
  "Energy drink": "مشروبات طاقة",
  Water: "مياه",
  "Malt drink": "مشروب شعير",
  Syrup: "سيرب",
  "Fava beans": "فول مدمس",
  "Sweet corn": "ذرة حلوة",
  "Kidney beans": "فاصوليا حمراء",
  "Loose tea": "شاي ناعم",
  "Tea bags": "شاي فتلة",
  "Instant coffee": "قهوة سريعة التحضير",
  "Coffee mix 3in1": "قهوة 3×1",
  Cappuccino: "كابتشينو",
  Tuna: "تونة",
  Tahini: "طحينة",
  Honey: "عسل",
  Sugar: "سكر",
  Rice: "أرز",
  Flour: "دقيق",
  Salt: "ملح",
  Vinegar: "خل",
  "Tomato sauce & paste": "صلصة ومعجون طماطم",
  "Sundried tomatoes": "طماطم مجففة",
  "Frozen vegetables": "خضار مجمد",
  "Frozen fruit": "فاكهة مجمدة",
  "Whole chicken": "فراخ كاملة",
  "Chicken parts": "أجزاء فراخ",
  Milk: "حليب",
  "Barista milk": "حليب باريستا",
  "Whipping cream": "كريمة خفق",
  "Cooking cream": "كريمة طهي",
  "Extra virgin": "بكر ممتاز",
  Virgin: "بكر",
  "Green olives": "زيتون أخضر",
  "Black olives": "زيتون أسود",
  "Kalamata olives": "زيتون كلاماتا",
  "Olive paste": "زيتون مفروم",
  Pickles: "مخللات",
  Pasta: "مكرونة",
  Lasagna: "لازانيا",
  "Shells & cannelloni": "شيل وكانيلوني",
  Ketchup: "كاتشب",
  Mustard: "مسطردة",
  Mayonnaise: "مايونيز",
  BBQ: "باربكيو",
  "Hot & chili sauce": "صوص حار وشيلي",
  "Dressings & dips": "صوصات ودريسنج",
  "Spices & seasoning": "توابل وتتبيلات",
  "Stock powder": "مرقة بودر",
  "Stock cubes": "مرقة مكعبات",
  "Sauce base": "قاعدة صوص",
  Soups: "شوربة",
  "Mashed potato": "بطاطس مهروسة",
};

const PRODUCT_TYPE_EN: Record<string, string> = {
  "Frying oil": "Frying oil (Olein)",
};

const PACK_TYPE_AR: Record<string, string> = {
  Can: "كانز",
  Jar: "برطمان",
  Tin: "صفيحة",
  Bottle: "زجاجة",
  "Plastic bottle": "زجاجة بلاستيك",
  "Glass bottle": "زجاجة زجاج",
  Pouch: "كيس",
  Pail: "جردل",
  Sachets: "أكياس صغيرة",
  "Box / pack": "علبة",
  Carton: "كرتونة",
  Bulk: "سائب",
  Amphora: "أمفورا",
};

const SIZE_BAND: Record<string, { en: string; ar: string; tagEn: string; tagAr: string }> = {
  small: { en: "Small (up to 1 L/kg)", ar: "صغير (حتى 1 لتر/كجم)", tagEn: "Small", tagAr: "صغير" },
  medium: { en: "Medium (1.3–2.5)", ar: "وسط (1.3–2.5)", tagEn: "Medium", tagAr: "وسط" },
  large: { en: "Large (4–5)", ar: "كبير (4–5)", tagEn: "Large", tagAr: "كبير" },
  bulk: { en: "Bulk & catering (10+)", ar: "جملة ومطاعم (10+)", tagEn: "Bulk", tagAr: "جملة" },
};

const UNIT_AR: Record<string, string> = { ml: "مل", L: "لتر", g: "جم", kg: "كجم" };

export function productTypeLabel(v: string, lang: Lang): string {
  return (lang === "ar" ? PRODUCT_TYPE_AR[v] : PRODUCT_TYPE_EN[v]) ?? v;
}

export function packTypeLabel(v: string, lang: Lang): string {
  return (lang === "ar" ? PACK_TYPE_AR[v] : undefined) ?? v;
}

export function sizeBandLabel(v: string, lang: Lang, short = false): string {
  const b = SIZE_BAND[v];
  if (!b) return v;
  if (short) return lang === "ar" ? b.tagAr : b.tagEn;
  return lang === "ar" ? b.ar : b.en;
}

/** "500 ml" / "1.5 L" in EN, "500 مل" / "1.5 لتر" in AR (Western digits in both). */
export function formatSizeLang(value: number, unit: string | null | undefined, lang: Lang): string {
  let v = value;
  let u = unit ?? "";
  if (u === "ml" && v >= 1000) { v = v / 1000; u = "L"; }
  else if (u === "g" && v >= 1000) { v = v / 1000; u = "kg"; }
  if (!u) return String(v);
  return `${v} ${lang === "ar" ? UNIT_AR[u] ?? u : u}`;
}

/** Thousands-separated whole EGP amount with Western digits, e.g. "1,250". */
export function formatAmount(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

/** Case-insensitive, trimmed key for grouping brand names. */
export function brandKey(brand: string | null | undefined): string {
  return (brand ?? "").trim().toLowerCase();
}

/** EGP amount with 2 decimals and thousands separators (Western digits), e.g. "12,500.00". */
export function formatMoney(value: number): string {
  return (value ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** "1 carton" / "5 cartons" (EN), "كرتونة واحدة" / "5 كرتونة" (AR), using the caller's translator. */
export function cartonsLabel(n: number, t: (key: "common.carton1" | "common.cartonsN", vars?: Record<string, string | number>) => string): string {
  return n === 1 ? t("common.carton1") : t("common.cartonsN", { n });
}

const AREA_AR: Record<string, string> = {
  Cairo: "القاهرة",
  Giza: "الجيزة",
  Alexandria: "الإسكندرية",
  "New Cairo": "القاهرة الجديدة",
  "Sheikh Zayed": "الشيخ زايد",
  "6th of October": "6 أكتوبر",
  "Sharm El Sheikh": "شرم الشيخ",
  Hurghada: "الغردقة",
  Mansoura: "المنصورة",
  Other: "أخرى",
};

/** Delivery area label; the stored value stays English. */
export function areaLabel(area: string, lang: Lang): string {
  return (lang === "ar" ? AREA_AR[area] : undefined) ?? area;
}
