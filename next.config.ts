import type { NextConfig } from 'next'

// Reads receipts on our own server. It starts its own worker from these files, so they travel with the app as they are.
const READER = [
  'tesseract.js/src/**', 'tesseract.js/package.json', 'tesseract.js-core/tesseract-core{,-simd,-relaxedsimd}{,-lstm}.{js,wasm}', 'tesseract.js-core/package.json',
  '@tesseract.js-data/eng/4.0.0_best_int/*', 'wasm-feature-detect/**', 'regenerator-runtime/**', 'is-url/**', 'bmp-js/**',
  'zlibjs/**', 'node-fetch/**', 'whatwg-url/**', 'tr46/**', 'webidl-conversions/**',
].map((path) => `node_modules/${path}`)

const nextConfig: NextConfig = {
  // Every page shows live data, so nothing is cached or prerendered.
  turbopack: {
    rules: { '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' } },
  },
  serverExternalPackages: ['tesseract.js'],
  outputFileTracingIncludes: { '/b/*': READER }, // A pattern: '/b/[code]' would mean one letter out of c, o, d and e.
  experimental: { serverActions: { bodySizeLimit: '2mb' } }, // A receipt. The browser makes it smaller than 1 MB first.
  headers: async () => [
    {
      // Private links stay out of search engines and are never passed on to other sites.
      source: '/b/:path*',
      headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
    },
  ],
}

export default nextConfig
