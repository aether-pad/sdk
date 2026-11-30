/**
 * @aether-pad/sdk: launch and trade on Aether (aether-app.xyz). Solana is the default chain (market data, trending,
 * lanes); Elysium is the default EVM chain (launching and trading through the Aether contracts). Every other
 * chain's folder is importable on its own ("@aether-pad/sdk/bsc", "@aether-pad/sdk/solana", ...).
 */
import { AetherClient, type ClientOptions } from "./shared/client.js";
import { DEFAULT_EVM_CHAIN, resolveChain, type ChainId } from "./shared/chains.js";
import type { AetherDeployment } from "./shared/deployment.js";
import { AetherError } from "./shared/errors.js";
import { deployment as elysium } from "./elysium/addresses.js";
import { deployment as bsc } from "./bsc/addresses.js";
import { deployment as hyperevm } from "./hyperevm/addresses.js";
import { deployment as base } from "./base/addresses.js";
import { deployment as eth } from "./ethereum/addresses.js";
import { deployment as robinhood } from "./robinhood/addresses.js";
import { deployment as arbitrum } from "./arbitrum/addresses.js";
import { deployment as avalanche } from "./avalanche/addresses.js";
import { deployment as arc } from "./arc/addresses.js";
import { deployment as monad } from "./monad/addresses.js";
import { deployment as xlayer } from "./xlayer/addresses.js";
import { deployment as stable } from "./stable/addresses.js";
import { deployment as megaeth } from "./megaeth/addresses.js";

export * from "./shared/index.js";
export * as elysium from "./elysium/index.js";

/** The Aether deployment of every EVM chain, Elysium first. Both Elysium and BNB Chain are live; the rest are expected/coming soon. */
export const DEPLOYMENTS: Partial<Record<ChainId, AetherDeployment>> = { elysium, bsc, hyperevm, base, eth, robinhood, arbitrum, avalanche, arc, monad, xlayer, stable, megaeth };

/**
 * The Aether client of an EVM chain (default Elysium, DEFAULT_EVM_CHAIN). Solana and Tron have their own folders
 * ("@aether-pad/sdk/solana", "@aether-pad/sdk/tron") for market data.
 */
export function createAetherClient(o: ClientOptions & { chain?: ChainId | string | number } = {}): AetherClient {
  const info = resolveChain(o.chain ?? DEFAULT_EVM_CHAIN);
  const d = DEPLOYMENTS[info.id];
  if (!d) throw new AetherError("not_evm", `${info.name} is not an EVM chain: use "@aether-pad/sdk/${info.folder}" for its market data.`);
  return new AetherClient(info, d, o);
}
