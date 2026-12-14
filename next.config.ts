import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Pin the project root: a stray package.json in a parent folder (e.g. from running
  // `npm install` one level up) otherwise makes Turbopack resolve tailwindcss from there.
  turbopack: { root: path.join(__dirname) },
};

export default nextConfig;
