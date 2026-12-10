import config from '@payload-config'
import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

/**
 * CMS jonli ko‘rinishi: faqat tizimga kirgan muharrir uchun draft rejimini yoqadi
 * va sahifaga yo‘naltiradi (/preview/?path=/uz/...). Chiqish: /preview/?exit=1
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const draft = await draftMode()
  if (url.searchParams.get('exit')) {
    draft.disable()
    redirect('/')
  }
  const path = url.searchParams.get('path') || '/'
  if (!path.startsWith('/') || path.startsWith('//')) return new Response('Noto‘g‘ri manzil', { status: 400 })
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: request.headers })
  if (!user) return new Response('Avval CMS’ga kiring', { status: 401 })
  draft.enable()
  redirect(path)
}
