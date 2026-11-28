import type { NextConfig } from "next";

/**
 * CORS: none.
 *
 * - The admin API (/api/v1/admin/*) and staff sign-in (/api/admin/*) are
 *   same-origin only. The old `Access-Control-Allow-Origin: *` with
 *   credentials on every /api route invited other sites to call them.
 * - The store server (edge routes, setup-key redeem, bootstrap) and the
 *   native desktop and phone apps are not browsers; CORS does not apply.
 * - The public org-tag lookup, the one route that allowed any origin, is gone:
 *   phones sign in by email (D-18).
 */
const nextConfig: NextConfig = {
  /**
   * Pages folded into others by the 2026-11 site redesign (docs/design/site-redesign-2026-11.md).
   * Permanent, so search engines move the old addresses' ranking to the new ones; each lands on the
   * section that replaced it.
   */
  async redirects() {
    return [
      { source: "/contact", destination: "/about#contact", permanent: true },
      { source: "/product/desktop", destination: "/product#desktop", permanent: true },
      { source: "/product/mobile", destination: "/product#mobile", permanent: true },
      { source: "/product/service", destination: "/product#where-it-runs", permanent: true },
      { source: "/how-it-works", destination: "/product#where-it-runs", permanent: true }
    ];
  }
};

export default nextConfig;
