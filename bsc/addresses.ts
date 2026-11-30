import type { AetherDeployment } from "../shared/deployment.js";

/**
 * BNB Chain (chain 56): the Aether contracts, LIVE since 2026-11-30 and source-verified (Sourcify exact match),
 * at the same deterministic factory address as Elysium (same deployer, same nonce-0 CREATE sequence).
 */
export const BSC_CONTRACTS = {
  factory: "0xa2c7fC6DB0CE4727a442cb27D4D3565437e996D4",
  router: "0x8D470bC0E99CB76CbBBeDCA24a184b162B585E04",
  feeVault: "0x6Ff9dc9AFEB658E0a333F381F24b62d78a2E9134",
  escrow: "0x969609572Bb1BAdDC7aFb9254C9F5f2407b39f0F",
  hook: "0x5afCEd15aDAf75ca50ffB93C0fDa0b9a2Ccbc03E",
  locker: "0x1732E34dDa8F14191579B59B4c55c3363ad8661C",
  tokenDeployer: "0xe5d1a06f60D804ABB5316BA0D49558a35404256B",
  tokenImplementation: "0x566f1C59B2768B1ab84e5Ce407B3DA8b12Ff04dC",
} as const;

export const deployment: AetherDeployment = {
  chain: "bsc",
  chainId: 56,
  status: "live",
  build: "infinity",
  contracts: BSC_CONTRACTS,
  poolManager: "0xa0FfB9c1CE1Fe56963B0321B32E7A0302114058b",
  permit2: "0x31c2F6fcFf4F8759b3Bd5Bf0e1084A055615c768",
  startBlock: 136674985,
  pairs: [],
};
