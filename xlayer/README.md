# X Layer

> **Coming soon.** The Aether contracts are not deployed on X Layer yet. The client throws a `ComingSoonError`
> for launches, Aether-router trades and contract reads. Market data works today. Elysium is live: see [`../elysium`](../elysium).

| | |
| --- | --- |
| Chain id | 196 |
| Gas coin | OKB |
| DEX build | Uniswap v4 |

Launches come after a rehearsal of the contracts on this chain.

## Addresses

No addresses are published for this chain yet: `EXPECTED_CONTRACTS` is `null`.

## Use

```ts
import { createClient } from "@aether-pad/sdk/xlayer";

const client = createClient();
await client.api.token("0x...", { chain: "xlayer" }); // coin pages and search on X Layer
await client.buildLaunch({ name: "X", symbol: "X" }); // throws ComingSoonError
```

The ABIs are in `abi.ts` (Uniswap v4 build).
