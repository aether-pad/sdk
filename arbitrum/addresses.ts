import type { AetherDeployment } from "../shared/deployment.js";

/** Arbitrum (chain 42161): COMING SOON. No Aether contract addresses are published for it yet. */
export const EXPECTED_CONTRACTS = null;

export const deployment: AetherDeployment = {
  chain: "arbitrum",
  chainId: 42161,
  status: "none",
  build: "v4",
  contracts: null,
  pairs: [],
};
