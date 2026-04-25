import { countLeadingZeroBits, meetsTargetDifficulty } from '../src/pow'

describe('countLeadingZeroBits', () => {
  test('all zeros (64 hex zeros) = 256 bits', () => {
    const allZeros = '0'.repeat(64)
    expect(countLeadingZeroBits(allZeros)).toBe(256)
  })

  test('starts with 1 = 3 leading zero bits', () => {
    // 1 = 0001 in binary -> 3 leading zeros
    expect(countLeadingZeroBits('1' + '0'.repeat(63))).toBe(3)
  })

  test('starts with 2 = 2 leading zero bits', () => {
    // 2 = 0010 -> 2 leading zeros
    expect(countLeadingZeroBits('2' + 'a'.repeat(63))).toBe(2)
  })

  test('starts with 4 = 1 leading zero bit', () => {
    // 4 = 0100 -> 1 leading zero
    expect(countLeadingZeroBits('4' + 'f'.repeat(63))).toBe(1)
  })

  test('starts with 8 = 0 leading zero bits', () => {
    // 8 = 1000 -> 0 leading zeros
    expect(countLeadingZeroBits('8' + '0'.repeat(63))).toBe(0)
  })

  test('starts with f = 0 leading zero bits', () => {
    expect(countLeadingZeroBits('f' + '0'.repeat(63))).toBe(0)
  })

  test('00 prefix = 8 leading zero bits', () => {
    expect(countLeadingZeroBits('00' + 'f'.repeat(62))).toBe(8)
  })

  test('000 prefix = 12 leading zero bits', () => {
    expect(countLeadingZeroBits('000' + 'a'.repeat(61))).toBe(12)
  })

  test('002f = 10 leading zero bits (NIP-13 spec example)', () => {
    // 00 = 8 bits, 2 = 0010 = 2 more bits, total = 10
    expect(countLeadingZeroBits('002f' + '0'.repeat(60))).toBe(10)
  })

  test('real high-difficulty event ID', () => {
    // 9 leading zero hex chars = 36 bits, then check the 10th char
    const id = '000000000e9d97a1ab09fc381030b346cdd7a142ad57e6df0b46dc9bef6c7e2d'
    // 9 zeros = 36 bits, 'e' = 1110 = 0 more, total = 36
    expect(countLeadingZeroBits(id)).toBe(36)
  })

  test('throws on invalid hex', () => {
    expect(() => countLeadingZeroBits('xyz')).toThrow('invalid hex character')
  })
})

describe('meetsTargetDifficulty', () => {
  const validId = '00' + 'ab'.repeat(31) // 8 leading zero bits

  test('meets difficulty when equal', () => {
    expect(meetsTargetDifficulty(validId, 8)).toBe(true)
  })

  test('meets difficulty when greater', () => {
    expect(meetsTargetDifficulty(validId, 4)).toBe(true)
  })

  test('does not meet difficulty when less', () => {
    expect(meetsTargetDifficulty(validId, 12)).toBe(false)
  })

  test('difficulty 0 always passes', () => {
    const noZeros = 'ff' + 'ab'.repeat(31)
    expect(meetsTargetDifficulty(noZeros, 0)).toBe(true)
  })

  test('throws on invalid event id length', () => {
    expect(() => meetsTargetDifficulty('00ff', 4)).toThrow('invalid event ID')
  })

  test('throws on non-hex event id', () => {
    expect(() => meetsTargetDifficulty('zz' + '00'.repeat(31), 4)).toThrow('invalid event ID')
  })

  test('throws on negative target', () => {
    expect(() => meetsTargetDifficulty(validId, -1)).toThrow('invalid target')
  })

  test('throws on non-integer target', () => {
    expect(() => meetsTargetDifficulty(validId, 4.5)).toThrow('invalid target')
  })
})
