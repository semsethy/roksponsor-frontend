import type { NextConfig } from "next";

/* /api/* goes to the FastAPI backend, as the old site's vercel.json did. Set BACKEND_URL on Vercel
   (and locally: BACKEND_URL=http://localhost:8000 npm run dev). */
const BACKEND = (process.env.BACKEND_URL || "https://roksponsor-backend.vercel.app").replace(/\/$/, "");

const config: NextConfig = {
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND}/:path*` }];
  },
  async headers() {
    return [{ source: "/(.*)", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ] }];
  },
  images: { unoptimized: true },
};
export default config;
