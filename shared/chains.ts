/**
 * The 15 chains Aether covers, in the order every list shows them. Solana is first and is the default chain (it has
 * no deploy-readiness gate of its own: launches go through Pump.fun); Elysium and BNB Chain are second and third,
 * both with live Aether contracts. `id` is the id Aether's API uses (`sol` for Solana, `eth` for Ethereum);
 * `folder` is this repository's folder.
 */

export const CHAIN_IDS = ["sol", "elysium", "bsc", "hyperevm", "base", "eth", "robinhood", "arbitrum", "avalanche", "arc", "monad", "xlayer", "stable", "megaeth", "tron"] as const;
export type ChainId = (typeof CHAIN_IDS)[number];
export const DEFAULT_CHAIN: ChainId = "sol";
/** The default EVM chain, for anything that is only ever EVM and cannot use the Solana default (Solana has no Aether contracts of its own). */
export const DEFAULT_EVM_CHAIN: ChainId = "elysium";

/**
 * Launching on Aether, per chain.
 * - `live`: Aether contracts are deployed; launches and trades through the Aether router work.
 * - `soon`: the contracts are not deployed yet; launches and Aether-router trades are refused with a "coming soon" error.
 * - `pumpfun`: launches go through Pump.fun on the Aether site (Solana).
 * - `trading`: market data and trading only; no Aether launches planned for now.
 */
export type LaunchStatus = "live" | "soon" | "pumpfun" | "trading";

export interface ChainInfo {
  id: ChainId;
  folder: string;
  name: string;
  /** The gas coin, and the default pair. */
  native: string;
  nativeDecimals: number;
  kind: "evm" | "solana" | "tron";
  /** EVM chain id, on EVM chains. */
  evmChainId?: number;
  launch: LaunchStatus;
  note?: string;
  /** The DEX build the Aether contracts use there (EVM chains). */
  dex?: "uniswap-v4" | "pancakeswap-infinity";
  /** Public RPC endpoints, tried in order. */
  rpcs: readonly string[];
  explorer: string;
}

const evm = (
  id: ChainId,
  folder: string,
  name: string,
  native: string,
  evmChainId: number,
  launch: LaunchStatus,
  explorer: string,
  rpcs: string[],
  o: { note?: string; dex?: ChainInfo["dex"] } = {},
): ChainInfo => ({ id, folder, name, native, nativeDecimals: 18, kind: "evm", evmChainId, launch, explorer, rpcs, dex: o.dex ?? "uniswap-v4", ...(o.note ? { note: o.note } : {}) });
export const CHAINS: readonly ChainInfo[] = [
  { id: "sol", folder: "solana", name: "Solana", native: "SOL", nativeDecimals: 9, kind: "solana", launch: "pumpfun", note: "Launches through Pump.fun on aether-app.xyz; the default chain", explorer: "https://solscan.io", rpcs: ["https://api.mainnet-beta.solana.com"] },
  evm("elysium", "elysium", "Elysium", "HYPE", 99901, "live", "https://elyscan.live", ["https://rpc.elysium.kinetiq.xyz", "https://elysium-rpc.publicnode.com", "https://elysium.drpc.org"], { note: "Aether contracts, live" }),
  evm("bsc", "bsc", "BNB Chain", "BNB", 56, "live", "https://bscscan.com", ["https://bsc-rpc.publicnode.com", "https://56.rpc.thirdweb.com", "https://public.1rpc.io/bnb"], { dex: "pancakeswap-infinity", note: "Aether contracts, live" }),
  evm("hyperevm", "hyperevm", "HyperEVM", "HYPE", 999, "soon", "https://hyperevmscan.io", ["https://hyperliquid-rpc.publicnode.com", "https://999.rpc.thirdweb.com", "https://rpc.hypurrscan.io"]),
  evm("base", "base", "Base", "ETH", 8453, "soon", "https://basescan.org", ["https://base-rpc.publicnode.com", "https://8453.rpc.thirdweb.com", "https://base.drpc.org"]),
  evm("eth", "ethereum", "Ethereum", "ETH", 1, "soon", "https://etherscan.io", ["https://ethereum-rpc.publicnode.com", "https://eth.drpc.org", "https://rpc.mevblocker.io"]),
  evm("robinhood", "robinhood", "Robinhood Chain", "ETH", 4663, "soon", "https://explorer.chain.robinhood.com", ["https://rpc.mainnet.chain.robinhood.com", "https://robinhood-rpc.publicnode.com", "https://robinhood.drpc.org"]),
  evm("arbitrum", "arbitrum", "Arbitrum", "ETH", 42161, "soon", "https://arbiscan.io", ["https://arb1.arbitrum.io/rpc", "https://arbitrum-one-rpc.publicnode.com", "https://arbitrum.drpc.org"]),
  evm("avalanche", "avalanche", "Avalanche", "AVAX", 43114, "soon", "https://snowtrace.io", ["https://api.avax.network/ext/bc/C/rpc", "https://avalanche-c-chain-rpc.publicnode.com", "https://avalanche.drpc.org"]),
  evm("arc", "arc", "Arc", "USDC", 5042, "soon", "https://explorer.arc.io", ["https://rpc.mainnet.arc.io", "https://arc-rpc.publicnode.com", "https://arc.drpc.org"]),
  evm("monad", "monad", "Monad", "MON", 143, "soon", "https://monadscan.com", ["https://rpc.monad.xyz", "https://rpc2.monad.xyz", "https://rpc3.monad.xyz"], { note: "Coming soon, after a rehearsal" }),
  evm("xlayer", "xlayer", "X Layer", "OKB", 196, "soon", "https://www.oklink.com/xlayer", ["https://rpc.xlayer.tech", "https://xlayerrpc.okx.com", "https://xlayer.drpc.org"], { note: "Coming soon, after a rehearsal" }),
  evm("stable", "stable", "Stable", "USDT0", 988, "trading", "https://stablescan.xyz", ["https://rpc.stable.xyz", "https://stable.drpc.org"], { note: "Trading only for now; launches follow a Uniswap v4 check" }),
  evm("megaeth", "megaeth", "MegaETH", "ETH", 4326, "soon", "https://megaeth.blockscout.com", ["https://mainnet.megaeth.com/rpc", "https://megaeth.drpc.org"], { note: "Coming soon, after a Uniswap v4 check" }),
  { id: "tron", folder: "tron", name: "Tron", native: "TRX", nativeDecimals: 6, kind: "tron", launch: "trading", note: "Trading only", explorer: "https://tronscan.org", rpcs: ["https://tron-evm-rpc.publicnode.com"] },
];

const ALIASES: Record<string, ChainId> = { solana: "sol", ethereum: "eth", bnb: "bsc", "bnb-chain": "bsc", hyperliquid: "hyperevm" };

/** A chain by its id, folder name, a common alias ("solana", "ethereum", "bnb") or its EVM chain id. */
export function resolveChain(v: string | number | undefined = DEFAULT_CHAIN): ChainInfo {
  const found =
    typeof v === "number"
      ? CHAINS.find((c) => c.evmChainId === v)
      : CHAINS.find((c) => c.id === v.toLowerCase() || c.folder === v.toLowerCase() || c.id === ALIASES[v.toLowerCase()]);
  if (!found) throw new RangeError(`Unknown chain ${String(v)}. Pick one of: ${CHAIN_IDS.join(", ")}.`);
  return found;
}

export const isChainId = (v: unknown): v is ChainId => typeof v === "string" && (CHAIN_IDS as readonly string[]).includes(v);

/**
 * Where a cross-chain coin's share can be sent: the EVM chains the bridge serves, and Solana. Never Tron. The launch
 * chain itself is refused. `chainId` is what the contract stores (Solana uses the bridge's id for it).
 */
export const CROSSCHAIN_SOLANA_ID = 792703809;
export const CROSSCHAIN_DESTINATIONS: readonly { chain: ChainId; chainId: number; address: "evm" | "base58" }[] = [
  { chain: "elysium", chainId: 99901, address: "evm" },
  { chain: "bsc", chainId: 56, address: "evm" },
  { chain: "hyperevm", chainId: 999, address: "evm" },
  { chain: "sol", chainId: CROSSCHAIN_SOLANA_ID, address: "base58" },
  { chain: "base", chainId: 8453, address: "evm" },
  { chain: "eth", chainId: 1, address: "evm" },
  { chain: "robinhood", chainId: 4663, address: "evm" },
  { chain: "arbitrum", chainId: 42161, address: "evm" },
  { chain: "avalanche", chainId: 43114, address: "evm" },
  { chain: "arc", chainId: 5042, address: "evm" },
];
