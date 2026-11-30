<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/lockup-night.png">
    <img src="brand/lockup-day.png" alt="Aether" width="320">
  </picture>
</p>

<p align="center">
  <b>Aether SDK</b><br>
  Launch and trade on Aether from TypeScript. Solana is the default chain for market data; Elysium is the default EVM chain (both Elysium and BNB Chain are live).
</p>

<p align="center">
  <a href="https://aether-app.xyz">aether-app.xyz</a> ·
  <a href="elysium/README.md">Elysium</a> ·
  <a href="#chains">Chains</a> ·
  <a href="#launch-types">Launch types</a> ·
  <a href="https://github.com/aether-pad/mcp">MCP server</a>
</p>

> **Solana is the default** for market data (`api.trending`, `api.lanes`, `api.token`, ...). **Elysium is the
> default EVM chain** (`DEFAULT_EVM_CHAIN`) for `createAetherClient()`: the live Aether-contract deployment (chain
> 99901, gas HYPE). BNB Chain (chain 56) is live too, at the same factory address. Solana launches go through
> Pump.fun on the Aether site; the `solana/` folder is market data. Nothing here is financial advice. Test with small amounts.

## Install

The SDK is not on npm. Install it from GitHub (it builds itself on install):

```sh
npm install github:aether-pad/sdk viem
```

It is ESM with TypeScript types, built on [viem](https://viem.sh). Node 18.17 or later.

## Quick start (Elysium)

```ts
import { createAetherClient } from "@aether-pad/sdk"; // explicit live Elysium client; Elysium is the default EVM chain
import { createWalletClient, http, parseEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const aether = createAetherClient({ chain: "elysium" });

// Market data from aether-app.xyz
const { coins } = await aether.api.trending({ window: "1h", limit: 10 });

// Build a launch as an unsigned transaction: send it from any wallet
const built = await aether.buildLaunch({ name: "My Coin", symbol: "MINE", type: "creator", firstBuy: parseEther("0.01") });
console.log(built.tx); // { chainId: 99901, to: factory, data, value }

// Or let the SDK send it with your own wallet client
const account = privateKeyToAccount(process.env.MY_KEY as `0x${string}`);
const signer = createAetherClient({ chain: "elysium", wallet: createWalletClient({ account, transport: http("https://rpc.elysium.kinetiq.xyz") }) });
const { token, hash } = await signer.launch({ name: "My Coin", symbol: "MINE", firstBuy: parseEther("0.01") });
await signer.buy({ token: token!, amountIn: parseEther("0.05"), slippageBps: 200 });
```

The SDK never holds a key on its own: every write has a `build*` form that returns `{ chainId, to, data, value }`,
and the sending forms (`launch`, `buy`, `sell`, `claimCreator`) only work with a viem wallet client you pass in.

## What the Elysium client does

| Area | Methods |
| --- | --- |
| Launch | `launchConfig()`, `quoteLaunch()`, `buildLaunch()`, `simulateLaunch()`, `launch()`: all 16 launch types, including a Cross-chain destination |
| Trade | `poolKey()`, `quoteBuy()`, `quoteSell()`, `buildBuy()`, `buildSell()`, `buy()`, `sell()`: through the Aether router, with a slippage minimum and the anti-sniper window flagged |
| Coins | `coin()`: type, creator, pair, pot, curve progress, cross-chain destination |
| Fees | `claimable()`, `feeBooks()`, `cashbackOf()`, `buildClaimCreator()`, `buildClaimCashback()`, `buildPayBeneficiary()`, `claimCreator()` |
| X / GitHub accounts | `accountWaiting()`, `buildClaimAccount()`, `buildPayAccount()`, `buildSettlePerson()`, `accountHash()` |
| Pairs | `pairs()`, `pairConfig()` |
| Market data | `api.trending()`, `api.lanes()`, `api.token()`, `api.holders()`, `api.candles()`, `api.search()`, `api.launchConfig()`, `api.account()` |
| Encoding | `encodeLaunch()`, `encodeSwap()`, `launchTerms()`, the full ABIs (`elysium.abi`) |

Runnable examples are in [`elysium/examples`](elysium/examples): `market.ts`, `launch.ts`, `trade.ts`, `fees.ts`.
They build and simulate only; they send nothing unless you set a key and pass `--send`.

## Chains

Solana first (the default), then Elysium and BNB Chain (both live), then the order every Aether list uses. Import a chain's folder on its own with
`@aether-pad/sdk/<folder>`.

| Folder | Chain | Gas | Launching on Aether |
| --- | --- | --- | --- |
| [`solana/`](solana) | Solana | SOL | Live through Pump.fun on the Aether site; market data here, and the default chain for it |
| [`elysium/`](elysium) | Elysium (99901) | HYPE | **Live**, the default EVM chain |
| [`bsc/`](bsc) | BNB Chain (56) | BNB | **Live** |
| [`base/`](base) | Base (8453) | ETH | Coming soon |
| [`ethereum/`](ethereum) | Ethereum (1) | ETH | Coming soon, expected addresses |
| [`robinhood/`](robinhood) | Robinhood Chain (4663) | ETH | Coming soon, expected addresses |
| [`arbitrum/`](arbitrum) | Arbitrum (42161) | ETH | Coming soon |
| [`avalanche/`](avalanche) | Avalanche (43114) | AVAX | Coming soon |
| [`arc/`](arc) | Arc (5042) | USDC | Coming soon |
| [`monad/`](monad) | Monad (143) | MON | Coming soon |
| [`xlayer/`](xlayer) | X Layer (196) | OKB | Coming soon |
| [`stable/`](stable) | Stable (988) | USDT0 | Trading only for now |
| [`megaeth/`](megaeth) | MegaETH (4326) | ETH | Coming soon |
| [`tron/`](tron) | Tron | TRX | Trading only |

Market data (`api.*`) works on all fifteen chains today.

## Launch types

Every Aether coin picks one of 16 launch types: who its share of each trade fee goes to. The number is the
contract's enum value.

| # | Type | What it does | Needs |
| --- | --- | --- | --- |
| 0 | `creator` | The coin's share of every trade fee goes to your wallet. | |
| 1 | `team` | 2 to 10 wallets share the fees at set shares. | `team` |
| 2 | `treasury` | One treasury wallet you name, a multisig if you like. | `treasury` |
| 3 | `holders` | Fees are shared by everyone holding the coin. | |
| 4 | `buyback` | Fees buy the coin back and burn it. | |
| 5 | `burn` | The coin's fee buys the coin and burns it, in every trade. | |
| 6 | `liquidity` | Fees deepen the coin's liquidity. | |
| 7 | `cashback` | No creator fee: traders get it back. | |
| 8 | `top10` | The 10 largest holders share the fees. | |
| 9 | `cause` | Fees go to a cause the factory lists. | `cause` |
| 10 | `person` | Fees wait for an X or GitHub account to claim them. | `person` |
| 11 | `repo` | You and a GitHub repo's contributors share the fees. | `repo` |
| 12 | `fork` | Part of the fees buys a parent coin and burns it. | `parent` |
| 13 | `bagwork` | Fees pay the X accounts that post about it best. | |
| 14 | `jackpot` | Each round one holder wins the whole pot. | |
| 15 | `crosschain` | The coin's fees are sent to an address on another chain. | `destination` |

```ts
await aether.buildLaunch({ name: "Team Coin", symbol: "TEAM", type: "team", team: [{ wallet: a, bps: 6000 }, { wallet: b, bps: 4000 }] });
await aether.buildLaunch({ name: "Bridge Coin", symbol: "XC", type: "crosschain", destination: { chain: "base", address: "0x..." } });
await aether.buildLaunch({ name: "Sol Coin", symbol: "XS", type: "crosschain", destination: { chain: "solana", address: "<base58>" } });

// A Person coin is keyed by the account's permanent user id, not its handle:
const who = await aether.api.account("github", "some-login");
await aether.buildLaunch({ name: "For You", symbol: "YOU", type: "person", person: { provider: "github", providerUserId: who.providerUserId } });
```

The full catalogue, with a longer explanation of each type, is `LAUNCH_TYPES`. Trade tax tiers are
`FEE_TIERS_BPS` (125, 225, 325, 425 or 575 bps, locked at launch).

## Errors

Everything the SDK refuses on purpose throws an `AetherError` with a stable `code` (`bad_team`, `pair_off`,
`first_buy_over_cap`, `not_aether_coin`...). A chain without live contracts throws `ComingSoonError`
(`code: "coming_soon"`); Stable and Tron throw `TradingOnlyError` (`code: "trading_only"`).

## Develop

```sh
npm install
npm run typecheck
npm test            # unit tests + read-only checks against Elysium mainnet
npm run test:offline  # unit tests only
```

The live tests only read: launches and buys are built and at most run as `eth_call` with a balance override. No test
sends a transaction. They skip themselves when Elysium's RPC can't be reached.

## Not in this SDK (yet)

- Launching on Solana (Pump.fun) from code: use the Aether site.
- A first buy on an ERC-20 pair at launch (launch on the pair without one, then buy).
- Permit2 swaps (plain approvals are used).
- Anything that needs the Aether distributor or attester: pot payouts, account links.

## Licence

MIT. See [LICENSE](LICENSE).
