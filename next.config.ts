import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  serverExternalPackages: ["@libsql/client"],
  experimental: {
    inlineCss: true,
    serverActions: {
      // The final submit carries the wizard state with inline photo data URLs
      // (5 × ~900 KB). The 1 MB default would reject those, and an explicit
      // ceiling keeps Server Actions from being an unbounded upload endpoint.
      bodySizeLimit: "6mb",
    },
  },
  images: {
    // AVIF roughly halves hero image transfer vs WebP.
    formats: ["image/avif", "image/webp"],
  },
};

export default withNextIntl(nextConfig);
