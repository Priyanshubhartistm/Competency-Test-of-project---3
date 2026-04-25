import { RelayConnection, NostrEvent } from './relay'

const DEFAULT_RELAY = 'wss://relay.damus.io'
const MAX_DEPTH = 2
const BATCH_SIZE = 50 // how many authors to request at once (relay limit)

/**
 * Extract followed pubkeys from a kind 3 (contact list) event.
 * Each follow is a ["p", <pubkey>, ...] tag.
 */
function extractFollows(event: NostrEvent): string[] {
  return event.tags
    .filter((tag) => tag[0] === 'p' && typeof tag[1] === 'string' && /^[0-9a-f]{64}$/i.test(tag[1]))
    .map((tag) => tag[1])
}

/**
 * Given multiple kind 3 events for the same pubkey, pick the latest one
 * (highest created_at). Kind 3 is a replaceable event so only the
 * most recent one matters.
 */
function pickLatest(events: NostrEvent[]): Map<string, NostrEvent> {
  const latest = new Map<string, NostrEvent>()
  for (const e of events) {
    const existing = latest.get(e.pubkey)
    if (!existing || e.created_at > existing.created_at) {
      latest.set(e.pubkey, e)
    }
  }
  return latest
}

/**
 * Fetch kind 3 events for a batch of pubkeys. Splits into chunks
 * of BATCH_SIZE to avoid hitting relay filter limits.
 */
async function fetchContactLists(
  relay: RelayConnection,
  pubkeys: string[],
): Promise<Map<string, NostrEvent>> {
  const allEvents: NostrEvent[] = []

  for (let i = 0; i < pubkeys.length; i += BATCH_SIZE) {
    const batch = pubkeys.slice(i, i + BATCH_SIZE)
    const events = await relay.fetch({ kinds: [3], authors: batch, limit: batch.length * 2 })
    allEvents.push(...events)
  }

  return pickLatest(allEvents)
}

/**
 * BFS crawl of the social graph starting from a seed pubkey.
 *
 * At each depth level, we fetch the kind 3 events for all pubkeys
 * discovered at the previous level, extract their follows, and add
 * any new pubkeys to the next level's queue.
 *
 * Returns the set of all unique pubkeys discovered.
 */
async function crawl(seedPubkey: string, relayUrl: string, maxDepth: number): Promise<Set<string>> {
  const relay = new RelayConnection(relayUrl)
  console.log(`connecting to ${relayUrl}...`)
  await relay.connect()
  console.log('connected\n')

  const visited = new Set<string>()
  let currentLevel = [seedPubkey]
  visited.add(seedPubkey)

  for (let depth = 0; depth <= maxDepth && currentLevel.length > 0; depth++) {
    const levelStart = performance.now()
    console.log(`depth ${depth}: fetching contact lists for ${currentLevel.length} pubkey(s)...`)

    const contactLists = await fetchContactLists(relay, currentLevel)
    const nextLevel: string[] = []

    for (const pubkey of currentLevel) {
      const event = contactLists.get(pubkey)
      if (!event) continue

      const follows = extractFollows(event)
      for (const follow of follows) {
        if (!visited.has(follow)) {
          visited.add(follow)
          if (depth < maxDepth) {
            nextLevel.push(follow)
          }
        }
      }
    }

    const levelTime = ((performance.now() - levelStart) / 1000).toFixed(2)
    console.log(`  found ${contactLists.size} contact list(s), ${nextLevel.length} new pubkeys`)
    console.log(`  total unique nodes so far: ${visited.size}`)
    console.log(`  level time: ${levelTime}s\n`)

    currentLevel = nextLevel
  }

  relay.close()
  return visited
}

// CLI
async function main() {
  const seedPubkey = process.argv[2]
  const relayUrl = process.argv[3] || DEFAULT_RELAY

  if (!seedPubkey) {
    console.log('usage: npx ts-node src/crawl.ts <seed-pubkey-hex> [relay-url]')
    console.log('')
    console.log('example (jack dorsey):')
    console.log('  npx ts-node src/crawl.ts 82341f882b6eabcd2ba7f1ef90aad961cf074af15b9ef44a09f9d2a8fbfbe6a2')
    console.log('')
    console.log('example (fiatjaf):')
    console.log('  npx ts-node src/crawl.ts 3bf0c63fcb93463407af97a5e5ee64fa883d107ef9e558472c4eb9aaaefa459d')
    process.exit(1)
  }

  if (!/^[0-9a-f]{64}$/i.test(seedPubkey)) {
    console.error(`invalid pubkey: expected 64 hex chars`)
    process.exit(1)
  }

  const start = performance.now()
  const nodes = await crawl(seedPubkey, relayUrl, MAX_DEPTH)
  const totalTime = ((performance.now() - start) / 1000).toFixed(2)

  console.log('--- results ---')
  console.log(`seed pubkey:       ${seedPubkey}`)
  console.log(`relay:             ${relayUrl}`)
  console.log(`max depth:         ${MAX_DEPTH}`)
  console.log(`total unique nodes: ${nodes.size}`)
  console.log(`total time:        ${totalTime}s`)
}

main().catch((err) => {
  console.error('error:', err.message)
  process.exit(1)
})
