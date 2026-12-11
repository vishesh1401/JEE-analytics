/** @type {import('next').NextConfig} */
const config = {
  devIndicators: false,
  poweredByHeader: false,
  env: { JEE_BROWSER_STORAGE: process.env.JEE_BROWSER_STORAGE ?? '' },
  turbopack: { root: process.cwd() },
};

export default config;
