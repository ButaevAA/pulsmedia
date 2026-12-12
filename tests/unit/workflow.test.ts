import { describe, expect, it } from 'vitest'

import { articleCreate, articleUpdate } from '../../src/access'
import { isolatedReq } from '../../src/lib/isolated-req'
import { checkReadiness, localeStatuses, publishIssues, type ArticleForCheck, type ArticleVariant } from '../../src/lib/readiness'
import { approvalStamp, exceptionChangeError, exceptionReasonOk, publishError, workflowTransitionError } from '../../src/lib/workflow'

const req = (role?: string, id = 7) => ({ req: { user: role ? { id, role } : null } }) as never
const call = (fn: typeof articleUpdate, role: string | undefined, data?: object) => fn({ ...(req(role) as object), data } as never)

describe('rollar: material access', () => {
  it('muharrir va admin hamma materialni tahrirlaydi va nashr qiladi', () => {
    for (const r of ['editor', 'admin']) {
      expect(call(articleUpdate, r)).toBe(true)
      expect(call(articleUpdate, r, { _status: 'published' })).toBe(true)
    }
  })
  it('muallif — faqat o‘z draftlari, nashr/rejalashtirishsiz', () => {
    expect(call(articleUpdate, 'author')).toEqual({ and: [{ createdBy: { equals: 7 } }, { workflow: { equals: 'draft' } }] })
    expect(call(articleUpdate, 'author', { _status: 'published' })).toBe(false)
    expect(call(articleCreate, 'author', { _status: 'published' })).toBe(false)
    expect(call(articleCreate, 'author', { _status: 'draft' })).toBe(true)
  })
  it('mehmon hech narsa yozmaydi', () => {
    expect(call(articleUpdate, undefined)).toBe(false)
    expect(call(articleCreate, undefined)).toBe(false)
  })
})

describe('tahririy oqim', () => {
  it('muallif: draft → tahrirda mumkin, tasdiq mumkin emas', () => {
    expect(workflowTransitionError('author', 'draft', 'in_review')).toBeNull()
    expect(workflowTransitionError('author', 'draft', 'approved')).toMatch(/tasdiqlay olmaydi/)
    expect(workflowTransitionError('author', 'in_review', 'approved')).toMatch(/tasdiqlay olmaydi/)
    expect(workflowTransitionError('author', 'approved', 'draft')).toMatch(/qaytara olmaydi/)
  })
  it('muharrir va admin har qanday o‘tish; o‘zgarishsiz — xato emas', () => {
    expect(workflowTransitionError('editor', 'draft', 'approved')).toBeNull()
    expect(workflowTransitionError('admin', 'approved', 'draft')).toBeNull()
    expect(workflowTransitionError('author', 'approved', 'approved')).toBeNull()
  })
  it('nashr: muallif emas va faqat tasdiqlangan', () => {
    expect(publishError('author', 'approved')).toMatch(/Muallif nashr qila olmaydi/)
    expect(publishError('editor', 'in_review')).toMatch(/Tasdiqlanmagan holat/)
    expect(publishError('editor', 'approved')).toBeNull()
    expect(publishError(undefined, 'approved')).toBeNull()
  })
  it('istisno: faqat muharrir; o‘zgarmagan qiymat (autosave) xato emas; sabab kamida 10 belgi', () => {
    expect(exceptionChangeError('author', { enabled: true, reason: 'Tezkor xabar' }, null)).toMatch(/muharrir yoki admin/)
    expect(exceptionChangeError('author', { enabled: true, reason: 'x' }, { enabled: true, reason: 'x' })).toBeNull()
    expect(exceptionChangeError('author', { enabled: false, reason: null }, null)).toBeNull()
    expect(exceptionChangeError('editor', { enabled: true, reason: 'Tezkor xabar' }, null)).toBeNull()
    expect(exceptionReasonOk('qisqa')).toBe(false)
    expect(exceptionReasonOk('Tarjima 2 soatda tayyor')).toBe(true)
  })
  it('approvedBy: tasdiqda yoziladi, tasdiqdan chiqsa tozalanadi', () => {
    const now = new Date('2026-12-10T10:00:00Z')
    expect(approvalStamp('in_review', 'approved', 5, now)).toEqual({ approvedBy: 5, approvedAt: now.toISOString() })
    expect(approvalStamp('approved', 'draft', 5)).toEqual({ approvedBy: null, approvedAt: null })
    expect(approvalStamp('approved', 'approved', 5)).toBeUndefined()
    expect(approvalStamp('draft', 'in_review', 5)).toBeUndefined()
  })
})

const variant = (over: Partial<ArticleVariant> = {}): ArticleVariant => ({
  title: 'Sarlavha', slug: 's', lead: 'Qisqa kirish', bodyText: 'Matn', keyPoints: ['Fikr'], coverAlt: 'Alt', translationStatus: 'ready', ...over,
})
const base = (over: Partial<ArticleForCheck> = {}): ArticleForCheck => ({
  format: 'news', section: 'banks', authorsCount: 1, hasCover: true, sourcesCount: 1,
  variants: { uz: variant(), ru: variant(), en: variant() }, ...over,
})
const codes = (r: { blocking: { code: string }[]; warnings: { code: string }[] }) => ({ b: r.blocking.map((i) => i.code), w: r.warnings.map((i) => i.code) })

describe('nashrga tayyorlik: qo‘shimcha qoidalar', () => {
  it('tasdiqlanmagan holat — to‘suvchi', () => {
    expect(codes(checkReadiness(base({ approved: false }))).b).toContain('workflow')
    expect(checkReadiness(base({ approved: true })).status).toBe('ready')
  })
  it('istisno sababi qisqa — to‘suvchi', () => {
    const r = checkReadiness(base({ variants: { uz: variant() }, exception: { enabled: true, reason: 'test' } }))
    expect(codes(r).b).toContain('exceptionReason')
    expect(r.publishLocales).toEqual([])
  })
  it('umumiy / takror description, uzun preview, ulashish rasmi alti — ogohlantirish', () => {
    const long = 'x'.repeat(320)
    const r = checkReadiness(base({
      variants: {
        uz: variant({ seoDescription: 'Qisqa tavsif' }),
        ru: variant({ seoDescription: 'Bir xil uzun tavsif matni, ikki tilda aynan takrorlangan va tarjima qilinmagan.' }),
        en: variant({ seoDescription: 'Bir xil uzun tavsif matni, ikki tilda aynan takrorlangan va tarjima qilinmagan.', lead: long, hasOgImage: true, ogImageAlt: '' }),
      },
      duplicateDescriptions: { ru: true },
      duplicateTitles: { uz: true },
    }))
    expect(r.blocking).toEqual([])
    expect(r.warnings).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: 'descGeneric', locale: 'uz' }),
      expect.objectContaining({ code: 'descGeneric', locale: 'ru' }),
      expect.objectContaining({ code: 'descDuplicate', locale: 'ru' }),
      expect.objectContaining({ code: 'titleDuplicate', locale: 'uz' }),
      expect.objectContaining({ code: 'previewLong', locale: 'en' }),
      expect.objectContaining({ code: 'ogAlt', locale: 'en' }),
    ]))
  })
  it('noindex / nosnippet — to‘suvchi', () => {
    expect(codes(checkReadiness(base({ robots: { noindex: true, nosnippet: true } }))).b).toEqual(expect.arrayContaining(['noindex', 'nosnippet']))
  })
})

describe('har til bo‘yicha holat (admin paneli)', () => {
  it('Tayyor / Tuzatish kerak / Tekshirish kerak', () => {
    const r = checkReadiness(base({ variants: { uz: variant(), ru: variant({ lead: '' }), en: variant({ coverAlt: '' }) } }))
    expect(localeStatuses(r).map((s) => s.status)).toEqual(['ready', 'fix', 'review'])
  })
  it('tayyor deb belgilanmagan til va istisno', () => {
    const r1 = checkReadiness(base({ variants: { uz: variant(), ru: variant() } }))
    expect(localeStatuses(r1).find((s) => s.locale === 'en')?.status).toBe('fix')
    expect(publishIssues(r1).blocking.map((i) => i.code)).toContain('locales')
    const r2 = checkReadiness(base({ variants: { uz: variant(), ru: variant() }, exception: { enabled: true, reason: 'Tarjima ertaga tayyor bo‘ladi' } }))
    expect(localeStatuses(r2).map((s) => s.status)).toEqual(['ready', 'ready', 'excluded'])
  })
  it('tasdiq yo‘qligi tillar holatini buzmaydi, umumiy shart sifatida chiqadi', () => {
    const r = checkReadiness(base({ approved: false }))
    expect(localeStatuses(r).every((s) => s.status === 'ready')).toBe(true)
    expect(publishIssues(r).blocking.map((i) => i.code)).toEqual(['workflow'])
  })
})

describe('isolatedReq', () => {
  it('ichki chaqiruv locale/query o‘zgarishlari asl so‘rovga o‘tmaydi', () => {
    const original = { payloadDataLoader: { load: () => null }, locale: 'ru', fallbackLocale: null, query: { depth: 0 }, transactionID: 'tx1', user: { id: 1 }, context: { a: 1 } } as never
    const copy = isolatedReq(original) as unknown as Record<string, any>
    // Payload createLocalReq shunday qiladi:
    copy.locale = 'all'
    copy.query.depth = 1
    expect((original as any).locale).toBe('ru')
    expect((original as any).query.depth).toBe(0)
    expect(copy.transactionID).toBe('tx1')
    expect(copy.user).toBe((original as any).user)
    // Asl req’ni yopib olgan DataLoader nusxaga o‘tmaydi (u ham asl req.locale’ni almashtirardi).
    expect(copy.payloadDataLoader).toBeUndefined()
  })
})
