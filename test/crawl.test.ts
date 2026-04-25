import { extractFollows, pickLatest } from '../src/crawl'
import { NostrEvent } from '../src/relay'

// helper to create a minimal kind 3 event
function makeEvent(pubkey: string, tags: string[][], created_at = 1000): NostrEvent {
  return { id: 'a'.repeat(64), pubkey, created_at, kind: 3, tags, content: '', sig: 'b'.repeat(128) }
}

describe('extractFollows', () => {
  test('extracts valid p tags', () => {
    const pk1 = 'aa'.repeat(32)
    const pk2 = 'bb'.repeat(32)
    const event = makeEvent('cc'.repeat(32), [
      ['p', pk1, 'wss://relay.example.com'],
      ['p', pk2],
    ])
    expect(extractFollows(event)).toEqual([pk1, pk2])
  })

  test('ignores non-p tags', () => {
    const event = makeEvent('cc'.repeat(32), [
      ['e', 'aa'.repeat(32)],
      ['t', 'nostr'],
    ])
    expect(extractFollows(event)).toEqual([])
  })

  test('ignores p tags with invalid hex', () => {
    const event = makeEvent('cc'.repeat(32), [
      ['p', 'not-a-hex-pubkey'],
      ['p', 'aa'.repeat(31)], // too short (62 chars)
      ['p', 'aa'.repeat(33)], // too long (66 chars)
    ])
    expect(extractFollows(event)).toEqual([])
  })

  test('ignores p tags where second element is not a string', () => {
    const event = makeEvent('cc'.repeat(32), [
      ['p', 123 as any],
      ['p', null as any],
    ])
    expect(extractFollows(event)).toEqual([])
  })

  test('handles empty tags array', () => {
    const event = makeEvent('cc'.repeat(32), [])
    expect(extractFollows(event)).toEqual([])
  })

  test('preserves duplicate follows (dedup happens in BFS)', () => {
    const pk = 'aa'.repeat(32)
    const event = makeEvent('cc'.repeat(32), [
      ['p', pk],
      ['p', pk],
    ])
    expect(extractFollows(event)).toEqual([pk, pk])
  })

  test('normalizes uppercase hex to lowercase', () => {
    const upper = 'AA'.repeat(32)
    const event = makeEvent('cc'.repeat(32), [['p', upper]])
    expect(extractFollows(event)).toEqual(['aa'.repeat(32)])
  })
})

describe('pickLatest', () => {
  test('picks the newest event per pubkey', () => {
    const pk = 'aa'.repeat(32)
    const old = makeEvent(pk, [['p', 'bb'.repeat(32)]], 1000)
    const newer = makeEvent(pk, [['p', 'cc'.repeat(32)]], 2000)
    const result = pickLatest([old, newer])
    expect(result.get(pk)).toBe(newer)
  })

  test('handles events from different pubkeys', () => {
    const pk1 = 'aa'.repeat(32)
    const pk2 = 'bb'.repeat(32)
    const e1 = makeEvent(pk1, [], 1000)
    const e2 = makeEvent(pk2, [], 2000)
    const result = pickLatest([e1, e2])
    expect(result.size).toBe(2)
    expect(result.get(pk1)).toBe(e1)
    expect(result.get(pk2)).toBe(e2)
  })

  test('returns empty map for empty array', () => {
    expect(pickLatest([]).size).toBe(0)
  })

  test('keeps first event if timestamps are equal', () => {
    const pk = 'aa'.repeat(32)
    const e1 = makeEvent(pk, [['p', 'bb'.repeat(32)]], 1000)
    const e2 = makeEvent(pk, [['p', 'cc'.repeat(32)]], 1000)
    const result = pickLatest([e1, e2])
    // equal timestamps: neither is greater, so e1 stays (first one wins)
    expect(result.get(pk)).toBe(e1)
  })
})
