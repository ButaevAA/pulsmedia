import { describe, expect, it } from 'vitest'

import { homeOrder } from '@/lib/home-order'

describe('homeOrder', () => {
  it('puts Uzbekistan items first and keeps date order inside each group', () => {
    const pool = [
      { id: 1, geoCoverage: 'global' },
      { id: 2, geoCoverage: 'uzbekistan' },
      { id: 3, geoCoverage: null },
      { id: 4, geoCoverage: 'uzbekistan' },
      { id: 5, geoCoverage: 'central-asia' },
    ]
    expect(homeOrder(pool).map((a) => a.id)).toEqual([2, 4, 1, 3, 5])
  })

  it('returns the pool unchanged when nothing is local', () => {
    const pool = [{ id: 1, geoCoverage: 'cis' }, { id: 2 }]
    expect(homeOrder(pool).map((a) => a.id)).toEqual([1, 2])
  })
})
