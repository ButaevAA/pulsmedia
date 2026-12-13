/**
 * Xavfsizlik tekshiruvi (PLAN.md 12.3 PR 14, AC-12): ishlab turgan production serverga va `.next/static` build’iga qarshi.
 * Ishga tushirish: `pnpm build && pnpm start`, keyin `CHECK_BASE_URL=http://localhost:3000 pnpm check:security`.
 * Natija — Markdown hisobot (stdout); biror tekshiruv o‘tmasa, chiqish kodi 1.
 *
 * Tekshiriladi: client bundle’da sirlar; ommaviy javoblarda foydalanuvchi emaillari; xavfsizlik sarlavhalari;
 * noto‘g‘ri/katta kiritmalar (4xx, hech qachon 5xx); kvotalar (429); `pnpm audit --prod` (high/critical).
 * Migratsiya rollback bu skriptda YO‘Q (faqat test bazasida qo‘lda: hisobotga qarang).
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import path from 'node:path'

const ROOT = process.cwd()
const BASE = (process.env.CHECK_BASE_URL || process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000').replace(/\/$/, '')
const ARTICLE = process.env.CHECK_ARTICLE_PATH || '/uz/banklar/banklar-kiberxavfsizligi-talablari-loyihasi/'

type Row = { area: string; check: string; ok: boolean; detail: string }
const rows: Row[] = []
const add = (area: string, check: string, ok: boolean, detail = '') => rows.push({ area, check, ok, detail: detail.replace(/\|/g, '\\|').replace(/\n/g, ' ') })
const md = (s: string) => s.replace(/\|/g, '\\|')

// ── 1. Client bundle’da sirlar ──
function readEnv(): Record<string, string> {
  const out: Record<string, string> = {}
  for (const f of ['.env', '.env.local', '.env.production']) {
    const p = path.join(ROOT, f)
    if (!fs.existsSync(p)) continue
    for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m) out[m[1]!] = m[2]!.replace(/^['"]|['"]$/g, '')
    }
  }
  for (const [k, v] of Object.entries(process.env)) if (/SECRET|KEY|TOKEN|PASSWORD|DATABASE_URL|^S3_|^R2_/.test(k) && v) out[k] = v
  return out
}
function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]))
}
{
  const files = walk(path.join(ROOT, '.next/static')).filter((f) => /\.(js|css|json|txt|html|map)$/.test(f))
  add('Bundle', '.next/static mavjud', files.length > 0, `${files.length} fayl`)
  const env = readEnv()
  // Ochiq bo‘lishi mo‘ljallangan qiymatlar (NEXT_PUBLIC_*) va oddiy so‘zlar sir hisoblanmaydi.
  const secrets = Object.entries(env).filter(([k, v]) => !k.startsWith('NEXT_PUBLIC_') && v.length > 12)
  const literals = ['DATABASE_URL', 'PAYLOAD_SECRET', 'postgres://', 'postgresql://', 'INDEXNOW_KEY', 'S3_SECRET', 'R2_SECRET', 'AWS_SECRET_ACCESS_KEY']
  const hits: string[] = []
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8')
    for (const l of literals) if (text.includes(l)) hits.push(`${path.relative(ROOT, f)}: "${l}"`)
    for (const [k, v] of secrets) if (text.includes(v)) hits.push(`${path.relative(ROOT, f)}: ${k} qiymati`)
  }
  add('Bundle', `sir qiymatlari yo‘q (${literals.length} kalit so‘z, .env dagi ${secrets.length} ta >12 belgili qiymat)`, hits.length === 0, hits.slice(0, 10).join('; ') || 'topilmadi')
}

// ── HTTP yordamchilari ──
type Init = { method?: string; headers?: Record<string, string>; body?: string }
/** node:http (fetch `Host` sarlavhasini almashtirishga yo‘l qo‘ymaydi — hub hosti uchun kerak). Redirectga ergashmaydi. */
function get(p: string, init: Init = {}): Promise<{ status: number; headers: Headers; text: string }> {
  const url = new URL(p.startsWith('http') ? p : BASE + p)
  const lib = url.protocol === 'https:' ? https : http
  return new Promise((resolve, reject) => {
    const req = lib.request(url, { method: init.method ?? 'GET', headers: { ...(init.body ? { 'Content-Length': String(Buffer.byteLength(init.body)) } : {}), ...init.headers } }, (res) => {
      const chunks: Buffer[] = []
      res.on('data', (c: Buffer) => chunks.push(c))
      res.on('end', () => {
        const headers = new Headers()
        for (const [k, v] of Object.entries(res.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v)
        resolve({ status: res.statusCode ?? 0, headers, text: Buffer.concat(chunks).toString('utf8') })
      })
    })
    req.on('error', (e) => (init.body ? resolve({ status: 0, headers: new Headers(), text: String(e) }) : reject(e)))
    if (init.body) req.write(init.body)
    req.end()
  })
}
const xff = (n: number) => ({ 'X-Forwarded-For': `10.12.${n}.${Date.now() % 250}` })

// ── 2. Ommaviy javoblarda emaillar ──
{
  const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g
  const contact = await get('/uz/aloqa/')
  // Ruxsat: aloqa sahifasidagi ochiq manzillar va forma namunasi (placeholder) email@example.com.
  const allowed = new Set([...(contact.text.match(EMAIL) ?? []).map((e) => e.toLowerCase()), 'email@example.com'])
  const targets = [
    '/api/v1/', '/api/v1/articles/?limit=100', '/api/v1/articles/?lang=ru&limit=100', '/api/v1/entities/?limit=100', '/api/v1/datasets/', '/api/v1/regulations/',
    '/api/v1/search/?q=bank', '/api/v1/openapi.json', '/api/articles/?limit=100&depth=2', '/api/authors/?limit=100&depth=2', '/api/organizations/?limit=100&depth=1',
  ]
  const hubHeaders = { Host: `agents.${new URL(BASE).host}` }
  const found: string[] = []
  for (const t of targets) {
    const r = await get(t, { headers: xff(1) })
    for (const e of r.text.match(EMAIL) ?? []) if (!allowed.has(e.toLowerCase()) && !/\.(png|jpe?g|webp|svg|avif)$/i.test(e)) found.push(`${t}: ${e}`)
  }
  for (const t of ['/uz/', '/uz/banks/', '/uz/datasets/', '/uz/search/?q=bank', '/uz/about/']) {
    const r = await get(t, { headers: hubHeaders })
    for (const e of r.text.match(EMAIL) ?? []) if (!allowed.has(e.toLowerCase())) found.push(`hub ${t}: ${e}`)
  }
  const mdRes = await get(ARTICLE, { headers: { Accept: 'text/markdown' } })
  for (const e of mdRes.text.match(EMAIL) ?? []) if (!allowed.has(e.toLowerCase())) found.push(`markdown: ${e}`)
  const collect = await get('/api/collect/', { method: 'POST', headers: { Origin: BASE, 'Content-Type': 'text/plain', ...xff(2) }, body: JSON.stringify({ e: 'pageview', p: '/uz/' }) })
  for (const e of collect.text.match(EMAIL) ?? []) found.push(`/api/collect/: ${e}`)
  add('Ma’lumot', `API, hub, Markdown, /api/collect/ javoblarida emaillar yo‘q (ruxsat: ${[...allowed].join(', ')})`, found.length === 0, [...new Set(found)].slice(0, 10).join('; ') || `${targets.length + 7} javob tekshirildi`)
}

// ── 3. Xavfsizlik sarlavhalari ──
{
  const REQUIRED = ['x-content-type-options', 'referrer-policy', 'x-frame-options', 'permissions-policy']
  for (const p of ['/uz/', ARTICLE, '/api/v1/', '/admin/', '/admin/login/']) {
    const r = await get(p)
    const missing = REQUIRED.filter((h) => !r.headers.get(h))
    const powered = r.headers.get('x-powered-by')
    add('Sarlavhalar', `${p} (${r.status})`, missing.length === 0 && !powered, [missing.length ? `yo‘q: ${missing.join(', ')}` : 'hammasi bor', powered ? `X-Powered-By: ${powered}` : 'X-Powered-By yo‘q'].join('; '))
  }
  const rw = await get(ARTICLE, { headers: { Accept: 'text/markdown' } })
  add('Sarlavhalar', 'ichki rewrite yo‘li sarlavhada (x-middleware-rewrite) — ma’lumot uchun', true, rw.headers.get('x-middleware-rewrite') ? `bor: ${rw.headers.get('x-middleware-rewrite')} (faqat ichki marshrut nomi; maxfiy emas)` : 'yo‘q')
}

// ── 4. Noto‘g‘ri va katta kiritmalar: 4xx, hech qachon 5xx ──
{
  const long = 'a'.repeat(2100)
  const cases: Array<{ name: string; path: string; init?: Init; want4xx: boolean }> = [
    { name: 'API qidiruv: so‘rov > 2000 belgi', path: `/api/v1/search/?q=${long}`, want4xx: true },
    { name: 'API ro‘yxat: so‘rov > 2000 belgi', path: `/api/v1/articles/?section=${long}`, want4xx: true },
    { name: 'Sayt qidiruvi: q > 2000 belgi', path: `/uz/qidiruv/?q=${long}`, want4xx: false },
    { name: 'Hub qidiruvi: q > 2000 belgi', path: `/uz/search/?q=${long}`, init: { headers: { Host: `agents.${new URL(BASE).host}` } }, want4xx: false },
    { name: 'Noto‘g‘ri UTF-8 (maqola slug)', path: '/uz/banklar/%E0%A4%A/', want4xx: true },
    { name: 'Noto‘g‘ri UTF-8 (bo‘lim)', path: '/uz/%C3%28/', want4xx: true },
    { name: 'Noto‘g‘ri UTF-8 (API id)', path: '/api/v1/articles/%FF/', want4xx: true },
    { name: 'Noto‘g‘ri UTF-8 (tashkilot slug)', path: '/uz/tashkilot/%FF%FE/', want4xx: true },
    { name: 'Noto‘g‘ri UTF-8 (so‘rov; U+FFFD ga almashadi)', path: '/api/v1/search/?q=%FF%FE', want4xx: false },
    { name: '../ maqola slug', path: '/uz/banklar/..%2F..%2F..%2Fetc%2Fpasswd/', want4xx: true },
    { name: '../ mavzu slug', path: '/uz/mavzu/..%2f..%2fadmin/', want4xx: true },
    { name: '../ API entity', path: '/api/v1/entities/..%2F..%2Fusers/', want4xx: true },
    { name: '../ dataset fayli', path: '/uz/data/..%2F..%2F.env/data.csv', want4xx: true },
    { name: 'API id juda katta son', path: '/api/v1/articles/99999999999999999999999/', want4xx: true },
  ]
  for (const c of cases) {
    const r = await get(c.path, { ...c.init, headers: { ...(c.init?.headers ?? {}), ...xff(3) } })
    const ok = r.status < 500 && (!c.want4xx || (r.status >= 400 && r.status < 500))
    add('Kiritma', c.name, ok, `${r.status}${c.want4xx ? ' (4xx kutiladi)' : ' (5xx bo‘lmasin)'}`)
  }
  const big = 'x'.repeat(3 * 1024 * 1024)
  const post = await get('/api/collect/', { method: 'POST', headers: { Origin: BASE, 'Content-Type': 'text/plain', ...xff(4) }, body: big })
  add('Kiritma', '3 MB POST /api/collect/', post.status >= 400 && post.status < 500, `${post.status}`)
  const garbage = await get('/api/collect/', { method: 'POST', headers: { Origin: BASE, 'Content-Type': 'application/json', ...xff(5) }, body: '{"e":' })
  add('Kiritma', 'buzilgan JSON POST /api/collect/', garbage.status >= 400 && garbage.status < 500, `${garbage.status}`)
  const foreign = await get('/api/collect/', { method: 'POST', headers: { Origin: 'https://evil.example', 'Content-Type': 'text/plain', ...xff(6) }, body: '{}' })
  add('Kiritma', 'begona Origin POST /api/collect/', foreign.status === 403, `${foreign.status}`)
}

// ── 5. Kvotalar ──
{
  const index = JSON.parse((await get('/api/v1/', { headers: xff(7) })).text)
  const limit = Number(index?.data?.rate_limit?.requests ?? 120)
  const h = xff(8)
  let status = 0
  let n = 0
  for (; n <= limit + 1 && status !== 429; n++) status = (await get('/api/v1/', { headers: h })).status
  add('Kvota', `/api/v1/ — ${limit} so‘rov/daq dan keyin 429`, status === 429, `${n}-so‘rovda ${status}`)
  const hc = { Origin: BASE, 'Content-Type': 'text/plain', ...xff(9) }
  status = 0
  n = 0
  for (; n <= 70 && status !== 429; n++) status = (await get('/api/collect/', { method: 'POST', headers: hc, body: JSON.stringify({ e: 'pageview', p: '/uz/' }) })).status
  add('Kvota', '/api/collect/ — 60 so‘rov/daq dan keyin 429', status === 429, `${n}-so‘rovda ${status}`)
}

// ── 6. pnpm audit --prod ──
let auditSummary = ''
{
  let raw = ''
  try {
    raw = execFileSync('pnpm', ['audit', '--prod', '--json'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
  } catch (e) {
    raw = (e as { stdout?: string }).stdout ?? ''
  }
  try {
    const j = JSON.parse(raw)
    const meta = j.metadata?.vulnerabilities ?? {}
    const advisories = Object.values(j.advisories ?? {}) as Array<{ module_name: string; severity: string; title: string; vulnerable_versions: string; patched_versions: string; url: string; findings?: Array<{ version: string; paths: string[] }> }>
    const hi = advisories.filter((a) => a.severity === 'high' || a.severity === 'critical')
    add('Bog‘liqliklar', 'pnpm audit --prod: high/critical yo‘q', hi.length === 0, `critical ${meta.critical ?? 0}, high ${meta.high ?? 0}, moderate ${meta.moderate ?? 0}, low ${meta.low ?? 0}`)
    auditSummary = hi.length
      ? ['| Paket | Daraja | Muammo | Zaif | Tuzatilgan | Versiya / yo‘l |', '|---|---|---|---|---|---|', ...hi.map((a) => `| ${a.module_name} | ${a.severity} | ${md(a.title)} | ${md(a.vulnerable_versions)} | ${md(a.patched_versions)} | ${md((a.findings ?? []).map((f) => `${f.version}: ${f.paths[0] ?? ''}`).join('; ').slice(0, 160))} |`)].join('\n')
      : '_high/critical yo‘q._'
  } catch {
    add('Bog‘liqliklar', 'pnpm audit --prod', false, `JSON o‘qilmadi: ${raw.slice(0, 200)}`)
  }
}

const failed = rows.filter((r) => !r.ok)
console.log(`# Xavfsizlik tekshiruvi (AC-12)\n\nServer: ${BASE} · ${new Date().toISOString()}\n`)
console.log(`**${rows.length - failed.length}/${rows.length} o‘tdi**${failed.length ? `, ${failed.length} ta muammo` : ''}.\n`)
console.log('| Soha | Tekshiruv | Natija | Tafsilot |\n|---|---|---|---|')
for (const r of rows) console.log(`| ${r.area} | ${md(r.check)} | ${r.ok ? 'OK' : '**XATO**'} | ${r.detail} |`)
console.log(`\n## pnpm audit --prod (high/critical)\n\n${auditSummary}`)
process.exit(failed.length ? 1 : 0)
