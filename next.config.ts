import type { NextConfig } from "next";
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

// .env.local wins over variables already set in the shell. A stale key exported in a
// shell profile (it happened with SERV_API_KEY) would otherwise silently override the file.
if (existsSync(".env.local")) Object.assign(process.env, parseEnv(readFileSync(".env.local", "utf8")));

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Let the Cloudflare quick tunnel load dev assets and HMR.
  allowedDevOrigins: ["*.trycloudflare.com"],
  // CommonJS SDKs with native/optional deps: load them from node_modules on the server.
  serverExternalPackages: ["@solana/web3.js", "@solana/spl-token"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
