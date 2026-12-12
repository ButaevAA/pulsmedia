import { describe, expect, it } from 'vitest'

import { entityKey, entityKeys, entityNames, findEntityMentions, resolveEntity, type ResolvableEntity } from '@/lib/entity-resolve'

const openbank: ResolvableEntity = { id: 1, slug: 'openbank', name: { uz: 'Openbank', ru: 'Опенбанк', en: 'Openbank' }, aliases: [{ value: 'Open Bank' }] }
const xalq: ResolvableEntity = { id: 2, slug: 'xalq', name: { uz: 'Xalq banki', ru: 'Халк банк' }, legalName: { uz: '“Xalq banki” ATB' } }
const cbu: ResolvableEntity = { id: 3, slug: 'cbu', name: { uz: 'Markaziy bank', ru: 'Центральный банк', en: 'Central Bank' }, aliases: [{ value: 'MB' }, { value: 'O‘zbekiston Respublikasi Markaziy banki' }] }
const kapital: ResolvableEntity = { id: 4, slug: 'kapitalbank', name: 'Kapitalbank', brandName: 'Kapital' }
const all = [openbank, xalq, cbu, kapital]

describe('entityKey', () => {
  it('bo‘shliq, defis, registr va kirill yozuvini bir xil kalitga keltiradi', () => {
    const k = entityKey('Openbank')
    expect(k).toBe('openbank')
    for (const v of ['Open Bank', 'OPEN-BANK', 'open  bank', 'Опен Банк', 'Опенбанк', ' Open–Bank ']) expect(entityKey(v)).toBe(k)
  })
  it('o‘ / o\' / oʻ / o’ va g‘ variantlari bir xil', () => {
    const k = entityKey('O‘zbekiston')
    for (const v of ["O'zbekiston", 'Oʻzbekiston', 'O’zbekiston', 'Ozbekiston', 'Ўзбекистон']) expect(entityKey(v)).toBe(k)
    expect(entityKey('Bog‘lash')).toBe(entityKey("Bog'lash"))
  })
  it('x/h/kh va q/k transliteratsiya farqlarini yig‘adi', () => {
    expect(entityKey('Xalq banki')).toBe(entityKey('Халқ банки'))
    expect(entityKey('Халк банки')).toBe(entityKey('Khalk banki'))
    expect(entityKey('Hamkorbank')).toBe(entityKey('Хамкорбанк'))
    expect(entityKey('Octobank')).toBe(entityKey('Октобанк'))
    expect(entityKey('UZCARD')).toBe(entityKey('Узкард'))
  })
  it('bo‘sh qiymat — bo‘sh kalit', () => {
    expect(entityKey('')).toBe('')
    expect(entityKey(null)).toBe('')
    expect(entityKey(' - ')).toBe('')
  })
})

describe('entityNames / entityKeys', () => {
  it('barcha tillardagi nom, yuridik nom, brend, slug va aliaslarni oladi', () => {
    expect(entityNames(xalq)).toEqual(['Xalq banki', 'Халк банк', '“Xalq banki” ATB', 'xalq'])
    expect(entityNames(kapital)).toContain('Kapital')
    expect(entityKeys(openbank)).toEqual(['openbank'])
  })
})

describe('resolveEntity', () => {
  it('Open Bank = Openbank = Опен Банк — bitta entity', () => {
    for (const q of ['Open Bank', 'Openbank', 'Опен Банк', 'openbank', 'OPEN-BANK']) expect(resolveEntity(q, all).map((e) => e.id)).toEqual([1])
  })
  it('lokalizatsiya qilingan nom, yuridik nom va slug bo‘yicha', () => {
    expect(resolveEntity('Центральный банк', all).map((e) => e.id)).toEqual([3])
    expect(resolveEntity('"Xalq banki" ATB', all).map((e) => e.id)).toEqual([2])
    expect(resolveEntity('Халқ банки', all).map((e) => e.id)).toEqual([2])
    expect(resolveEntity('kapitalbank', all).map((e) => e.id)).toEqual([4])
    expect(resolveEntity('Kapital', all).map((e) => e.id)).toEqual([4])
  })
  it('noma’lum yoki bo‘sh so‘rov — hech narsa', () => {
    expect(resolveEntity('Agrobank', all)).toEqual([])
    expect(resolveEntity('  ', all)).toEqual([])
  })
})

describe('findEntityMentions', () => {
  const ids = (text: string) => findEntityMentions(text, all).map((m) => m.entity.id)
  it('ko‘p so‘zli va bo‘shliqsiz yozuvlarni matnda topadi', () => {
    expect(ids('Open Bank yangi karta chiqardi.')).toEqual([1])
    expect(ids('Опен Банк объявил о запуске.')).toEqual([1])
    expect(ids('Халк банк и Центральный банк')).toEqual([2, 3])
  })
  it('o‘zbek va rus kelishik qo‘shimchalari bilan', () => {
    expect(ids('Kapitalbankning yangi ilovasi')).toEqual([4])
    expect(ids('клиенты Капиталбанка')).toEqual([4])
    expect(ids('Markaziy bankning qarori')).toEqual([3])
  })
  it('so‘z ichida yoki qisqa aliaslarda yolg‘on moslik bermaydi', () => {
    expect(ids('MB qarori e’lon qilindi')).toEqual([]) // “MB” — 4 belgidan qisqa
    expect(ids('Kapitalbankomat atamasi')).toEqual([])
    expect(ids('opening banking hours')).toEqual([])
  })
  it('topilgan matn bo‘lagini qaytaradi', () => {
    expect(findEntityMentions('Bugun Open Bank e’lon qildi', all)[0].matched).toBe('open bank')
  })
})
