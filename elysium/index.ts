import { AetherClient, type ClientOptions } from "../shared/client.js";
import { resolveChain } from "../shared/chains.js";
import { deployment } from "./addresses.js";

export * from "./addresses.js";
export * as abi from "./abi.js";

/** Elysium's chain info (chain 99901, gas HYPE). */
export const chain = resolveChain("elysium");

/** The Aether client of Elysium, the live chain and the SDK default. */
export function createClient(o: ClientOptions = {}): AetherClient {
  return new AetherClient(chain, deployment, o);
}
