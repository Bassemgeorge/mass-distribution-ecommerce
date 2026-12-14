import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Next 16 only allows quality 75 by default; 90 is used by the home category tiles
    qualities: [75, 90],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "niltkbrsuccfwlaistrz.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "plus.unsplash.com" },
      { protocol: "https", hostname: "arkanfoodsegypt.com" },
      { protocol: "https", hostname: "arabfoodstuff.com" },
      { protocol: "https", hostname: "mcprod.spinneys-egypt.com" },
      { protocol: "https", hostname: "cdn.shopify.com" },
      { protocol: "https", hostname: "cdnimg.webstaurantstore.com" },
      { protocol: "https", hostname: "www.nestleprofessionalmena.com" },
    ],
  },
};

export default nextConfig;
