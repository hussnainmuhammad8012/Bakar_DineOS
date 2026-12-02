/** @type {import('next').NextConfig} */
const apiOrigin =
  process.env.API_INTERNAL_URL ??
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://127.0.0.1:4000';

const nextConfig = {
  experimental: {
    serverActions: { allowedOrigins: ['localhost:3000'] },
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.r2.dev' },
      { protocol: 'https', hostname: '**.cloudflare.com' },
    ],
  },
  // Keep browser API calls on the dashboard origin. The specific /api/backend
  // prefix is used by apiClient; the fallback supports existing dashboard
  // components that call /api/<domain> directly. Next route handlers (login,
  // refresh, logout, onboarding and outlet picker) take precedence.
  async rewrites() {
    return [
      {
        source: '/api/backend/:path*',
        destination: `${apiOrigin}/api/:path*`,
      },
      {
        source: '/api/:path*',
        destination: `${apiOrigin}/api/v1/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
