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

Default relay is `wss://relay.damus.io`. Example using jack dorsey's pubkey:

```
$ npx ts-node src/crawl.ts 82341f882b6eabcd2ba7f1ef90aad961cf074af15b9ef44a09f9d2a8fbfbe6a2

connecting to wss://relay.damus.io...
connected

depth 0: fetching contact lists for 1 pubkey(s)...
  found 1 contact list(s), 693 new pubkeys
  total unique nodes so far: 694
  level time: 0.30s

depth 1: fetching contact lists for 693 pubkey(s)...
  found 411 contact list(s), 28645 new pubkeys
  total unique nodes so far: 29339
  level time: 5.91s

--- results ---
seed pubkey:       82341f882b6eabcd2ba7f1ef90aad961cf074af15b9ef44a09f9d2a8fbfbe6a2
relay:             wss://relay.damus.io
max depth:         2
total unique nodes: 29339
total time:        6.75s
```

How it works:

- Connects to the relay via WebSocket, sends `REQ` messages with kind 3 filters
- BFS traversal: at each depth level, fetch kind 3 for all pubkeys at that level, extract `p` tags to discover the next level
- Batches requests in groups of 50 authors per filter to stay within relay limits
- For each pubkey, keeps only the latest kind 3 event (by `created_at`) since kind 3 is replaceable (NIP-01)
- Deduplicates with a Set — each pubkey is counted exactly once regardless of how many people follow them
- Stops after discovering depth-2 nodes — does NOT fetch kind 3 for the last level since we don't go deeper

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

Difficulty = number of leading zero bits in the event ID (a 256-bit SHA-256 hash). Each hex char maps to 4 bits: `0` = 4 zeros, `1` = 3, `2-3` = 2, `4-7` = 1, `8-f` = 0. Uses `Math.clz32` for bit counting — no string-to-binary conversion needed.

## Files

```
src/relay.ts        - WebSocket relay client (REQ/CLOSE/EOSE handling)
src/crawl.ts        - BFS social graph crawler
src/pow.ts          - NIP-13 leading-zero-bit counter + validator
test/pow.test.ts    - 19 tests for PoW validation
test/crawl.test.ts  - 10 tests for graph extraction and dedup logic
```

## Dependencies

Just `ws` for WebSocket. No external Nostr libraries.

## License

MIT
