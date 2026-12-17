import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it } from 'vitest'

import { proxy } from '../../src/proxy'

const SITE = process.env.NEXT_PUBLIC_SITE_URL

function run(url: string, host?: string) {
  const req = new NextRequest(url, host ? { headers: { host } } : undefined)
  const res = proxy(req)
  return {
    status: res.status,
    location: res.headers.get('location'),
    rewrite: res.headers.get('x-middleware-rewrite'),
  }
}

describe('proxy', () => {
  afterEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = SITE
  })

  it('www → apex 301 faqat sayt domenining www varianti uchun', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://pulsnotes.uz'
    const r = run('https://www.pulsnotes.uz/uz/banklar/?page=2', 'www.pulsnotes.uz')
    expect(r.status).toBe(301)
    expect(r.location).toBe('https://pulsnotes.uz/uz/banklar/?page=2')
    expect(run('https://pulsnotes.uz/uz/', 'pulsnotes.uz').location).toBeNull()
    expect(run('https://www.example.com/uz/', 'www.example.com').status).not.toBe(301)
  })

  it('localhost’da hech qachon redirect yo‘q', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3000'
    expect(run('http://www.localhost:3000/uz/', 'www.localhost:3000').status).not.toBe(301)
    expect(run('http://localhost:3000/uz/', 'localhost:3000').location).toBeNull()
  })

  it('buzilgan percent-encoding: saytda 404 qobig‘i, /api/v1/ da JSON 400; to‘g‘ri API so‘rovi o‘tkaziladi', async () => {
    expect(run('http://localhost:3000/uz/banklar/%E0%A4%A/').rewrite).toContain('/uz/_/_/_/')
    expect(run('http://localhost:3000/uz/tashkilot/%FF%FE/').rewrite).toContain('/uz/_/_/_/')
    const api = proxy(new NextRequest('http://localhost:3000/api/v1/articles/%FF/'))
    expect(api.status).toBe(400)
    expect((await api.json()).error.code).toBe('bad_request')
    const ok = run('http://localhost:3000/api/v1/articles/12/')
    expect(ok.status).toBe(200)
    expect(ok.rewrite).toBeNull()
  })

  it('noma’lum til va bo‘lak → ISR 404 marshruti', () => {
    expect(run('http://localhost:3000/xx/').rewrite).toContain('/uz/_/_/_/')
    expect(run('http://localhost:3000/xx/yy/').rewrite).toContain('/uz/_/_/_/')
    expect(run('http://localhost:3000/ru/nichego/').rewrite).toContain('/ru/_/_/_/')
    expect(run('http://localhost:3000/uz/_/x/').rewrite).toContain('/uz/_/_/_/')
    expect(run('http://localhost:3000/uz/banklar/_p/2/').rewrite).toContain('/uz/_/_/_/')
  })

  it('fayllar, public/ va ildiz marshrutlariga tegmaydi', () => {
    for (const p of ['/assets/img/logo.svg', '/assets/x', '/favicon.ico', '/sitemap.xml', '/robots.txt', '/preview/', '/rss/', '/uz/', '/uz/mavzular/', '/uz/qidiruv/', '/uz/banklar/maqola/']) {
      expect(run(`http://localhost:3000${p}`).rewrite, p).toBeNull()
    }
  })

  it('?page=N (N ≥ 2) → ISR ro‘yxat sahifasi', () => {
    expect(run('http://localhost:3000/uz/banklar/?page=999').rewrite).toContain('/uz/banklar/_p/999/')
    expect(run('http://localhost:3000/uz/yangiliklar/?page=2').rewrite).toContain('/uz/yangiliklar/_p/2/')
    expect(run('http://localhost:3000/uz/banklar/?page=12345678').rewrite).toContain('/uz/_/_/_/')
  })

  it('ro‘yxatlarning 1-sahifasi ham ISR (/_p/1/), boshqa sahifalar o‘zgarmaydi', () => {
    for (const p of ['/uz/banklar/', '/uz/banklar/?page=1', '/uz/banklar/?page=abc', '/uz/banklar/?utm_source=telegram', '/ru/banki/', '/en/banks/', '/uz/si/', '/uz/yangiliklar/', '/uz/tahlil/', '/uz/amaliy-izoh/', '/uz/muharrir-tanlovi/']) {
      const seg = p.split('/')[2]
      expect(run(`http://localhost:3000${p}`).rewrite, p).toContain(`/${p.split('/')[1]}/${seg}/_p/1/`)
    }
    for (const p of ['/uz/mavzular/', '/uz/qidiruv/?q=bank', '/uz/data/', '/uz/premium/', '/uz/haqida/']) {
      expect(run(`http://localhost:3000${p}`).rewrite, p).toBeNull()
    }
  })
})
