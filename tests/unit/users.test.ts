import { describe, expect, it } from 'vitest'

import { firstUserIsAdmin } from '../../src/collections/Users'

const run = (operation: 'create' | 'update', existing: number, data: Record<string, unknown>) =>
  firstUserIsAdmin({
    data,
    operation,
    req: { payload: { count: async () => ({ totalDocs: existing }) } },
  } as never)

describe('firstUserIsAdmin', () => {
  it('birinchi foydalanuvchini admin qiladi', async () => {
    expect(await run('create', 0, { email: 'a@b.c', role: 'author' })).toMatchObject({ role: 'admin' })
  })
  it('keyingi foydalanuvchilar rolini o‘zgartirmaydi', async () => {
    expect(await run('create', 1, { email: 'x@b.c', role: 'author' })).toMatchObject({ role: 'author' })
  })
  it('tahrirlashda ishlamaydi', async () => {
    expect(await run('update', 0, { role: 'author' })).toMatchObject({ role: 'author' })
  })
})
