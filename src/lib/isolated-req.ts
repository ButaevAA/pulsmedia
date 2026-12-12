import type { PayloadRequest } from 'payload'

/**
 * Hook ichidagi ichki Local API chaqiruvlari uchun so‘rov nusxasi.
 * Payload `createLocalReq` berilgan req’ni o‘zgartiradi (`req.locale = 'all'`, `req.query.depth`),
 * natijada asosiy so‘rovning qolgan qismi boshqa tilda yoziladi. Bundan tashqari, req’dagi DataLoader
 * (`depth` bilan bog‘lanishlarni to‘ldirish) asl req’ni yopib olgan va o‘z `payload.find` chaqiruvida
 * yana asl req’ning tilini almashtiradi. Nusxa tranzaksiya, foydalanuvchi va kontekstni saqlaydi,
 * o‘z DataLoader’ini oladi; locale/fallbackLocale/query o‘zgarishlari asl so‘rovga o‘tmaydi.
 */
export function isolatedReq(req: PayloadRequest): PayloadRequest {
  const copy = Object.assign({}, req) as PayloadRequest
  // Request getter’lari (headers) nusxaga o‘tmaydi: aniq ko‘chiramiz.
  if (req.headers) (copy as { headers: Headers }).headers = req.headers
  copy.query = { ...(req.query ?? {}) }
  // createLocalReq nusxa uchun yangi DataLoader yaratadi (getDataLoader(copy)).
  ;(copy as { payloadDataLoader?: unknown }).payloadDataLoader = undefined
  return copy
}
