# Robinhood Chain

> **Coming soon.** The Aether contracts are not deployed on Robinhood Chain yet. The client throws a `ComingSoonError`
> for launches, Aether-router trades and contract reads. Market data works today. Elysium is live: see [`../elysium`](../elysium).

| | |
| --- | --- |
| Chain id | 4663 |
| Gas coin | ETH |
| DEX build | Uniswap v4 |

## Addresses

These are the **expected** addresses: the same deployer as on Elysium, at its next nonces. Nothing is deployed
at them yet, so never send money to them. They are final only once this README says live.

| Contract | Expected address |
| --- | --- |
| factory | `0xa2c7fC6DB0CE4727a442cb27D4D3565437e996D4` |
| router | `0x8D470bC0E99CB76CbBBeDCA24a184b162B585E04` |
| feeVault | `0x6Ff9dc9AFEB658E0a333F381F24b62d78a2E9134` |
| escrow | `0x969609572Bb1BAdDC7aFb9254C9F5f2407b39f0F` |
| hook | `0xf8b00c3C2a10Cbef2bfbd40fd795C78Ec6D378eC` |
| locker | `0x1732E34dDa8F14191579B59B4c55c3363ad8661C` |
| tokenDeployer | `0xe5d1a06f60D804ABB5316BA0D49558a35404256B` |
| tokenImplementation | `0x566f1C59B2768B1ab84e5Ce407B3DA8b12Ff04dC` |
| pool manager | `0x8366a39CC670B4001A1121B8F6A443A643e40951` |

## Use

```ts
import { createClient } from "@aether-pad/sdk/robinhood";

const client = createClient();
await client.api.trending({ chain: "robinhood" }); // market data on Robinhood Chain
await client.buildLaunch({ name: "X", symbol: "X" }); // throws ComingSoonError
```

The ABIs are in `abi.ts` (Uniswap v4 build).
