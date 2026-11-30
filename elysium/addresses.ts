import type { AetherDeployment } from "../shared/deployment.js";

/**
 * Elysium (chain 99901): the Aether contracts, LIVE since 2026-11-30 and source-verified (Sourcify exact match).
 * Explorer: https://elyscan.live
 */
export const ELYSIUM_CONTRACTS = {
  factory: "0xa2c7fC6DB0CE4727a442cb27D4D3565437e996D4",
  router: "0x8D470bC0E99CB76CbBBeDCA24a184b162B585E04",
  feeVault: "0x6Ff9dc9AFEB658E0a333F381F24b62d78a2E9134",
  escrow: "0x969609572Bb1BAdDC7aFb9254C9F5f2407b39f0F",
  hook: "0x1bfdA8EEBfA7fFF39e36c6797d9D1dbb7216f8ec",
  locker: "0x1732E34dDa8F14191579B59B4c55c3363ad8661C",
  tokenDeployer: "0xe5d1a06f60D804ABB5316BA0D49558a35404256B",
  tokenImplementation: "0x566f1C59B2768B1ab84e5Ce407B3DA8b12Ff04dC",
} as const;

/** Uniswap v4 on Elysium (not the canonical v4 addresses: those have no code there). */
export const ELYSIUM_DEX = {
  poolManager: "0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1",
  quoter: "0x379F556c5a748BD7Cc9baF0F7A344094Ac1814f5",
  permit2: "0x000000000022D473030F116dDEE9F6B43aC78BA3",
} as const;

export const WHYPE = "0xbA876237B0F021A6c6D852d6c26E107997cC5E81" as const;
export const KHYPE = "0x248888D396A546A69A188f3Deb476964e581E9d0" as const;
export const USDH = "0x87E904A076fb98eEd283AE3e3410507ce95A9326" as const;

export const deployment: AetherDeployment = {
  chain: "elysium",
  chainId: 99901,
  status: "live",
  build: "v4",
  contracts: ELYSIUM_CONTRACTS,
  ...ELYSIUM_DEX,
  wrappedNative: WHYPE,
  startBlock: 13275827,
  pairs: [
    { token: KHYPE, symbol: "kHYPE", decimals: 18, status: "soon", note: "Verified for launches; waiting for the factory to list it. buildLaunch checks the factory's quoteConfig." },
    { token: USDH, symbol: "USDH", decimals: 6, status: "soon", note: "There is no USDH on Elysium to trade with yet." },
  ],
};
