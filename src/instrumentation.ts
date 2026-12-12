/**
 * Server ishga tushganda Payload’ni ishga tushiradi: jobs.autoRun (rejalashtirilgan nashr, har daqiqa)
 * birinchi so‘rovni kutmasdan ishlay boshlaydi. Tashqi cron kerak emas.
 *
 * Xavfsizlik:
 * - `next build` paytida ishlamaydi (NEXT_PHASE; Payload ham build’da cron yoqmaydi);
 * - ikki marta ishlamaydi: getPayload instansiyasi va “cron yoqilgan” belgisi jarayon bo‘yicha
 *   global keshda (global._payload), admin so‘rovlari (cron: true) shu instansiyani qayta ishlatadi;
 * - o‘chirish: PAYLOAD_DISABLE_JOBS=1 (bir nechta replika bo‘lsa — faqat bittasida yoqing;
 *   shu o‘zgaruvchi config’dagi shouldAutoRun’ni ham o‘chiradi, ya’ni admin so‘rovidan keyin ham ishlamaydi);
 * - baza vaqtincha ishlamasa, sayt baribir ishga tushadi (xato logga yoziladi; cron birinchi admin so‘rovida yoqiladi).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.PAYLOAD_DISABLE_JOBS === '1') return
  if (process.env.NEXT_PHASE === 'phase-production-build') return
  try {
    const [{ getPayload }, { default: config }] = await Promise.all([import('payload'), import('@payload-config')])
    // cron: true — aks holda Payload autoRun cron’larini faqat REST/admin so‘rovida yoqadi (frontend getPayload yoqmaydi).
    await getPayload({ config, cron: true })
  } catch (err) {
    console.error('[instrumentation] Payload jobs runner ishga tushmadi:', err)
  }
}
