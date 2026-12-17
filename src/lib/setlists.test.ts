import { describe, expect, it } from 'vitest'
import { nextFromSetlist } from './setlists'

const L = ['a', 'b', 'c', 'd']
describe('nextFromSetlist', () => {
  it('ide redom', () => {
    expect(nextFromSetlist(L, [], 'a')).toBe('b')
    expect(nextFromSetlist(L, ['a'], 'b')).toBe('c')
  })
  it('poslije pjesme van liste nastavlja gdje je stala', () => {
    expect(nextFromSetlist(L, ['a', 'b'], 'x')).toBe('c')
  })
  it('preskoči odsvirane', () => {
    expect(nextFromSetlist(L, ['a', 'c'], 'b')).toBe('d')
  })
  it('kraj liste', () => {
    expect(nextFromSetlist(L, ['a', 'b', 'c'], 'd')).toBeNull()
  })
  it('vođa skoči unaprijed', () => {
    expect(nextFromSetlist(L, ['a'], 'c')).toBe('d')
  })
})
