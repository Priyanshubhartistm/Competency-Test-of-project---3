# nostr-graph-crawler

Crawls the nostr social graph from a seed pubkey and validates NIP-13 proof of work. Built as a competency test for the Nostream project (Summer of Bitcoin 2026).

## setup

```
npm install
npm test
```

## social graph crawler

```
npx ts-node src/crawl.ts <seed-pubkey-hex> [relay-url]
```

Connects to a relay (default `wss://relay.damus.io`), grabs the seed's kind 3 contact list, then BFS-crawls follows up to depth 2. Example with jack's pubkey:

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

Requests are batched (50 authors per REQ) to stay within relay filter limits. Kind 3 is replaceable so we always keep the latest event per pubkey. Pubkeys are lowercased and deduped in a Set.

We only fetch contact lists for depths 0 and 1 — depth 2 nodes are just recorded, no point fetching their follows since we're not going deeper.

## NIP-13 pow validator

```
npx ts-node src/pow.ts <event-id-hex> <target-difficulty>
```

Counts leading zero bits in the event ID and checks against a target difficulty. Uses `Math.clz32` on each hex nibble instead of converting to binary strings.

```
$ npx ts-node src/pow.ts 000000000e9d97a1ab09fc381030b346cdd7a142ad57e6df0b46dc9bef6c7e2d 36

event id: 000000000e9d97a1ab09fc381030b346cdd7a142ad57e6df0b46dc9bef6c7e2d
leading zero bits: 36
target difficulty: 36
meets target: true
```

## files

```
src/relay.ts        websocket relay client
src/crawl.ts        social graph BFS
src/pow.ts          nip-13 pow checker
test/pow.test.ts    19 tests
test/crawl.test.ts  11 tests
```

Only runtime dependency is `ws`. No nostr libraries.
