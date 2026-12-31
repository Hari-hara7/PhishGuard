declare module "next-pwa" {
  import type { NextConfig } from "next";
  import type { GenerateSWOptions } from "workbox-build";
  type Options = Partial<GenerateSWOptions> & {
    dest: string;
    disable: boolean;
    register: boolean;
    publicExcludes: string[];
  };
  export default function withPWA(options: Options): (nextConfig: NextConfig) => NextConfig;
}
