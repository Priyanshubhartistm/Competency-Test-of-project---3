import { countLeadingZeroBits, meetsTargetDifficulty } from '../src/pow'

describe('countLeadingZeroBits', () => {
  test('all zeros = 256 bits', () => {
    expect(countLeadingZeroBits('0'.repeat(64))).toBe(256)
  })

  test('0x1 = 3 zeros', () => {
    expect(countLeadingZeroBits('1' + '0'.repeat(63))).toBe(3)
  })

  test('0x2 = 2 zeros', () => {
    expect(countLeadingZeroBits('2' + 'a'.repeat(63))).toBe(2)
  })

  test('0x4 = 1 zero', () => {
    expect(countLeadingZeroBits('4' + 'f'.repeat(63))).toBe(1)
  })

  test('0x8 = 0 zeros', () => {
    expect(countLeadingZeroBits('8' + '0'.repeat(63))).toBe(0)
  })

  test('0xf = 0 zeros', () => {
    expect(countLeadingZeroBits('f' + '0'.repeat(63))).toBe(0)
  })

  test('00 prefix = 8 bits', () => {
    expect(countLeadingZeroBits('00' + 'f'.repeat(62))).toBe(8)
  })

  test('000 prefix = 12 bits', () => {
    expect(countLeadingZeroBits('000' + 'a'.repeat(61))).toBe(12)
  })

  test('002f = 10 bits (nip-13 example)', () => {
    // 00 = 8 bits, 2 (0010) = 2 more
    expect(countLeadingZeroBits('002f' + '0'.repeat(60))).toBe(10)
  })

  test('real event id with 36-bit difficulty', () => {
    const id = '000000000e9d97a1ab09fc381030b346cdd7a142ad57e6df0b46dc9bef6c7e2d'
    expect(countLeadingZeroBits(id)).toBe(36)
  })

  test('bad hex throws', () => {
    expect(() => countLeadingZeroBits('xyz')).toThrow('invalid hex character')
  })
})

describe('meetsTargetDifficulty', () => {
  const id = '00' + 'ab'.repeat(31) // 8 leading zero bits

  test('exact match passes', () => {
    expect(meetsTargetDifficulty(id, 8)).toBe(true)
  })

  test('lower target passes', () => {
    expect(meetsTargetDifficulty(id, 4)).toBe(true)
  })

  test('higher target fails', () => {
    expect(meetsTargetDifficulty(id, 12)).toBe(false)
  })

  test('target 0 always passes', () => {
    expect(meetsTargetDifficulty('ff' + 'ab'.repeat(31), 0)).toBe(true)
  })

  test('wrong length throws', () => {
    expect(() => meetsTargetDifficulty('00ff', 4)).toThrow('invalid event ID')
  })

  test('non-hex throws', () => {
    expect(() => meetsTargetDifficulty('zz' + '00'.repeat(31), 4)).toThrow('invalid event ID')
  })

  test('negative target throws', () => {
    expect(() => meetsTargetDifficulty(id, -1)).toThrow('invalid target')
  })

  test('float target throws', () => {
    expect(() => meetsTargetDifficulty(id, 4.5)).toThrow('invalid target')
  })
})
