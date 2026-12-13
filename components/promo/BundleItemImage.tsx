"use client";

import Image from "next/image";
import { useState } from "react";
import { Package } from "lucide-react";

/** Product photo for a bundle line: image_url, then the local /products/{id} files, then a placeholder box. */
export default function BundleItemImage({
  productId,
  imageUrl,
  alt,
  className = "",
}: {
  productId: number;
  imageUrl: string | null;
  alt: string;
  className?: string;
}) {
  const srcs = [
    ...(imageUrl ? [imageUrl] : []),
    `/products/${productId}.png`,
    `/products/${productId}.jpg`,
    `/products/${productId}.webp`,
  ];
  const [index, setIndex] = useState(0);
  const src = srcs[index];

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
          onError={() => setIndex((i) => i + 1)}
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
