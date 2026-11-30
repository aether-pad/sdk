# MegaETH

> **Coming soon.** The Aether contracts are not deployed on MegaETH yet. The client throws a `ComingSoonError`
> for launches, Aether-router trades and contract reads. Market data works today. Elysium is live: see [`../elysium`](../elysium).

| | |
| --- | --- |
| Chain id | 4326 |
| Gas coin | ETH |
| DEX build | Uniswap v4 |

Launches come after a Uniswap v4 check on this chain.

## Addresses

No addresses are published for this chain yet: `EXPECTED_CONTRACTS` is `null`.

## Use

```ts
import { createClient } from "@aether-pad/sdk/megaeth";

const client = createClient();
await client.api.token("0x...", { chain: "megaeth" }); // coin pages and search on MegaETH
await client.buildLaunch({ name: "X", symbol: "X" }); // throws ComingSoonError
```

The ABIs are in `abi.ts` (Uniswap v4 build).
