# Arbitrum

> **Coming soon.** The Aether contracts are not deployed on Arbitrum yet. The client throws a `ComingSoonError`
> for launches, Aether-router trades and contract reads. Market data works today. Elysium is live: see [`../elysium`](../elysium).

| | |
| --- | --- |
| Chain id | 42161 |
| Gas coin | ETH |
| DEX build | Uniswap v4 |

## Addresses

No addresses are published for this chain yet: `EXPECTED_CONTRACTS` is `null`.

## Use

```ts
import { createClient } from "@aether-pad/sdk/arbitrum";

const client = createClient();
await client.api.trending({ chain: "arbitrum" }); // market data on Arbitrum
await client.buildLaunch({ name: "X", symbol: "X" }); // throws ComingSoonError
```

The ABIs are in `abi.ts` (Uniswap v4 build).
