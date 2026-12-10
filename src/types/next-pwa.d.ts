declare module "next-pwa" {
  import type { NextConfig } from "next";

  type PWAOptions = {
    dest: string;
    register?: boolean;
    skipWaiting?: boolean;
    disable?: boolean;
    scope?: string;
    sw?: string;
    runtimeCaching?: import("workbox-build/build/types").RuntimeCaching[];
    importScripts?: string[];
  };

  const withPWA: (options: PWAOptions) => (config: NextConfig) => NextConfig;
  export default withPWA;
}

declare module "next-pwa/cache" {
  const cache: import("workbox-build/build/types").RuntimeCaching[];
  export default cache;
}
