import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Self-contained server bundle for a small production image.
  output: 'standalone',
  poweredByHeader: false,
};

export default nextConfig;
