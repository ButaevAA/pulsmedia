import { getPayload } from 'payload'
import config from './src/payload.config'
const payload = await getPayload({ config })
const mode = process.argv[2]
const emails = ['qa-admin@test.local', 'qa-author@test.local', 'qa-editor@test.local']
if (mode === 'create') {
  for (const [email, role] of [[emails[0], 'admin'], [emails[1], 'author'], [emails[2], 'editor']] as const) {
    await payload.delete({ collection: 'users', where: { email: { equals: email } }, overrideAccess: true })
    await payload.create({ collection: 'users', data: { email, password: 'qa-test-pass-123', role } as never, overrideAccess: true })
  }
} else {
  const r = await payload.delete({ collection: 'users', where: { email: { in: emails } }, overrideAccess: true })
  console.log('deleted', r.docs.length)
}
const left = await payload.count({ collection: 'users', where: { email: { in: emails } } })
console.log('remaining test users', left.totalDocs)
process.exit(0)
