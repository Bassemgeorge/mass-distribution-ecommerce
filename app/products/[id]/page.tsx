"use client";

import { use, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ProductImage from "@/components/ProductImage";
import ProductCard from "@/components/ProductCard";
import { getProductById, toProduct, availabilityRank, MappedProduct } from "@/lib/db";
import { loadCatalog } from "@/lib/useCatalog";
import { useLanguage } from "@/context/LanguageContext";
import { formatAmount, formatSizeLang, packTypeLabel } from "@/lib/catalog-labels";
import { ComingSoonPill, NotifyMeLink, SoldOutPill, UnavailableButton } from "@/components/ProductAvailability";
import { track } from "@/lib/track";
import { useCart } from "@/lib/cartStore";
import { useAuth } from "@/context/AuthContext";
import { ShoppingCart, Check, ArrowLeft, Lock, Package, Zap, Shield, AlertCircle } from "lucide-react";

export default function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [product, setProduct] = useState<MappedProduct | null>(null);
  const [related, setRelated] = useState<MappedProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { add } = useCart();
  const { user, loading: authLoading } = useAuth();
  const isLoggedIn = !!user;
  const [added, setAdded] = useState(false);
  const [qty, setQty] = useState(1);
  const [qtyInput, setQtyInput] = useState("1");
  const { t, pick, lang, categoryLabel } = useLanguage();

  useEffect(() => {
    setQtyInput(String(qty));
  }, [qty]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const numId = parseInt(id, 10);

      if (isNaN(numId)) {
        router.replace("/products");
        return;
      }

      // Active products come from the cached catalog; anything else (e.g. just added) falls back to a direct read
      const catalog = await loadCatalog().catch(() => []);
      let data = catalog.find((p) => p.id === numId) ?? null;

      if (!data) {
        const res = await getProductById(numId);
        if (!res.data) {
          if (res.error && !res.error.includes("0 rows")) {
            setError(res.error);
            setLoading(false);
          } else {
            router.replace("/products");
          }
          return;
        }
        data = res.data;
      }

      const mapped = toProduct(data);
      setProduct(mapped);
      track("view_product", { product_id: mapped.id, brand: mapped.brand });

      setRelated(
        catalog
          .filter((p) => p.category === data.category && p.id !== data.id)
          .slice(0, 4)
          .map(toProduct)
          .sort((a, b) => availabilityRank(a) - availabilityRank(b))
          .slice(0, 3)
      );

      setLoading(false);
    }

    load();
  }, [id, router]);

  function handleAdd() {
    if (!product) return;

    for (let i = 0; i < qty; i++) {
      add(product);
    }
    track("add_to_cart", { product_id: product.id, cartons: qty });

    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-white">
        <div className="bg-[#F7F7F5] border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="h-4 w-32 bg-gray-200 rounded animate-pulse" />
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            <div className="bg-gray-100 rounded-2xl aspect-square animate-pulse" />
            <div className="flex flex-col gap-4">
              <div className="h-4 w-24 bg-gray-100 rounded animate-pulse" />
              <div className="h-8 w-3/4 bg-gray-200 rounded animate-pulse" />
              <div className="h-4 w-1/2 bg-gray-100 rounded animate-pulse" />
              <div className="h-24 w-full bg-gray-100 rounded-xl animate-pulse" />
              <div className="h-12 w-full bg-gray-200 rounded-lg animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <AlertCircle size={32} className="mx-auto mb-3 text-red-400" />
          <p className="text-gray-600 font-medium mb-4">
            {error ?? t("product.notFound")}
          </p>
          <Link href="/products" className="text-sm text-[#1B4D2E] font-medium hover:underline">
            {t("product.back")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="bg-[#F7F7F5] border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#1B4D2E] font-medium transition-colors"
          >
            <ArrowLeft size={15} className="rtl:rotate-180" /> {t("product.back")}
          </Link>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 mb-16">
          <div className="bg-[#F7F7F5] rounded-2xl aspect-square flex items-center justify-center p-10 border border-gray-100">
            <ProductImage product={product} className="object-contain w-full h-full" />
          </div>

          <div className="flex flex-col">
            <div className="flex items-center gap-2 mb-3">
              <span className="bg-[#1B4D2E] text-white text-xs font-medium px-3 py-1 rounded-full">
                {product.brand}
              </span>
              <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                {categoryLabel(product.category)}
              </span>
              {product.comingSoon ? null : product.isSoldOut ? (
                <SoldOutPill />
              ) : product.isOnSale ? (
                <span className="bg-red-600 text-white text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wide">
                  {t("product.sale")}
                </span>
              ) : null}
            </div>

            <h1 className="text-2xl font-bold text-[#111111] leading-tight mb-6">
              {pick(product.nameEn, product.nameAr)}
            </h1>

            {product.comingSoon ? (
              <div className="rounded-xl p-5 mb-4 border bg-[#F7F7F5] border-gray-100">
                <ComingSoonPill />
                <p className="text-sm text-gray-600 mt-3">{t("product.comingSoonNote")}</p>
              </div>
            ) : authLoading ? (
              <div className="rounded-xl p-5 mb-4 border bg-[#F7F7F5] border-gray-100 h-28 animate-pulse" />
            ) : !isLoggedIn ? (
              <div className="rounded-xl p-5 mb-4 border bg-[#F7F7F5] border-gray-100">
                <p className="text-xs font-medium text-gray-400 mb-2 flex items-center gap-1">
                  <Lock size={11} /> {t("product.pricePerCartonExVat")}
                </p>
                <p className="text-lg font-semibold text-gray-500">{t("product.loginToSee")}</p>
                <p className="text-xs text-gray-400 mt-2">{t("product.pricingNote")}</p>
              </div>
            ) : (
              <div className={`rounded-xl p-5 mb-4 border ${product.isOnSale ? "bg-red-50 border-red-200" : "bg-[#F7F7F5] border-gray-100"}`}>
                <p className="text-xs font-medium text-gray-400 mb-1">{t("product.pricePerCartonExVat")}</p>
                {product.isOnSale && product.originalCartonPrice ? (
                  <p className="text-sm text-gray-400 line-through mb-0.5">
                    {t("common.egp", { amount: formatAmount(product.originalCartonPrice) })}
                  </p>
                ) : null}
                <p className={`text-3xl font-bold ${product.isOnSale ? "text-red-600" : "text-[#1B4D2E]"}`}>
                  {t("common.egp", { amount: formatAmount(product.pricePerCarton) })}
                </p>
                <p className="text-sm text-gray-500 mt-2">
                  {t("product.unitPrice", { amount: formatAmount(product.pricePerPiece) })}
                </p>
              </div>
            )}

            <div className="flex items-center gap-3 bg-[#E8F5E9] border border-green-200 rounded-xl px-4 py-3 mb-4">
              <span className="text-lg">📦</span>
              <div>
                <p className="text-sm font-semibold text-[#1B4D2E]">
                  {t("product.cartonOf", { n: product.caseCount })}
                </p>
                {(product.packType || product.sizeValue != null) && (
                  <p className="text-xs text-[#1B4D2E]/70">
                    {[
                      product.packType && `${t("product.packaging")}: ${packTypeLabel(product.packType, lang)}`,
                      product.sizeValue != null && `${t("product.size")}: ${formatSizeLang(product.sizeValue, product.sizeUnit, lang)}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-5">
              <p className="text-xs font-semibold text-amber-700">{t("product.minOrder")}</p>
            </div>

            {product.comingSoon ? (
              <div className="mb-8 space-y-3">
                <UnavailableButton kind="coming_soon" size="lg" />
                <div className="text-center">
                  <NotifyMeLink nameEn={product.nameEn} nameAr={product.nameAr} className="text-sm" />
                </div>
              </div>
            ) : authLoading ? (
              <div className="h-14 bg-gray-100 rounded-lg animate-pulse mb-8" />
            ) : product.isSoldOut ? (
              <div className="mb-8">
                <UnavailableButton kind="sold_out" size="lg" />
              </div>
            ) : !isLoggedIn ? (
              <Link
                href="/account/login"
                className="flex items-center justify-center gap-2 bg-[#1B4D2E] text-white font-semibold py-3 rounded-lg hover:bg-[#163d24] transition-colors text-sm mb-8"
              >
                <Lock size={16} />
                {t("product.loginToOrder")}
              </Link>
            ) : (
              <>
                <div className="flex items-center gap-3 mb-3">
                  <div className="flex flex-col items-center">
                    <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden">
                      <button
                        onClick={() => setQty(Math.max(1, qty - 1))}
                        className="px-4 py-2.5 text-base font-semibold hover:bg-gray-50 transition-colors"
                      >
                        −
                      </button>

                      <input
                        type="text"
                        inputMode="numeric"
                        value={qtyInput}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (/^\d*$/.test(v)) setQtyInput(v);
                        }}
                        onBlur={() => {
                          const n = parseInt(qtyInput, 10);
                          if (!qtyInput.trim() || isNaN(n) || n < 1) {
                            setQtyInput(String(qty));
                            return;
                          }
                          setQty(n);
                          setQtyInput(String(n));
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                        }}
                        className="px-4 py-2.5 text-sm font-semibold border-x border-gray-200 min-w-[3rem] w-16 text-center focus:outline-none focus:bg-gray-50"
                      />

                      <button
                        onClick={() => setQty(qty + 1)}
                        className="px-4 py-2.5 text-base font-semibold hover:bg-gray-50 transition-colors"
                      >
                        +
                      </button>
                    </div>

                    <p className="text-xs text-gray-400 mt-1">
                      {t("product.cartonsTotal", { cartons: qty, pcs: qty * product.caseCount })}
                    </p>
                  </div>

                  <button
                    onClick={handleAdd}
                    className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg font-semibold text-sm transition-all duration-200 ${
                      added
                        ? "bg-[#1B4D2E] text-white"
                        : "bg-[#111111] text-white hover:bg-[#1B4D2E]"
                    }`}
                  >
                    {added ? <Check size={16} /> : <ShoppingCart size={16} />}
                    {added ? t("product.addedToCart") : t("product.addToCart")}
                  </button>
                </div>

                <Link
                  href="/checkout"
                  className="text-center border border-gray-200 rounded-lg py-3 font-medium text-sm hover:border-[#1B4D2E] hover:text-[#1B4D2E] transition-colors mb-8"
                >
                  {t("product.checkout")}
                </Link>
              </>
            )}

            <div className="grid grid-cols-3 gap-3 pt-5 border-t border-gray-100">
              {[
                { icon: Zap, label: t("product.featSameDay") },
                { icon: Package, label: t("product.featBulk") },
                { icon: Shield, label: t("product.featQuality") },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="text-center">
                  <div className="w-9 h-9 bg-[#1B4D2E]/10 rounded-lg flex items-center justify-center mx-auto mb-1.5">
                    <Icon size={16} className="text-[#1B4D2E]" />
                  </div>
                  <p className="text-xs text-gray-500 leading-tight">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {related.length > 0 && (
          <div>
            <h2 className="text-xl font-bold text-[#111111] mb-5">{t("product.related")}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
