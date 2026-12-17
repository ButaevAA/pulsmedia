/**
 * E2E tayyorlash (Payload Local API): muharrir va muallif foydalanuvchilari, vaqtinchalik mavzu va tashkilot.
 * Parol — ish vaqtida tasodifiy, faqat tests/e2e/.state/e2e.json da (gitignore). Ishga tushirish: pnpm test:e2e:setup.
 * Avvalgi holat qolgan bo‘lsa, avval o‘sha yozuvlar tozalanadi (teardown bilan bir xil).
 */
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'

import { getPayload } from 'payload'
import config from '@payload-config'

import { generateKey, type KeyEnv } from '../../../src/lib/editorial-api/keys'
import { cleanup, stateKeyIds } from './cleanup'
import { STATE_FILE, writeState } from './state'

const payload = await getPayload({ config })
if (fs.existsSync(STATE_FILE)) {
  const old = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'))
  if (old?.marker) await cleanup(payload, old.marker, stateKeyIds(old))
}

const stamp = `${Date.now()}`
const marker = `e2e${stamp}`
const password = randomBytes(24).toString('base64url')

const section = (await payload.find({ collection: 'sections', where: { key: { equals: 'banks' } }, limit: 1 })).docs[0]
const author = (await payload.find({ collection: 'authors', limit: 1 })).docs[0]
if (!section || !author) throw new Error('Seed kerak: `pnpm seed` (bo‘lim va muallif topilmadi).')

const mkUser = (role: 'editor' | 'author') =>
  payload.create({ collection: 'users', data: { email: `${role}-${marker}@example.test`, password, role } as never })
const editor = await mkUser('editor')
const writer = await mkUser('author')
const topic = await payload.create({ collection: 'topics', locale: 'uz', data: { name: `E2E mavzu ${marker}`, slug: `mavzu-${marker}` } as never })
const org = await payload.create({ collection: 'organizations', locale: 'uz', data: { name: `E2E bank ${marker}`, slug: `bank-${marker}`, type: 'bank' } as never })

// Nashr API’si: servis hisobi (CMS’ga kira olmaydi) va kalitlar. Server muhiti: EDITORIAL_API_ENV (CI’da test).
const apiEnv: KeyEnv = process.env.EDITORIAL_API_ENV === 'live' ? 'live' : 'test'
const svc = await payload.create({ collection: 'users', data: { email: `api-${marker}@example.test`, password, role: 'author', serviceAccount: true, name: 'Hamdam (e2e)' } as never })
const mkKey = async (name: string, scopes: string[], opts: { env?: KeyEnv; expiresAt?: string; revoked?: boolean } = {}) => {
  const k = generateKey(opts.env ?? apiEnv)
  await payload.create({
    collection: 'editorial-api-keys',
    data: { name: `${name}-${marker}`, keyId: k.keyId, secretHash: k.secretHash, environment: opts.env ?? apiEnv, scopes, serviceUser: svc.id, expiresAt: opts.expiresAt ?? new Date(Date.now() + 86400e3).toISOString(), revoked: !!opts.revoked } as never,
  })
  return k.key
}
const authorSlug = (author as { slug?: string }).slug ?? 'puls-tahririyati'
const api = {
  serviceUser: { id: svc.id as number, email: svc.email as string },
  authorSlug,
  topicSlug: `mavzu-${marker}`,
  orgSlug: `bank-${marker}`,
  keys: {
    draft: await mkKey('draft', ['media:write', 'articles:read', 'articles:draft:write']),
    publish: await mkKey('publish', ['articles:read', 'articles:publish']),
    revoked: await mkKey('revoked', ['articles:read'], { revoked: true }),
    expired: await mkKey('expired', ['articles:read'], { expiresAt: new Date(Date.now() - 60_000).toISOString() }),
    otherEnv: await mkKey('other-env', ['articles:read'], { env: apiEnv === 'test' ? 'live' : 'test' }),
  },
}

writeState({
  api,
  stamp,
  marker,
  password,
  editor: { id: editor.id as number, email: editor.email as string },
  author: { id: writer.id as number, email: writer.email as string },
  sectionId: section.id as number,
  authorId: author.id as number,
  topicId: topic.id as number,
  orgId: org.id as number,
})
console.log(`E2E tayyor: belgi ${marker}, holat ${STATE_FILE}`)
process.exit(0)
