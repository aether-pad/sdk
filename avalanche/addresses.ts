import type { AetherDeployment } from "../shared/deployment.js";

/** Avalanche (chain 43114): COMING SOON. No Aether contract addresses are published for it yet. */
export const EXPECTED_CONTRACTS = null;

export const deployment: AetherDeployment = {
  chain: "avalanche",
  chainId: 43114,
  status: "none",
  build: "v4",
  contracts: null,
  pairs: [],
};
