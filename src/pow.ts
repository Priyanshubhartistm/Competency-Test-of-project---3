/**
 * NIP-13 Proof of Work validation.
 *
 * Difficulty = number of leading zero bits in the event ID.
 * Each hex char maps to 4 bits, so we convert char-by-char:
 *   '0' -> 4 zero bits, '1' -> 3, '2'-'3' -> 2, '4'-'7' -> 1, '8'-'f' -> 0
 *
 * We stop counting as soon as we hit a non-zero bit.
 */

/**
 * Count the number of leading zero bits in a hex string.
 * This is the "difficulty" of the event per NIP-13.
 */
export function countLeadingZeroBits(hex: string): number {
  let bits = 0

  for (const char of hex) {
    const nibble = parseInt(char, 16)
    if (isNaN(nibble)) throw new Error(`invalid hex character: ${char}`)

    if (nibble === 0) {
      // 0000 — all 4 bits are zero
      bits += 4
    } else {
      // count leading zeros in this 4-bit nibble
      // nibble is 1-15, so Math.clz32 gives us clz of a 32-bit int,
      // subtract 28 because we only care about the low 4 bits
      bits += Math.clz32(nibble) - 28
      break // hit a 1-bit, stop counting
    }
  }

  return bits
}

/**
 * Check whether an event ID meets the target PoW difficulty.
 * Returns true if the number of leading zero bits >= target.
 */
export function meetsTargetDifficulty(eventId: string, target: number): boolean {
  if (!/^[0-9a-f]{64}$/i.test(eventId)) {
    throw new Error(`invalid event ID: expected 64 hex chars, got "${eventId}"`)
  }
  if (target < 0 || !Number.isInteger(target)) {
    throw new Error(`invalid target: must be a non-negative integer, got ${target}`)
  }

  return countLeadingZeroBits(eventId) >= target
}

// CLI: validate an event ID against a target difficulty
if (require.main === module) {
  const eventId = process.argv[2]
  const target = parseInt(process.argv[3], 10)

  if (!eventId || isNaN(target)) {
    console.log('usage: npx ts-node src/pow.ts <event-id-hex> <target-difficulty>')
    console.log('example: npx ts-node src/pow.ts 000000000e9d97a1ab09fc381030b346cdd7a142ad57e6df0b46dc9bef6c7e2d 36')
    process.exit(1)
  }

  const difficulty = countLeadingZeroBits(eventId)
  const meets = meetsTargetDifficulty(eventId, target)

  console.log(`event id: ${eventId}`)
  console.log(`leading zero bits: ${difficulty}`)
  console.log(`target difficulty: ${target}`)
  console.log(`meets target: ${meets}`)
}
