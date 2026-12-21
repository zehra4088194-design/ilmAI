import type { NextConfig } from 'next';
import { withSentryConfig } from '@sentry/nextjs';

const sentryBuildEnabled = Boolean(
  process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT
);

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  output: 'standalone',
  poweredByHeader: false,
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  serverExternalPackages: ['tesseract.js', 'tesseract.js-core'],
  experimental: {
    // Optional for small CI/Coolify builders; keeps runtime behavior unchanged.
    ...(process.env.NEXT_BUILD_LOW_MEMORY === 'true' ? { cpus: 1, webpackMemoryOptimizations: true } : {}),
    ppr: false,
    reactCompiler: false,
    optimizePackageImports: ['lucide-react', 'recharts'],
    // Next's own Server Action body parser defaults to 1MB and rejects anything larger before the
    // action's own code (and its try/catch) ever runs — that's an unhandled request-level failure,
    // not a caught app error, so it surfaces as the generic error boundary. Several school/college
    // logo, avatar, and resource-upload actions accept files up to 4-10MB (see MAX_LOGO_BYTES in
    // school-erp/storage.ts and its college-erp mirror), which this default silently broke for any
    // upload past 1MB — this is what made "upload a logo, hit save" crash instead of failing with
    // a real error message.
    serverActions: { bodySizeLimit: '10mb' },
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
      { protocol: 'https', hostname: 'drive.google.com' },
    ],
    formats: ['image/avif', 'image/webp'],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=()' },
        ],
      },
      {
        source: '/games/redline-rush.html',
        headers: [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }, { key: 'Cache-Control', value: 'private, no-store' }],
      },
      {
        // Only these exact simulator documents may be framed by Study.
        source: '/project-experiences/:slug(space-exploration|plants)/index.html',
        headers: [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }, { key: 'Cache-Control', value: 'private, no-store' }],
      },
    ];
  },
  async redirects() {
    return [
      { source: '/home', destination: '/', permanent: true },
      { source: '/sign-in', destination: '/login', permanent: true },
      { source: '/sign-up', destination: '/register', permanent: true },
      { source: '/privacy-policy', destination: '/privacy', permanent: true },
      { source: '/terms-of-service', destination: '/terms', permanent: true },
      { source: '/cookie-policy', destination: '/cookies', permanent: true },
      { source: '/refund', destination: '/refund-policy', permanent: true },
      { source: '/help-center', destination: '/help', permanent: true },
    ];
  },
};

export default sentryBuildEnabled
  ? withSentryConfig(nextConfig, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      silent: true,
      webpack: {
        treeshake: { removeDebugLogging: true },
      },
      sourcemaps: {
        disable: false,
      },
    })
  : nextConfig;
