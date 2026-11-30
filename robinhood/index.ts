import { AetherClient, type ClientOptions } from "../shared/client.js";
import { resolveChain } from "../shared/chains.js";
import { deployment } from "./addresses.js";

export * from "./addresses.js";
export * as abi from "./abi.js";

export const chain = resolveChain("robinhood");

/**
 * The Aether client of Robinhood Chain. Launches, Aether-router trades and contract reads throw a
 * ComingSoonError until the contracts are live; market data (`client.api`) works today.
 */
export function createClient(o: ClientOptions = {}): AetherClient {
  return new AetherClient(chain, deployment, o);
}
