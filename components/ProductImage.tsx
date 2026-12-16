"use client";

import Image from "next/image";
import { CartProduct } from "@/lib/cartStore";
import { photoSources, usePhotoFallback, usePhotoLang } from "@/lib/product-image";

interface ProductImageProps {
  product: CartProduct;
  fill?: boolean;
  className?: string;
  sizes?: string;
}

/** Arabic photo (Arabic site only) → main photo → local /public files → brand image → placeholder. */
function buildSrcList(product: CartProduct, lang: string): string[] {
  const id    = product.id;
  const brand = product.brand;
  return photoSources(lang, product.image, product.imageAr, [
    `/products/${id}.jpg`,
    `/products/${id}.png`,
    `/products/${id}.webp`,
    `/brands/${brand}.jpg`,
    `/brands/${brand}.png`,
    `/brands/${brand}.webp`,
    `/placeholder-product.svg`,
  ]);
}

export default function ProductImage({ product, fill = false, className = "", sizes }: ProductImageProps) {
  const lang = usePhotoLang();
  const srcList = buildSrcList(product, lang);
  const { src: next, onError } = usePhotoFallback(srcList);
  // The placeholder is the last resort and never fails, so there is always something to show
  const src = next ?? srcList[srcList.length - 1];

  if (fill) {
    return (
      <Image
        key={src}
        src={src}
        alt={product.nameEn}
        fill
        sizes={sizes ?? "(max-width: 768px) 100vw, 400px"}
        className={className}
        onError={onError}
        unoptimized={src.includes("supabase.co")}
      />
    );
  }

  return (
    <Image
      key={src}
      src={src}
      alt={product.nameEn}
      width={400}
      height={400}
      className={className}
      onError={onError}
      unoptimized={src.includes("supabase.co")}
    />
  );
}
