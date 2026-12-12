/**
 * Server ishga tushganda Payload’ni ishga tushiradi: jobs.autoRun (rejalashtirilgan nashr, har daqiqa)
 * birinchi so‘rovni kutmasdan ishlay boshlaydi. Tashqi cron kerak emas.
 * O‘chirish: PAYLOAD_DISABLE_JOBS=1 (masalan, bir nechta replika bo‘lsa — faqat bittasida yoqing).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.PAYLOAD_DISABLE_JOBS === '1') return
  if (process.env.NEXT_PHASE === 'phase-production-build') return
  const [{ getPayload }, { default: config }] = await Promise.all([import('payload'), import('@payload-config')])
  // cron: true — aks holda Payload autoRun cron’larini faqat REST/admin so‘rovida yoqadi (frontend getPayload yoqmaydi).
  await getPayload({ config, cron: true })
}
