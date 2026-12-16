"use client";

import Image from "next/image";
import { Package } from "lucide-react";
import { photoSources, usePhotoFallback, usePhotoLang } from "@/lib/product-image";

/**
 * Product photo for a bundle line: Arabic photo (Arabic site only), then image_url, then the local
 * /products/{id} files, then a placeholder box.
 */
export default function BundleItemImage({
  productId,
  imageUrl,
  imageUrlAr = null,
  alt,
  className = "",
}: {
  productId: number;
  imageUrl: string | null;
  imageUrlAr?: string | null;
  alt: string;
  className?: string;
}) {
  const lang = usePhotoLang();
  const { src, onError } = usePhotoFallback(
    photoSources(lang, imageUrl, imageUrlAr, [
      `/products/${productId}.png`,
      `/products/${productId}.jpg`,
      `/products/${productId}.webp`,
    ])
  );

  return (
    <div className={`relative overflow-hidden rounded-xl bg-[#F3F6F4] ${className}`}>
      {src ? (
        <Image
          key={src}
          src={src}
          alt={alt}
          fill
          sizes="(max-width: 768px) 45vw, 160px"
          className="object-contain p-2"
          onError={onError}
          unoptimized={src.includes("supabase.co")}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-[#A9C4B2]" role="img" aria-label={alt}>
          <Package size={32} aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
