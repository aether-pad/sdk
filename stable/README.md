# Stable

> **Trading only for now.** There are no Aether contracts on Stable yet; launches follow a Uniswap v4 check.
> The client throws a `TradingOnlyError` for launches and Aether-router trades. Market data works today.

| | |
| --- | --- |
| Chain id | 988 |
| Gas coin | USDT0 |
| DEX build | Uniswap v4 |

## Addresses

No addresses are published for this chain yet: `EXPECTED_CONTRACTS` is `null`.

## Use

```ts
import { createClient } from "@aether-pad/sdk/stable";

const client = createClient();
await client.api.trending({ chain: "stable" }); // market data on Stable
await client.buildLaunch({ name: "X", symbol: "X" }); // throws TradingOnlyError
```

The ABIs are in `abi.ts` (Uniswap v4 build).
