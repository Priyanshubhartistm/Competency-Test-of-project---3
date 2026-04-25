// NIP-13 proof of work: difficulty = number of leading zero bits in the event id.
// each hex char is 4 bits, so we walk char by char:
//   0 -> 4 zeros, 1 -> 3, 2-3 -> 2, 4-7 -> 1, 8-f -> 0
// stop as soon as we hit a 1-bit.

export function countLeadingZeroBits(hex: string): number {
  let bits = 0

  for (const char of hex) {
    const nibble = parseInt(char, 16)
    if (isNaN(nibble)) throw new Error(`invalid hex character: ${char}`)

    if (nibble === 0) {
      bits += 4
    } else {
      // clz32 counts leading zeros of a 32-bit int, subtract 28 to get the 4-bit count
      bits += Math.clz32(nibble) - 28
      break
    }
  }

  return bits
}

// check if an event id has enough leading zero bits for the target
export function meetsTargetDifficulty(eventId: string, target: number): boolean {
  if (!/^[0-9a-f]{64}$/i.test(eventId)) {
    throw new Error(`invalid event ID: expected 64 hex chars, got "${eventId}"`)
  }
  if (target < 0 || !Number.isInteger(target)) {
    throw new Error(`invalid target: must be a non-negative integer, got ${target}`)
  }

  return countLeadingZeroBits(eventId) >= target
}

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
