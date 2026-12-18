import { withPayload } from '@payloadcms/next/withPayload'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

/**
 * Xavfsizlik sarlavhalari (har javobga). X-Frame-Options SAMEORIGIN: CMS live preview saytni
 * shu domendagi iframe’da ochadi, begona saytlar esa ocholmaydi. HSTS faqat https domenida
 * (localhost va http preview’da yuborilmaydi).
 */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()' },
  ...(process.env.NODE_ENV === 'production' && siteUrl.startsWith('https://')
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }]
    : []),
]

/** Knowledge Hub hosti: HUB_HOST yoki `agents.` bilan boshlanadigan har qanday host (src/lib/hub.ts isHubHost bilan bir xil). */
const hubHost = (process.env.HUB_HOST || 'agents.pulsnotes.uz').split(':')[0].toLowerCase()
const hubHostPattern = `(?:agents\\..*|${hubHost.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Docker image: kichik .next/standalone/server.js (+ .next/static, public). Dockerfile PULS_STANDALONE=1
  // beradi; lokal `pnpm build && pnpm start` va CI check avvalgidek oddiy chiqishda qoladi.
  output: process.env.PULS_STANDALONE === '1' ? 'standalone' : undefined,
  poweredByHeader: false,
  // URL siyosati (PLAN.md 7.1): har URL oxirida slash bor.
  trailingSlash: true,
  // Next.js 16.5 repo ildiziga AGENTS.md yozmasin.
  agentRules: false,
  experimental: { agentUpgrade: false },
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
  async redirects() {
    // Knowledge Hub hostida (agents.*) `/` → 302 /uz/ proxy’da (PLAN.md 12.3 PR 13); bu yerdagi 308 faqat asosiy sayt uchun.
    const site = [{ type: 'host', value: hubHostPattern }]
    return [
      { source: '/', missing: site, destination: '/uz/', permanent: true },
      // Valyuta sahifalari faqat kod bo‘yicha (/uz/valyuta/usd/); ildiz alohida sahifa emas — asosiy (USD) sahifaga 308.
      { source: '/:lang(uz|ru)/valyuta/', missing: site, destination: '/:lang/valyuta/usd/', permanent: true },
      { source: '/en/currency/', missing: site, destination: '/en/currency/usd/', permanent: true },
    ]
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
