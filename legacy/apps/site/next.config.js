/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    const api = process.env.API_INTERNAL_URL || 'http://localhost:4000';
    return [
      { source: '/api/:path*', destination: `${api}/api/:path*` },
      { source: '/rt', destination: `${api}/rt` },
    ];
  },
  async headers() {
    return [
      {
        source: '/obilet/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=7776000, immutable' },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
