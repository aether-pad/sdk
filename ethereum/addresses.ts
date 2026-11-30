import type { AetherDeployment } from "../shared/deployment.js";

/**
 * Ethereum (chain 1): COMING SOON. These are the EXPECTED addresses of the Aether contracts (the deployer's
 * next nonces, the same deployer as on Elysium). Nothing is deployed at them yet: do not send money to them.
 */
export const EXPECTED_CONTRACTS = {
  factory: "0xa2c7fC6DB0CE4727a442cb27D4D3565437e996D4",
  router: "0x8D470bC0E99CB76CbBBeDCA24a184b162B585E04",
  feeVault: "0x6Ff9dc9AFEB658E0a333F381F24b62d78a2E9134",
  escrow: "0x969609572Bb1BAdDC7aFb9254C9F5f2407b39f0F",
  hook: "0x2f9B3f87dd211B21F70BdEa655B2F05E3245F8EC",
  locker: "0x1732E34dDa8F14191579B59B4c55c3363ad8661C",
  tokenDeployer: "0xe5d1a06f60D804ABB5316BA0D49558a35404256B",
  tokenImplementation: "0x566f1C59B2768B1ab84e5Ce407B3DA8b12Ff04dC",
} as const;

export const deployment: AetherDeployment = {
  chain: "eth",
  chainId: 1,
  status: "expected",
  build: "v4",
  contracts: EXPECTED_CONTRACTS,
  poolManager: "0x000000000004444c5dc75cB358380D2e3dE08A90",
  permit2: "0x000000000022D473030F116dDEE9F6B43aC78BA3",
  pairs: [],
};
