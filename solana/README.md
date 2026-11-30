# Solana

> **Launches are live through Pump.fun on the Aether site** ([aether-app.xyz/launch](https://aether-app.xyz/launch?chain=sol)).
> This folder is Solana market data through Aether's public API. Launching on Pump.fun from the SDK is not included.

| | |
| --- | --- |
| Gas coin | SOL |
| Explorer | https://solscan.io |

## Use

```ts
import { createClient } from "@aether-pad/sdk/solana";

const sol = createClient();
const { coins } = await sol.trending({ window: "5m", limit: 20 });
const lanes = await sol.lanes(); // the Trenches lanes
const coin = await sol.token(coins[0]!.mint);
const found = await sol.search("cat");
```

A Cross-chain coin on Elysium can send its share to a Solana address:
`destination: { chain: "solana", address: "<base58>" }`.
