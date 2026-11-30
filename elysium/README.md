# Elysium

> **Live.** The Aether contracts run on Elysium, Kinetiq's Layer 2 for Hyperliquid, and it is the SDK default;
> `createAetherClient()` with no chain targets this live deployment.

| | |
| --- | --- |
| Chain id | 99901 |
| Gas coin | HYPE |
| Public RPC | https://rpc.elysium.kinetiq.xyz |
| Explorer | https://elyscan.live |
| DEX | Uniswap v4 (Elysium's own deployment) |

## Addresses

| Contract | Address |
| --- | --- |
| Factory | [`0xa2c7fC6DB0CE4727a442cb27D4D3565437e996D4`](https://elyscan.live/address/0xa2c7fC6DB0CE4727a442cb27D4D3565437e996D4) |
| Router | [`0x8D470bC0E99CB76CbBBeDCA24a184b162B585E04`](https://elyscan.live/address/0x8D470bC0E99CB76CbBBeDCA24a184b162B585E04) |
| Fee vault | [`0x6Ff9dc9AFEB658E0a333F381F24b62d78a2E9134`](https://elyscan.live/address/0x6Ff9dc9AFEB658E0a333F381F24b62d78a2E9134) |
| Account escrow | [`0x969609572Bb1BAdDC7aFb9254C9F5f2407b39f0F`](https://elyscan.live/address/0x969609572Bb1BAdDC7aFb9254C9F5f2407b39f0F) |
| Hook | [`0x1bfdA8EEBfA7fFF39e36c6797d9D1dbb7216f8ec`](https://elyscan.live/address/0x1bfdA8EEBfA7fFF39e36c6797d9D1dbb7216f8ec) |
| Locker | [`0x1732E34dDa8F14191579B59B4c55c3363ad8661C`](https://elyscan.live/address/0x1732E34dDa8F14191579B59B4c55c3363ad8661C) |
| Uniswap v4 PoolManager | `0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1` |
| V4 Quoter | `0x379F556c5a748BD7Cc9baF0F7A344094Ac1814f5` |
| WHYPE | `0xbA876237B0F021A6c6D852d6c26E107997cC5E81` |

All eight Aether contracts are source-verified (Sourcify, exact match). The canonical Uniswap v4 addresses have no
code on Elysium; the ones above are Elysium's.

## Pairs

Coins pair with HYPE by default. kHYPE (`0x248888D396A546A69A188f3Deb476964e581E9d0`) and USDH
(`0x87E904A076fb98eEd283AE3e3410507ce95A9326`) are known pairs, both **coming soon**: the factory does not list
them yet. `buildLaunch` reads the factory's `quoteConfig` and refuses a pair it does not list (`pair_off`).

## Use

```ts
import { createClient } from "@aether-pad/sdk/elysium";
import { parseEther } from "viem";

const aether = createClient(); // or createClient({ rpcUrl, wallet })

const coin = await aether.coin("0x96aB8b37d1f9FA75dd1289E14B6783b3CFfD4979");
const quote = await aether.quoteBuy(coin.token, parseEther("0.01"));
const buy = await aether.buildBuy({ token: coin.token, amountIn: parseEther("0.01"), from: "0xYourWallet", slippageBps: 200 });
const launch = await aether.buildLaunch({ name: "My Coin", symbol: "MINE", type: "jackpot", taxBps: 225 });
const claim = aether.buildClaimCreator(coin.token);
```

A buy in a coin's first seconds can pay a much higher anti-sniper fee: `quoteBuy` and `buildBuy` return
`sniperWindowOpen` and `sniperWindowEndsAt` so you can wait it out.

## Examples

```sh
npx tsx elysium/examples/market.ts            # trending and the Trenches lanes
npx tsx elysium/examples/trade.ts [token]     # quote and build a buy
npx tsx elysium/examples/fees.ts [token] [x|github] [handle]
npx tsx elysium/examples/launch.ts crosschain # build and simulate a launch of any type
```

None of them sends anything unless you set `AETHER_PRIVATE_KEY` to a wallet you control and pass `--send`.

## Tests

`test/live.test.ts` reads Elysium mainnet: the factory config, the vault and escrow wiring, the test coin
`0x96aB8b37d1f9FA75dd1289E14B6783b3CFfD4979` (a Creator coin), quotes, and launches simulated with `eth_call`.
It never sends a transaction, and skips itself when the RPC can't be reached.
