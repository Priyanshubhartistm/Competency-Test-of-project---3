# Nostr Social Graph Crawler + NIP-13 PoW Validator

Competency test for the **Nostream** project — Summer of Bitcoin 2026.

Two things:

1. A TypeScript script that connects to a public relay, fetches kind 3 (contact list) events starting from a seed pubkey, does BFS traversal to depth 2, and reports the total unique nodes + timing.

2. A NIP-13 PoW validator that counts leading zero bits in an event ID and checks if it meets a target difficulty.

## Setup

```bash
npm install
npm test
```

## Social graph crawler

```bash
npx ts-node src/crawl.ts <seed-pubkey-hex> [relay-url]
```

The default relay is `wss://relay.damus.io`. Example using jack dorsey's pubkey:

```
$ npx ts-node src/crawl.ts 82341f882b6eabcd2ba7f1ef90aad961cf074af15b9ef44a09f9d2a8fbfbe6a2

connecting to wss://relay.damus.io...
connected

depth 0: fetching contact lists for 1 pubkey(s)...
  found 1 contact list(s), 693 new pubkeys
  total unique nodes so far: 694
  level time: 0.27s

depth 1: fetching contact lists for 693 pubkey(s)...
  found 411 contact list(s), 28645 new pubkeys
  total unique nodes so far: 29339
  level time: 7.77s

depth 2: fetching contact lists for 28645 pubkey(s)...
  found 12824 contact list(s), 0 new pubkeys
  total unique nodes so far: 152250
  level time: 268.88s

--- results ---
seed pubkey:       82341f882b6eabcd2ba7f1ef90aad961cf074af15b9ef44a09f9d2a8fbfbe6a2
relay:             wss://relay.damus.io
max depth:         2
total unique nodes: 152250
total time:        277.60s
```

How it works:

- Connects to the relay via WebSocket, sends `REQ` messages with kind 3 filters
- At each depth level, batches requests in groups of 50 authors to avoid hitting relay filter limits
- For each pubkey, picks the latest kind 3 event (by `created_at`) since kind 3 is replaceable
- Extracts `p` tags (follows), deduplicates with a Set, queues unseen pubkeys for the next level
- Stops after depth 2 (seed → follows → follows-of-follows)

## NIP-13 PoW validator

```bash
npx ts-node src/pow.ts <event-id-hex> <target-difficulty>
```

Example:

```
$ npx ts-node src/pow.ts 000000000e9d97a1ab09fc381030b346cdd7a142ad57e6df0b46dc9bef6c7e2d 36

event id: 000000000e9d97a1ab09fc381030b346cdd7a142ad57e6df0b46dc9bef6c7e2d
leading zero bits: 36
target difficulty: 36
meets target: true
```

The difficulty is the number of leading zero bits in the event ID. Each hex char maps to 4 bits: `0` = 4 zeros, `1` = 3, `2-3` = 2, `4-7` = 1, `8-f` = 0. Uses `Math.clz32` for the bit counting — no string-to-binary conversion.

## Files

```
src/relay.ts  - WebSocket relay client (REQ/CLOSE/EOSE handling)
src/crawl.ts  - BFS social graph crawler
src/pow.ts    - NIP-13 PoW leading-zero-bit counter + validator
test/pow.test.ts - 19 tests for the PoW functions
```

## Dependencies

Just `ws` for WebSocket. No external Nostr libraries.

## License

MIT
