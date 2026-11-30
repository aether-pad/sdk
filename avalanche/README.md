# Avalanche

> **Coming soon.** The Aether contracts are not deployed on Avalanche yet. The client throws a `ComingSoonError`
> for launches, Aether-router trades and contract reads. Market data works today. Elysium is live: see [`../elysium`](../elysium).

| | |
| --- | --- |
| Chain id | 43114 |
| Gas coin | AVAX |
| DEX build | Uniswap v4 |

## Addresses

No addresses are published for this chain yet: `EXPECTED_CONTRACTS` is `null`.

## Use

```ts
import { createClient } from "@aether-pad/sdk/avalanche";

const client = createClient();
await client.api.trending({ chain: "avalanche" }); // market data on Avalanche
await client.buildLaunch({ name: "X", symbol: "X" }); // throws ComingSoonError
```

The ABIs are in `abi.ts` (Uniswap v4 build).
