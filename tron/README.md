# Tron

> **Trading only.** There are no Aether launches or contracts on Tron. This folder is Tron market data through
> Aether's public API: coin pages and search. A Cross-chain coin can't send its share to Tron.

| | |
| --- | --- |
| Gas coin | TRX |
| Explorer | https://tronscan.org |

## Use

```ts
import { createClient } from "@aether-pad/sdk/tron";

const tron = createClient();
const coin = await tron.token("T...");
const found = await tron.search("sun");
tron.launch(); // throws TradingOnlyError
```
