import { describe, expect, it } from 'vitest'

import { applyGate, criticalIssues, gateLocale, SCORE_MIN } from '../../src/lib/quality-gate'
import { checkReadiness } from '../../src/lib/readiness'
import { bodyStats, numberTokens, scoreArticle, scoreLocale, sourceKind, type ScoreArticle, type ScoreVariant } from '../../src/lib/seo-geo-score'

// V26 “real-cybersecurity” (tests/fixtures/v26-data.json) — haqiqiy Markaziy bank e’loni asosidagi yangilik.
const text = (t: string) => ({ type: 'text', version: 1, text: t, format: 0, detail: 0, mode: 'normal', style: '' })
const link = (t: string, url: string) => ({ type: 'link', version: 3, fields: { linkType: 'custom', url, newTab: true }, children: [text(t)] })
const para = (...children: unknown[]) => ({ type: 'paragraph', version: 1, children })
const heading = (t: string, tag = 'h2') => ({ type: 'heading', tag, version: 1, children: [text(t)] })
const lex = (...children: unknown[]) => ({ root: { type: 'root', version: 1, children } })

const CBU = 'https://cbu.uz/uz/press_center/releases/4997232/'
const v26Body = lex(
  para(
    link('Markaziy bank', CBU),
    text(' 23-noyabr kuni tijorat banklarining axborot va kiberxavfsizligi bo‘yicha minimal talablarini yangilash loyihasini e’lon qildi. Takliflar jamoatchilik muhokamasiga chiqarilgan; bu xabar ularni kuchga kirgan talablar sifatida taqdim etmaydi.'),
  ),
  para(text('Loyihada masofadan ishlashda ko‘p bosqichli himoya, ayrim bulut xizmatlari va autsorsingdan foydalanish imkoniyatlari ko‘zda tutilgan. Regulyator bank siri hamda shaxsga doir mijoz ma’lumotlarini xalqaro bulutlarga uzatish cheklovi saqlanishini qayd etgan.')),
  para(text('Takliflar orasida zaxira data-markazini asosiy markazdan kamida 200 kilometr uzoqda joylashtirish va kiberhodisani 24 soat ichida ma’lum qilish ham bor. Birinchi band uchun 2028-yil 1-yanvar muddati ko‘rsatilgan. Tafsilotlar va loyihaning huquqiy holatini asl manbadan tekshirish mumkin.')),
)
const v26Variant = (over: Partial<ScoreVariant> = {}): ScoreVariant => ({
  title: 'Banklar kiberxavfsizligi talablarini yangilash loyihasi muhokamaga qo‘yildi',
  slug: 'banklar-kiberxavfsizligi-talablari-loyihasi',
  lead: 'Markaziy bank masofaviy ish, bulut xizmatlari va kiberhodisalar haqida xabar berish tartibini takomillashtirishni taklif qilmoqda.',
  keyPoints: ['Hujjat — muhokamaga qo‘yilgan loyiha.', 'Masofaviy ish, bulut va autsorsing talablari ko‘rib chiqilmoqda.', 'Mijoz ma’lumotlari himoyasi bo‘yicha cheklovlar saqlanadi.'],
  body: v26Body,
  coverAlt: 'Bank serverlari xonasi',
  translationStatus: 'ready',
  ...over,
})
const v26News = (over: Partial<ScoreArticle> = {}): ScoreArticle => ({
  format: 'news',
  section: 1,
  authorsCount: 1,
  hasCover: true,
  sources: [{ name: 'Markaziy bank', url: CBU, kind: 'primary', publishedAt: '2026-11-23' }],
  facts: [],
  topicsCount: 2,
  organizationsCount: 1,
  publishedAt: '2026-11-23T12:00:00+05:00',
  exception: { enabled: true, reason: 'V26 namunaviy materiali: faqat o‘zbekcha.' },
  variants: { uz: v26Variant() },
  ...over,
})
const NOW = new Date('2026-12-01T09:00:00Z')

// Yupqa material: bitta qisqa jumla, manbasiz, lead va asosiy fikrlarsiz.
const thin = (): ScoreArticle => ({
  format: 'news',
  section: 1,
  authorsCount: 1,
  hasCover: false,
  sources: [],
  variants: { uz: { title: 'Stavka', slug: 'stavka', lead: '', keyPoints: [], body: lex(para(text('Markaziy bank stavkani saqladi.'))), translationStatus: 'ready' } },
})

describe('SEO/GEO bahosi: rubrika', () => {
  it('mezonlar addendum 4.4 dagi og‘irliklar bilan (jami 10 + 10)', () => {
    const s = scoreLocale(v26News(), 'uz', NOW)
    expect(s.criteria.seo.map((c) => c.max)).toEqual([2, 1.5, 2, 1.5, 1, 2])
    expect(s.criteria.geo.map((c) => c.max)).toEqual([2, 2.5, 2, 1.5, 1, 1])
    for (const c of [...s.criteria.seo, ...s.criteria.geo]) {
      expect(c.points).toBeGreaterThanOrEqual(0)
      expect(c.points).toBeLessThanOrEqual(c.max)
    }
  })

  it('deterministik: bir xil kirish — bir xil natija', () => {
    expect(scoreLocale(v26News(), 'uz', NOW)).toEqual(scoreLocale(v26News(), 'uz', NOW))
  })

  it('yaxshi V26 yangiligi birlamchi manba bilan ikkala bahoda ≥ 9', () => {
    const s = scoreLocale(v26News(), 'uz', NOW)
    expect(s.seo).toBeGreaterThanOrEqual(SCORE_MIN)
    expect(s.geo).toBeGreaterThanOrEqual(SCORE_MIN)
    // Qisqa yangilikdan FAQ, metodika yoki uzun tahlil talab qilinmaydi.
    expect(s.tasks.join(' ')).not.toMatch(/metodika|FAQ|oraliq sarlavha/i)
  })

  it('yupqa material ikkala bahoda ham o‘tmaydi va aniq vazifalar oladi', () => {
    const s = scoreLocale(thin(), 'uz', NOW)
    expect(s.seo).toBeLessThan(SCORE_MIN)
    expect(s.geo).toBeLessThan(6)
    expect(s.tasks.length).toBeGreaterThan(5)
    expect(s.tasks.every((t) => t.startsWith('Tuzatish: '))).toBe(true)
    expect(s.tasks.join(' ')).toMatch(/manba/)
    expect(s.tasks.join(' ')).toMatch(/lead/)
  })

  it('birlamchi manbasiz (faqat ikkilamchi) yangilik GEO’da tushadi', () => {
    const s = scoreLocale(v26News({ sources: [{ name: 'Kun.uz', url: 'https://kun.uz/news/1', kind: 'secondary', publishedAt: '2026-11-23' }] }), 'uz', NOW)
    expect(s.geo).toBeLessThan(SCORE_MIN)
    expect(s.criteria.geo.find((c) => c.key === 'evidence')!.tasks.join(' ')).toMatch(/birlamchi manba/)
  })

  it('manba turi belgilanmagan rasmiy domen — birlamchi (taxminiy), turini belgilash vazifasi bilan', () => {
    expect(sourceKind({ url: CBU })).toEqual({ kind: 'primary', inferred: true })
    expect(sourceKind({ url: 'https://kun.uz/x' })).toEqual({ kind: null, inferred: true })
    expect(sourceKind({ url: 'https://kun.uz/x', kind: 'secondary' })).toEqual({ kind: 'secondary', inferred: false })
    expect(sourceKind({ url: 'https://x.com', ref: { sourceType: 'regulator' } })).toEqual({ kind: 'primary', inferred: true })
    const s = scoreLocale(v26News({ sources: [{ name: 'Markaziy bank', url: CBU, publishedAt: '2026-11-23' }] }), 'uz', NOW)
    expect(s.tasks.join(' ')).toMatch(/manba turini/)
    expect(s.geo).toBeGreaterThanOrEqual(SCORE_MIN)
  })

  it('format bo‘yicha: tahlil uchun oraliq sarlavha, metodika va faktlar kutiladi', () => {
    const asAnalysis = scoreLocale(v26News({ format: 'analysis' }), 'uz', NOW)
    expect(asAnalysis.geo).toBeLessThan(SCORE_MIN)
    expect(asAnalysis.tasks.join(' ')).toMatch(/metodika/)
    expect(asAnalysis.tasks.join(' ')).toMatch(/oraliq sarlavha/)
  })

  it('to‘liq tahlil (sarlavhalar, metodika, faktlar jadvali) ≥ 9', () => {
    const p = (n: number) => para(text(`${n}-paragraf. ${'Bank kartalari bo‘yicha komissiyalar va ularning mijozlarga ta’siri batafsil ko‘rib chiqiladi, '.repeat(6)}`))
    const body = lex(
      para(text('Tahlil '), link('Markaziy bank', CBU), text(' ma’lumotlariga tayanadi.')),
      heading('Asosiy raqamlar'), p(1), p(2),
      heading('Metodologiya'), para(text('Qanday hisobladik: komissiyalar 2026-yil oktabr holatiga bank tariflaridan olindi.')), p(3),
      heading('Xulosa'), p(4), para(text('Batafsil: '), link('kartalar sharhi', '/uz/banklar/kartalar/')),
    )
    const facts = [1, 2, 3].map((n) => ({ claim: { uz: `Komissiya ${n}%` }, claimType: 'fact', value: n, unit: '%', period: '2026-10', sourceUrl: CBU, locator: `${n}-jadval`, verified: true }))
    const s = scoreLocale(
      v26News({ format: 'analysis', facts, targetEntitiesCount: 1, variants: { uz: v26Variant({ body, intent: 'Kartalar bo‘yicha komissiyalar qancha?', seoDescription: 'Banklarning karta komissiyalari: raqamlar, metodika va mijozlar uchun xulosa.' }) } }),
      'uz',
      NOW,
    )
    expect(s.seo).toBeGreaterThanOrEqual(SCORE_MIN)
    expect(s.geo).toBeGreaterThanOrEqual(SCORE_MIN)
  })

  it('tarjimada raqam farq qilsa — til mosligi vazifasi', () => {
    const a = v26News({
      exception: null,
      variants: {
        uz: v26Variant({ lead: 'Markaziy bank kiberhodisani 24 soat ichida ma’lum qilishni taklif qilmoqda, loyiha muhokamada.' }),
        ru: v26Variant({ slug: 'kiber-ru', lead: 'ЦБ предлагает сообщать о киберинцидентах в течение 48 часов; проект обсуждается публично.' }),
        en: v26Variant({ slug: 'cyber-en', lead: 'The central bank proposes reporting cyber incidents within 24 hours; the draft is under discussion.' }),
      },
    })
    const ru = scoreLocale(a, 'ru', NOW)
    expect(ru.tasks.join(' ')).toMatch(/raqamlar .*mos emas/)
    const en = scoreLocale(a, 'en', NOW)
    expect(en.tasks.join(' ')).toMatch(/RU versiyasi bilan mos emas/)
  })

  it('scoreArticle faqat mazmuni bor tillarni baholaydi', () => {
    expect(Object.keys(scoreArticle(v26News(), NOW))).toEqual(['uz'])
  })
})

describe('yordamchilar', () => {
  it('numberTokens: ming ajratuvchilari va o‘nli kasr', () => {
    expect(numberTokens('1 000 so‘m, 1,000 USD, 14,5% va 14.5%')).toEqual(['1000', '14.5'])
  })
  it('bodyStats: ichki va tashqi havolalar, H1', () => {
    const b = bodyStats(lex(heading('X', 'h1'), para(link('a', '/uz/x/'), link('b', 'https://pulsnotes.uz/ru/'), link('c', CBU))))
    expect(b.h1).toBe(1)
    expect(b.links.map((l) => l.internal)).toEqual([true, true, false])
  })
})

describe('Quality Gate', () => {
  const ready = (a: ScoreArticle) =>
    checkReadiness({
      format: a.format, section: a.section, authorsCount: a.authorsCount, hasCover: a.hasCover, sourcesCount: a.sources?.length ?? 0,
      exception: a.exception, variants: Object.fromEntries(Object.entries(a.variants).map(([l, v]) => [l, { ...v, bodyText: 'x', keyPoints: v?.keyPoints as string[] }])),
    })

  it('yaxshi material o‘tadi (pass)', () => {
    const a = v26News()
    const { readiness, decisions } = applyGate(ready(a), scoreArticle(a, NOW), {}, a)
    expect(decisions[0].result).toBe('pass')
    expect(readiness.publishLocales).toEqual(['uz'])
  })

  it('yupqa material bloklanadi: xabar kamchilikli mezonlarni sanaydi', () => {
    const a = thin()
    const d = gateLocale('uz', scoreLocale(a, 'uz', NOW), null, [])
    expect(d.result).toBe('blocked')
    expect(d.reasons.join(' ')).toMatch(/SEO bali .*\/10 \(kamida 9 kerak\): .*Qidiruv niyati/)
    expect(d.reasons.join(' ')).toMatch(/GEO bali .*Birlamchi manbalar/)
  })

  it('tahrirchi ≥ 9 va izoh bilan — override; izohsiz — hisobga olinmaydi', () => {
    const s = scoreLocale(thin(), 'uz', NOW)
    expect(gateLocale('uz', s, { seoScore: 9, geoScore: 9.5, notes: 'Qisqa tezkor xabar, manba keyin qo‘shiladi' }, []).result).toBe('override')
    const noNote = gateLocale('uz', s, { seoScore: 9, geoScore: 9 }, [])
    expect(noNote.result).toBe('blocked')
    expect(noNote.reasons.join(' ')).toMatch(/izohsiz/)
    expect(gateLocale('uz', s, { seoScore: 8.5, geoScore: 9, notes: 'Yetarli izoh matni' }, []).result).toBe('blocked')
  })

  it('critical blocker balldan va tahrirchi bahosidan qat’i nazar bloklaydi', () => {
    const a = v26News({ robots: { noindex: true } })
    const r = checkReadiness({ format: 'news', section: 1, authorsCount: 1, hasCover: true, sourcesCount: 1, robots: a.robots, exception: a.exception, variants: { uz: { ...a.variants.uz, bodyText: 'x', keyPoints: ['a'] } as never } })
    const { decisions, readiness } = applyGate(r, scoreArticle(a, NOW), { uz: { seoScore: 10, geoScore: 10, notes: 'Hammasi tekshirildi' } }, a)
    expect(decisions[0].result).toBe('blocked')
    expect(readiness.publishLocales).toEqual([])
  })

  it('jiddiy faktik xato belgisi va manbasiz yangilik fakti — critical', () => {
    const a = v26News({ facts: [{ claim: { uz: 'Stavka 14%' }, claimType: 'fact', value: 14, unit: '%' }] })
    const codes = criticalIssues(a, { uz: { majorIssue: true } }).map((i) => i.code)
    expect(codes).toEqual(['majorIssue', 'primaryEvidence'])
    const secondaryOnly = v26News({ sources: [{ name: 'Kun.uz', url: 'https://kun.uz/1', kind: 'secondary' }], facts: [{ claim: { uz: 'Stavka 14%' }, sourceUrl: 'https://kun.uz/1' }] })
    expect(criticalIssues(secondaryOnly, {}).map((i) => i.message).join(' ')).toMatch(/birlamchi manba yo‘q/)
    // Tahlil formatida bu yangilik qoidasi qo‘llanmaydi (ball orqali baholanadi).
    expect(criticalIssues({ ...a, format: 'analysis' }, {})).toEqual([])
  })
})
