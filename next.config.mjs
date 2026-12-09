import { withPayload } from '@payloadcms/next/withPayload'

/** @type {import('next').NextConfig} */
const nextConfig = {
  // URL siyosati (PLAN.md 7.1): har URL oxirida slash bor.
  trailingSlash: true,
  // Next.js 16.5 repo ildiziga AGENTS.md yozmasin.
  agentRules: false,
  experimental: { agentUpgrade: false },
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  async redirects() {
    return [{ source: '/', destination: '/uz/', permanent: true }]
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
