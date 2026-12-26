import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Every page shows live data, so nothing is cached or prerendered.
  turbopack: {
    rules: { '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' } },
  },
}

export default nextConfig
