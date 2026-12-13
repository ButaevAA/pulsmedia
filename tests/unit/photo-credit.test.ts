import { describe, expect, it } from 'vitest'

import { captionParts, parseCredit } from '@/lib/photo-credit'

const CREDIT =
  'Ajay Suresh / Wikimedia Commons · CC BY 2.0 (https://creativecommons.org/licenses/by/2.0/) · https://commons.wikimedia.org/wiki/File:FDIC.jpg'

describe('photo credit links', () => {
  it('parses site, licence and source', () => {
    expect(parseCredit(CREDIT)).toEqual({
      site: 'Wikimedia Commons',
      licenseLabel: 'CC BY 2.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:FDIC.jpg',
    })
  })

  it('links the site and licence inside the caption without changing its text', () => {
    const caption = 'Arxiv surati: FDIC bosh qarorgohi. Foto: Ajay Suresh / Wikimedia Commons, CC BY 2.0.'
    const parts = captionParts(caption, CREDIT)
    expect(parts.map((p) => p.text).join('')).toBe(caption)
    expect(parts.filter((p) => p.href)).toEqual([
      { text: 'Wikimedia Commons', href: 'https://commons.wikimedia.org/wiki/File:FDIC.jpg' },
      { text: 'CC BY 2.0', href: 'https://creativecommons.org/licenses/by/2.0/' },
    ])
  })

  it('keeps a translated licence name as plain text but still links the source', () => {
    const credit = 'Britt Leckman / Federal Reserve / Wikimedia Commons · US public domain · https://commons.wikimedia.org/wiki/File:Ec.jpg'
    const caption = 'Arxiv surati. Foto: Britt Leckman / Federal Reserve / Wikimedia Commons, AQSh jamoat mulki.'
    const parts = captionParts(caption, credit)
    expect(parts.map((p) => p.text).join('')).toBe(caption)
    expect(parts.filter((p) => p.href).map((p) => p.text)).toEqual(['Wikimedia Commons'])
  })

  it('returns the caption as-is for own images', () => {
    expect(captionParts('Sun’iy intellekt yordamida yaratilgan illyustratsiya', 'puls.')).toEqual([
      { text: 'Sun’iy intellekt yordamida yaratilgan illyustratsiya' },
    ])
  })
})
