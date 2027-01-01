import type { NextConfig } from "next";
import withPWA from "next-pwa";
const config: NextConfig = {
  output: "export",
  outputFileTracingRoot: process.cwd(),
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  trailingSlash: true,
  devIndicators: false,
};
export default withPWA({
  dest: "public",
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === "development",
  publicExcludes: ["!assets/*.zip"],
  runtimeCaching: [
    {
      urlPattern: /\/_next\/static\//,
      handler: "CacheFirst",
      options: { cacheName: "phishguard-assets" },
    },
  ],
})(config);
