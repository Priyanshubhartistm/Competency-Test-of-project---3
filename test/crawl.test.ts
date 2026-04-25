import { extractFollows, pickLatest } from '../src/crawl'
import { NostrEvent } from '../src/relay'

function makeEvent(pubkey: string, tags: string[][], created_at = 1000): NostrEvent {
  return { id: 'a'.repeat(64), pubkey, created_at, kind: 3, tags, content: '', sig: 'b'.repeat(128) }
}

describe('extractFollows', () => {
  test('pulls pubkeys from p tags', () => {
    const pk1 = 'aa'.repeat(32)
    const pk2 = 'bb'.repeat(32)
    const event = makeEvent('cc'.repeat(32), [
      ['p', pk1, 'wss://relay.example.com'],
      ['p', pk2],
    ])
    expect(extractFollows(event)).toEqual([pk1, pk2])
  })

  test('skips non-p tags', () => {
    const event = makeEvent('cc'.repeat(32), [
      ['e', 'aa'.repeat(32)],
      ['t', 'nostr'],
    ])
    expect(extractFollows(event)).toEqual([])
  })

  test('skips p tags with bad hex', () => {
    const event = makeEvent('cc'.repeat(32), [
      ['p', 'not-a-hex-pubkey'],
      ['p', 'aa'.repeat(31)],  // 62 chars, too short
      ['p', 'aa'.repeat(33)],  // 66 chars, too long
    ])
    expect(extractFollows(event)).toEqual([])
  })

  test('skips p tags with non-string values', () => {
    const event = makeEvent('cc'.repeat(32), [
      ['p', 123 as any],
      ['p', null as any],
    ])
    expect(extractFollows(event)).toEqual([])
  })

  test('empty tags', () => {
    const event = makeEvent('cc'.repeat(32), [])
    expect(extractFollows(event)).toEqual([])
  })

  test('keeps duplicates (BFS set handles dedup)', () => {
    const pk = 'aa'.repeat(32)
    const event = makeEvent('cc'.repeat(32), [
      ['p', pk],
      ['p', pk],
    ])
    expect(extractFollows(event)).toEqual([pk, pk])
  })

  test('lowercases uppercase hex', () => {
    const upper = 'AA'.repeat(32)
    const event = makeEvent('cc'.repeat(32), [['p', upper]])
    expect(extractFollows(event)).toEqual(['aa'.repeat(32)])
  })
})

describe('pickLatest', () => {
  test('keeps newest event per pubkey', () => {
    const pk = 'aa'.repeat(32)
    const old = makeEvent(pk, [['p', 'bb'.repeat(32)]], 1000)
    const newer = makeEvent(pk, [['p', 'cc'.repeat(32)]], 2000)
    const result = pickLatest([old, newer])
    expect(result.get(pk)).toBe(newer)
  })

  test('different pubkeys stay separate', () => {
    const pk1 = 'aa'.repeat(32)
    const pk2 = 'bb'.repeat(32)
    const e1 = makeEvent(pk1, [], 1000)
    const e2 = makeEvent(pk2, [], 2000)
    const result = pickLatest([e1, e2])
    expect(result.size).toBe(2)
    expect(result.get(pk1)).toBe(e1)
    expect(result.get(pk2)).toBe(e2)
  })

  test('empty input', () => {
    expect(pickLatest([]).size).toBe(0)
  })

  test('same timestamp keeps the first one', () => {
    const pk = 'aa'.repeat(32)
    const e1 = makeEvent(pk, [['p', 'bb'.repeat(32)]], 1000)
    const e2 = makeEvent(pk, [['p', 'cc'.repeat(32)]], 1000)
    const result = pickLatest([e1, e2])
    expect(result.get(pk)).toBe(e1)
  })
})
