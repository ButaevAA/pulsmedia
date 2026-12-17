/**
 * Nashr API’si kalitlari (SEC-01/02): servis hisobi, kalit yaratish, ro‘yxat, bekor qilish, almashtirish.
 * Kalit faqat bir marta, faylga (chmod 600) yoziladi: chatga, logga yoki repo’ga chiqmaydi. Bazada faqat SHA-256 xeshi.
 *
 * Lokal:       pnpm -s api-keys <buyruq> [kalit=qiymat …]
 * Production:  docker compose … exec -T app node editorial-api-keys.mjs <buyruq> [kalit=qiymat …]
 *
 * Buyruqlar:
 *   account  name=hamdam [email=hamdam@service.pulsnotes.uz]          — servis hisobi (CMS’ga kira olmaydi)
 *   create   account=hamdam name=hamdam-draft env=test scopes=media:write,articles:read,articles:draft:write [days=90] out=/path/key.txt
 *   list                                                               — kalitlar (ID, muhit, ruxsat, muddat, holat; maxfiy qism yo‘q)
 *   revoke   id=<kalitID>                                              — darhol bekor qilish
 *   rotate   id=<kalitID> out=/path/new.txt [grace_hours=24] [days=90] — yangi kalit (o‘sha ruxsatlar), eskisi grace’dan keyin tugaydi
 */
import { randomBytes } from 'node:crypto'
import { existsSync, writeFileSync } from 'node:fs'

import { getPayload } from 'payload'

import config from '../src/payload.config'
import { editorialConfig } from '../src/lib/editorial-api/config'
import { generateKey, KEY_ENVS, type KeyEnv } from '../src/lib/editorial-api/keys'
import { EDITORIAL_SCOPES, isScope } from '../src/lib/editorial-api/scopes'

const [cmd, ...rest] = process.argv.slice(2)
const args = new Map(rest.map((a) => a.replace(/^--/, '').split('=')).map(([k, ...v]) => [k!, v.join('=')]))
const arg = (k: string) => args.get(k)?.trim() || undefined
const fail = (msg: string): never => {
  console.error(`Xato: ${msg}`)
  process.exit(1)
}

const payload = await getPayload({ config })

async function serviceUser(name: string) {
  const email = `${name}@service.pulsnotes.uz`
  const r = await payload.find({ collection: 'users', where: { email: { equals: email } }, limit: 1, depth: 0, overrideAccess: true })
  return { email, doc: r.docs[0] as { id: number; serviceAccount?: boolean } | undefined }
}

function writeKey(out: string | undefined, key: string) {
  if (!out) fail('out=/fayl/yo‘li kerak: kalit faqat faylga yoziladi (ekranga chiqmaydi).')
  if (existsSync(out!)) fail(`${out} allaqachon bor: ustiga yozilmaydi.`)
  writeFileSync(out!, `${key}\n`, { mode: 0o600 })
}

async function createKey(o: { account: string; name: string; env: KeyEnv; scopes: string[]; days: number; out?: string }) {
  const { doc } = await serviceUser(o.account)
  if (!doc?.serviceAccount) fail(`servis hisobi topilmadi: ${o.account} (avval: account name=${o.account})`)
  const k = generateKey(o.env)
  writeKey(o.out, k.key)
  const expiresAt = new Date(Date.now() + o.days * 86400e3).toISOString()
  await payload.create({
    collection: 'editorial-api-keys',
    data: { name: o.name, keyId: k.keyId, secretHash: k.secretHash, environment: o.env, scopes: o.scopes, serviceUser: doc!.id, expiresAt } as never,
    overrideAccess: true,
  })
  console.log(`Kalit yaratildi: ID ${k.keyId}, muhit ${o.env}, ruxsatlar ${o.scopes.join(', ')}, muddati ${expiresAt}. Kalit: ${o.out} (chmod 600).`)
  return k.keyId
}

const parseScopes = (v: string | undefined) => {
  const list = (v ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  if (!list.length || !list.every(isScope)) fail(`scopes= quyidagilardan: ${EDITORIAL_SCOPES.join(', ')}`)
  return [...new Set(list)]
}

async function findKey(id: string | undefined) {
  if (!id) fail('id=<kalitID> kerak')
  const r = await payload.find({ collection: 'editorial-api-keys', where: { keyId: { equals: id } }, limit: 1, depth: 0, overrideAccess: true })
  const doc = r.docs[0] as unknown as { id: number; keyId: string; name: string; environment: KeyEnv; scopes: string[]; serviceUser: number; revoked?: boolean } | undefined
  if (!doc) fail(`kalit topilmadi: ${id}`)
  return doc!
}

switch (cmd) {
  case 'account': {
    const name = arg('name') ?? fail('name= kerak')
    if (!/^[a-z0-9-]{2,40}$/.test(name)) fail('name: kichik lotin harflari, raqam va chiziqcha')
    const { email, doc } = await serviceUser(name)
    if (doc) {
      if (!doc.serviceAccount) await payload.update({ collection: 'users', id: doc.id, data: { serviceAccount: true } as never, overrideAccess: true })
      console.log(`Servis hisobi bor: ${email} (id ${doc.id}).`)
      break
    }
    // Parol tasodifiy va hech qayerda saqlanmaydi; servis hisobi parol bilan kira olmaydi (beforeLogin).
    const u = await payload.create({
      collection: 'users',
      data: { email, password: randomBytes(32).toString('base64url'), name: arg('display') ?? name, role: 'author', serviceAccount: true } as never,
      overrideAccess: true,
    })
    console.log(`Servis hisobi yaratildi: ${email} (id ${u.id}), rol: author, CMS’ga kirish yopiq.`)
    break
  }
  case 'create': {
    const env = (arg('env') ?? editorialConfig().env) as KeyEnv
    if (!KEY_ENVS.includes(env)) fail('env=test yoki env=live')
    await createKey({ account: arg('account') ?? fail('account= kerak'), name: arg('name') ?? fail('name= kerak'), env, scopes: parseScopes(arg('scopes')), days: Number(arg('days') ?? 90), out: arg('out') })
    break
  }
  case 'list': {
    const r = await payload.find({ collection: 'editorial-api-keys', limit: 200, depth: 1, overrideAccess: true, sort: '-createdAt' })
    for (const d of r.docs as unknown as Array<Record<string, unknown>>) {
      const u = d.serviceUser as { email?: string } | null
      const state = d.revoked ? 'BEKOR' : d.expiresAt && new Date(d.expiresAt as string) < new Date() ? 'MUDDATI O‘TGAN' : 'faol'
      console.log(`${d.keyId}  ${d.environment}  ${state}  ${d.name}  ${u?.email ?? ''}  [${(d.scopes as string[]).join(', ')}]  muddat: ${d.expiresAt ?? '—'}  oxirgi: ${d.lastUsedAt ?? '—'}`)
    }
    if (!r.docs.length) console.log('Kalitlar yo‘q.')
    break
  }
  case 'revoke': {
    const k = await findKey(arg('id'))
    await payload.update({ collection: 'editorial-api-keys', id: k.id, data: { revoked: true } as never, overrideAccess: true })
    console.log(`Bekor qilindi: ${k.keyId}`)
    break
  }
  case 'rotate': {
    const k = await findKey(arg('id'))
    if (k.revoked) fail('kalit allaqachon bekor qilingan: yangisini create bilan yarating')
    const u = await payload.findByID({ collection: 'users', id: k.serviceUser, depth: 0, overrideAccess: true })
    const account = String((u as { email?: string }).email ?? '').split('@')[0]!
    const newId = await createKey({ account, name: k.name, env: k.environment, scopes: k.scopes, days: Number(arg('days') ?? 90), out: arg('out') })
    const grace = Number(arg('grace_hours') ?? 24)
    await payload.update({
      collection: 'editorial-api-keys',
      id: k.id,
      data: { expiresAt: new Date(Date.now() + grace * 3600e3).toISOString(), replacedBy: newId } as never,
      overrideAccess: true,
    })
    console.log(`Eski kalit ${k.keyId} ${grace} soatdan keyin tugaydi (darhol o‘chirish: revoke id=${k.keyId}).`)
    break
  }
  default:
    console.log('Buyruqlar: account | create | list | revoke | rotate (batafsil: scripts/editorial-api-keys.ts boshidagi izoh)')
}
process.exit(0)
