import type { NextConfig } from "next";
import { fileURLToPath } from "url";
import { withSentryConfig } from "@sentry/nextjs";

// next.config is compiled to ESM by Next 16 — __dirname is undefined there.
const projectRoot = fileURLToPath(new URL(".", import.meta.url));

const SUPABASE_HOST = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
  : "*.supabase.co";

// LiveKit (voice/video calls): the browser opens a signalling WebSocket (wss) plus
// HTTPS validate/region calls to the LiveKit server whose URL the call API returns.
// Without this host in connect-src the CSP blocks the connection and every call fails
// to connect. Use the configured LIVEKIT_URL host, else LiveKit Cloud's wildcard.
let LIVEKIT_CONNECT = "https://*.livekit.cloud wss://*.livekit.cloud";
try {
  if (process.env.LIVEKIT_URL) {
    const lk = new URL(process.env.LIVEKIT_URL);
    LIVEKIT_CONNECT = `https://${lk.host} wss://${lk.host}`;
  }
} catch { /* malformed LIVEKIT_URL: keep the LiveKit Cloud wildcard */ }

// Vercel's Live feedback toolbar is only useful on Preview deployments. Keep it
// out of the production CSP entirely so the production custom domain never
// allowlists third-party tooling (handover item: vercel.live in production CSP).
const VERCEL_LIVE = process.env.VERCEL_ENV === "production" ? "" : " https://vercel.live";

const CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "upgrade-insecure-requests",
  // Next.js/Turbopack requires inline script for hydration; inline styles are used app-wide (React style props)
  `script-src 'self' 'unsafe-inline' https://js.stripe.com https://connect-js.stripe.com https://browser.sentry-cdn.com https://js.sentry-cdn.com https://api.mapbox.com${VERCEL_LIVE}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https://images.unsplash.com https://lh3.googleusercontent.com https://*.googleusercontent.com https://res.cloudinary.com https://*.supabase.co https://replicate.delivery https://*.replicate.delivery",
  "font-src 'self' data: https://fonts.gstatic.com",
  "media-src 'self' blob: data: https:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  `connect-src 'self' https://${SUPABASE_HOST} wss://${SUPABASE_HOST} https://*.supabase.co https://api.openrouter.ai https://api.stripe.com https://js.stripe.com https://connect-js.stripe.com https://m.stripe.network https://api.mapbox.com https://events.mapbox.com https://*.sentry.io https://storage.googleapis.com ${LIVEKIT_CONNECT}`,
  "frame-src https://js.stripe.com https://hooks.stripe.com https://connect-js.stripe.com",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: CSP },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self), payment=(self)" },
];

// Vercel serves everything in public/ as `public, must-revalidate, max-age=0`,
// which forces a 304 revalidation round trip for every single asset. The
// gallery alone is ~1000 files / 228MB, so a normal scroll was paying an
// origin round trip per image and nothing ever came out of the HTTP cache.
// These are stable, effectively immutable files, so cache them for a year.
// Deliberately NOT listed: /sw-muse.js (must update on every deploy) and
// /manifest.webmanifest (revalidate so icon/start_url changes land promptly).
const LONG_CACHE = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];
const LONG_CACHE_SOURCES = [
  "/models/:path*",
  "/studio/:path*",
  "/videos/:path*",
  "/screenshots/:path*",
  "/muse-icon.png",
  "/muse-app-icon.png",
  "/wyz-crown-icon.png",
  "/og-image.png",
  "/apple-touch-icon.png",
  "/favicon-192x192.png",
  "/favicon-512x512.png",
  "/favicon.ico",
];

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "*.googleusercontent.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "*.supabase.co" },
    ],
  },
  compress: true,
  experimental: {
    optimizePackageImports: ["react-icons"],
  },
  turbopack: {
    root: projectRoot,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      // Stable static assets: cache for a year (see LONG_CACHE_SOURCES).
      ...LONG_CACHE_SOURCES.map((source) => ({ source, headers: LONG_CACHE })),
      // HTML documents must never be cached, a stale shell references dead
      // /_next/ chunk URLs and renders a blank screen. Always revalidate.
      {
        source: "/muse",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          // Belt-and-braces noindex for the authenticated shell, beyond the
          // <meta name="robots"> in (muse)/layout.tsx — crawlers that ignore
          // meta (or read the raw response) still won't index it. Scoped to the
          // exact app route so public pages under /muse/* stay indexable.
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/muse/landing",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: "wyz-designtm",
  project: "javascript-nextjs-zh",
  silent: true,
  disableLogger: true,
  sourcemaps: {
    // Production stack traces should map back to real source files. Enabled
    // (disable: false) so Sentry reports aren't minified "chunk-abc123.js:1".
    disable: false,
  },
  widenClientFileUpload: true,
});