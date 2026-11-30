import { AetherApi, type ApiOptions, type TrendingWindow } from "../shared/api.js";
import { resolveChain } from "../shared/chains.js";

/** Solana's chain info. Launches on Solana go through Pump.fun on the Aether site. */
export const chain = resolveChain("sol");

/** Where a Solana coin is launched: the Aether site's Launch page (Pump.fun). */
export const LAUNCH_URL = "https://aether-app.xyz/launch?chain=sol";

/**
 * Solana market data through Aether's public API: trending coins, the Trenches lanes, a coin's page data, holders,
 * candles and search. Launching from the SDK is not part of this folder: use the Aether site.
 */
export function createClient(o: { api?: AetherApi | ApiOptions } = {}) {
  const api = o.api instanceof AetherApi ? o.api : new AetherApi(o.api);
  return {
    chain,
    api,
    launchUrl: LAUNCH_URL,
    trending: (p: { window?: TrendingWindow; limit?: number } = {}) => api.trending({ ...p, chain: "sol" }),
    lanes: () => api.lanes({ chain: "sol" }),
    token: (mint: string) => api.token(mint, { chain: "sol" }),
    holders: (mint: string) => api.holders(mint, { chain: "sol" }),
    candles: (mint: string, p: { res?: string; limit?: number; to?: number } = {}) => api.candles(mint, { ...p, chain: "sol" }),
    search: (q: string) => api.search(q, { chain: "sol" }),
  };
}
