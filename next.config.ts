import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  output: "standalone",
  logging: { incomingRequests: { ignore: [/^\/reset-password\/?\?/, /^\/design\/shared\/?\?/, /^\/memory\/redeem(?:\/|\?|$)/] } },
  async headers() {
    return ["/forgot-password", "/account/reset-password", "/design/shared", "/memory/redeem", "/memory/invitation"].map((source) => ({
      source,
      headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
    }));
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
