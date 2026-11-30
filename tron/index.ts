import { AetherApi, type ApiOptions } from "../shared/api.js";
import { resolveChain } from "../shared/chains.js";
import { TradingOnlyError } from "../shared/errors.js";

/** Tron's chain info. Tron is trading only on Aether: there are no Aether launches and no Aether contracts there. */
export const chain = resolveChain("tron");

/** Tron market data through Aether's public API: coin pages and search. */
export function createClient(o: { api?: AetherApi | ApiOptions } = {}) {
  const api = o.api instanceof AetherApi ? o.api : new AetherApi(o.api);
  return {
    chain,
    api,
    token: (address: string) => api.token(address, { chain: "tron" }),
    holders: (address: string) => api.holders(address, { chain: "tron" }),
    search: (q: string) => api.search(q, { chain: "tron" }),
    /** Always throws: Tron is trading only. */
    launch: (): never => {
      throw new TradingOnlyError(chain.name);
    },
  };
}
