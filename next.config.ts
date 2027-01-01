import type { NextConfig } from "next";
import { ACCEPTS_GZIP } from "./lib/accepts-gzip";

const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  headers: async () => [
    {
      // Next.js drops this header when a route sets it
      source: "/api/stream",
      has: [{ type: "header", key: "accept-encoding", value: ACCEPTS_GZIP }],
      headers: [{ key: "Content-Encoding", value: "gzip" }],
    },
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
      ],
    },
  ],
};

export default config;
