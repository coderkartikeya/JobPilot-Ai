import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Resume uploads: 4 MB of file, plus room for the form around it.
  experimental: { serverActions: { bodySizeLimit: "4.4mb" } },
  // Loads its own data files by path, which bundling breaks.
  serverExternalPackages: ["pdfkit"],
  // Read from disk at run time, so the build can't find them by itself.
  outputFileTracingIncludes: { "/dashboard/resume/**": ["./src/assets/fonts/*.ttf"] },
  headers: async () => [{ source: "/(.*)", headers: securityHeaders }],
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
