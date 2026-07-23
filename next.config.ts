import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  serverExternalPackages: ["@libsql/client"],
  experimental: {
    inlineCss: true,
  },
  images: {
    // AVIF roughly halves hero image transfer vs WebP.
    formats: ["image/avif", "image/webp"],
  },
};

export default withNextIntl(nextConfig);
