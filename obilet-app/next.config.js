/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    serverComponentsExternalPackages: ['@prisma/client', 'bcryptjs', 'otplib'],
  },
  /**
   * The imported ZIP frontend links to its assets from the document root
   * (`/sefer.css`, `/sayfa.js`, …) because it was a CRA app whose `public/`
   * was the root. Everything lives under `public/mirror/` here, so alias the
   * root paths instead of rewriting the shipped markup.
   */
  async rewrites() {
    const aliases = [
      'sefer.html',
      'sefer.js',
      'sefer.css',
      'sayfa.html',
      'sayfa.js',
      'sayfa.css',
      'sayfa-data.js',
      'demo-banner.js',
      'mirror-city.js',
      'mirror-links.js',
      'mirror-location.js',
      'mirror-api-bridge.js',
      'mirror-home-bootstrap.js',
      'mirror-search-prime.js',
      'mirror-slogan-init.js',
      'mirror-page.css',
      'mirror-responsive.css',
      'site.css',
      'site-mobile.css',
    ];
    return [
      ...aliases.map((file) => ({ source: `/${file}`, destination: `/mirror/${file}` })),
      { source: '/m/:file', destination: '/mirror/m/:file' },
    ];
  },

  async headers() {
    const security = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'geolocation=(), microphone=(), camera=()' },
    ];
    return [
      { source: '/(.*)', headers: security },
      {
        source: '/obilet/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=7776000, immutable' }],
      },
      // Versioned for the assets under /obilet, but the mirror's `.js` and `.css`
      // are edited in place, so a week-long `max-age` strands clients on old
      // code. Revalidate instead and let the ETag 304 them.
      {
        source: '/mirror/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }],
      },
      // Same policy for the root-level aliases created above.
      {
        source: '/:file(sefer|sayfa|sayfa-data|demo-banner|mirror-city|mirror-links|mirror-location|mirror-api-bridge|mirror-home-bootstrap|mirror-search-prime|mirror-slogan-init|mirror-page|mirror-responsive|site|site-mobile).:ext(css|js)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }],
      },
    ];
  },
};

module.exports = nextConfig;
