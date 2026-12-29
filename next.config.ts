import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  output: "standalone",
  // OpenCV's universal build includes a Node branch that the browser worker never uses.
  turbopack: { resolveAlias: {
    fs: { browser: "./lib/browser-empty.ts" },
    crypto: { browser: "./lib/browser-empty.ts" },
  } },
  webpack(config, { isServer }) {
    if (!isServer) config.resolve.fallback = { ...config.resolve.fallback, fs: false, crypto: false };
    return config;
  },
  logging: { incomingRequests: { ignore: [
    /^\/reset-password\/?\?/, /^\/design\/shared\/?\?/, /^\/memory\/redeem(?:\/|\?|$)/, /^\/api\/account\/google\/callback(?:\/|\?|$)/,
  ] } },
  async redirects() {
    return [
      { source: "/account/jewelry", destination: "/account/rings", permanent: true },
      { source: "/account/jewelry/:physicalId", destination: "/account/rings/:physicalId", permanent: true },
    ];
  },
  async headers() {
    const privateLinks = ["/forgot-password", "/account/reset-password", "/design/shared", "/memory/redeem", "/memory/invitation"].map((source) => ({
      source,
      headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
    }));
    return [...privateLinks, { source: "/profile", headers: [{ key: "Referrer-Policy", value: "same-origin" }] }];
  },
  images: {
    localPatterns: [
      {
        pathname: "/image/**",
      },
      {
        pathname: "/showcase/**",
      },
      {
        pathname: "/models/**",
      },
    ],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.memora.style",
        pathname: "/templates/*/gallery/**",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "loremflickr.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "cdn.tgdd.vn",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "down-vn.img.susercontent.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "encrypted-tbn1.gstatic.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "img.vietqr.io",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "cdn.vietqr.io",
        pathname: "/bank-assets/round/*.png",
      },

      // ✅ thêm domain gây lỗi
      {
        protocol: "https",
        hostname: "greenmore.vn",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "cdn.tgdd.vn",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "www.mouser.hn",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "cdn.pixabay.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "www.mouser.hn",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
