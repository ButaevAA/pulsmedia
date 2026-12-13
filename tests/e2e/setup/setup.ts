/**
 * E2E tayyorlash (Payload Local API): muharrir va muallif foydalanuvchilari, vaqtinchalik mavzu va tashkilot.
 * Parol — ish vaqtida tasodifiy, faqat tests/e2e/.state/e2e.json da (gitignore). Ishga tushirish: pnpm test:e2e:setup.
 * Avvalgi holat qolgan bo‘lsa, avval o‘sha yozuvlar tozalanadi (teardown bilan bir xil).
 */
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'

import { getPayload } from 'payload'
import config from '@payload-config'

import { cleanup } from './cleanup'
import { STATE_FILE, writeState } from './state'

const payload = await getPayload({ config })
if (fs.existsSync(STATE_FILE)) {
  const old = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'))
  if (old?.marker) await cleanup(payload, old.marker)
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

writeState({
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
