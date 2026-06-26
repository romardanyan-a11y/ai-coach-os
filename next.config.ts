import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "plain-ties-rush.loca.lt",
    "witty-wasps-start.loca.lt",
    "nasty-planets-unite.loca.lt",
  ],
  reactStrictMode: true,
};

export default nextConfig;
