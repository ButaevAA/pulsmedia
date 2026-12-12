import { describe, expect, it } from 'vitest'
import type { Payload } from 'payload'

import { linkArticleSources } from '../../src/lib/source-refs'

/** Local API’ning kichik soxta nusxasi: sources (URL yagona) va organizations. */
function fakePayload(orgs: Array<{ id: number; website: string }> = []) {
  const sources: Array<{ id: number; url: string; name: string; kind: string; sourceType: string; organization?: number }> = []
  const payload = {
    async find({ collection, where }: { collection: string; where: Record<string, Record<string, string>> }) {
      if (collection === 'sources') return { docs: sources.filter((s) => s.url === where.url.equals) }
      return { docs: orgs.filter((o) => o.website.includes(where.website.like)) }
    },
    async create({ data }: { data: (typeof sources)[number] }) {
      if (sources.some((s) => s.url === data.url)) throw new Error('unique url')
      const doc = { ...data, id: sources.length + 1 }
      sources.push(doc)
      return doc
    },
  }
  return { payload: payload as unknown as Payload, sources }
}

describe('linkArticleSources', () => {
  it('finds or creates a source per normalized URL and fills empty refs only', async () => {
    const { payload, sources } = fakePayload([{ id: 7, website: 'https://xb.uz' }])
    const data = {
      sources: [
        { name: 'Markaziy bank', url: 'https://cbu.uz/uz/press/1/' },
        { name: 'CBU', url: ' https://CBU.uz/uz/press/1' },
        { name: 'Finextra', url: 'https://www.finextra.com/a', kind: 'primary' as const },
        { name: 'Manual', url: 'https://example.com/x', ref: 99 },
        { name: 'Xalq banki', url: 'https://www.xb.uz/news/2/' },
      ],
      facts: [
        { claim: 'a', sourceUrl: 'https://cbu.uz/uz/press/1' },
        { claim: 'b', sourceUrl: 'https://stat.uz/x', sourceRef: { id: 42 } },
        { claim: 'c' },
      ],
    }
    await linkArticleSources(payload, data)

    expect(sources.map((s) => [s.url, s.name, s.kind, s.sourceType, s.organization])).toEqual([
      ['https://cbu.uz/uz/press/1', 'Markaziy bank', 'primary', 'regulator', undefined],
      ['https://www.finextra.com/a', 'Finextra', 'secondary', 'other', undefined],
      ['https://www.xb.uz/news/2', 'Xalq banki', 'primary', 'company', 7],
    ])
    // Rows are kept, URLs untouched; explicit kind / ref are not overwritten.
    expect(data.sources).toHaveLength(5)
    expect(data.sources[1]).toMatchObject({ url: ' https://CBU.uz/uz/press/1', ref: 1, kind: 'primary' })
    expect(data.sources[2]).toMatchObject({ ref: 2, kind: 'primary' })
    expect(data.sources[3]).toMatchObject({ ref: 99 })
    expect(data.sources[3]).not.toHaveProperty('kind')
    expect(data.facts.map((f) => (f as { sourceRef?: unknown }).sourceRef)).toEqual([1, { id: 42 }, undefined])
  })

  it('is idempotent: a second pass creates nothing new', async () => {
    const { payload, sources } = fakePayload()
    const row = { name: 'A', url: 'https://lex.uz/docs/1' }
    await linkArticleSources(payload, { sources: [row] })
    await linkArticleSources(payload, { sources: [{ name: 'A', url: 'https://lex.uz/docs/1/' }] })
    expect(sources).toHaveLength(1)
  })
})
