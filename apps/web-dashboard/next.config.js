/** @type {import('next').NextConfig} */
const apiOrigin =
  process.env.API_INTERNAL_URL ??
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://127.0.0.1:4000';

const nextConfig = {
  eslint: { ignoreDuringBuilds: true },
  experimental: {
    serverActions: { allowedOrigins: ['localhost:3000'] },
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.r2.dev' },
      { protocol: 'https', hostname: '**.cloudflare.com' },
    ],
  },
  // Explicit proxy paths are handled before the filesystem. The fallback
  // supports older /api/<domain> browser calls only when no Next route handler
  // exists, so login/refresh/logout and onboarding routes remain local.
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: '/api/backend/:path*',
          destination: `${apiOrigin}/api/:path*`,
        },
      ],
      afterFiles: [],
      fallback: [
        {
          source: '/api/:path*',
          destination: `${apiOrigin}/api/v1/:path*`,
        },
      ],
    };
  },
};

module.exports = nextConfig;
