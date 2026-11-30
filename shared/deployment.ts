import type { Address } from "viem";

import type { ChainId } from "./chains.js";

/** The Aether contracts of one chain. */
export interface AetherContracts {
  factory: Address;
  router: Address;
  feeVault: Address;
  escrow: Address;
  hook: Address;
  locker: Address;
  tokenDeployer?: Address;
  tokenImplementation?: Address;
}

/** A quote token a launch may pair with besides the native coin. */
export interface Pair {
  token: Address;
  symbol: string;
  decimals: number;
  /** "live": launches and trades on it work. "soon": listed but not usable yet. */
  status: "live" | "soon";
  note?: string;
}

export interface AetherDeployment {
  chain: ChainId;
  chainId: number;
  /** "live": deployed and verified. "expected": the addresses the contracts will have (the deployer's next nonces), not deployed. "none": nothing known yet. */
  status: "live" | "expected" | "none";
  /** Which ABI build the chain uses. */
  build: "v4" | "infinity";
  contracts: AetherContracts | null;
  /** The DEX's pool manager, quoter and Permit2, when known. */
  poolManager?: Address;
  quoter?: Address;
  permit2?: Address;
  /** The wrapped native coin: never a pair (it is the native coin twice). */
  wrappedNative?: Address;
  /** The first block of the deployment, for log scans. */
  startBlock?: number;
  pairs: readonly Pair[];
}

/** The native coin, as the contracts spell it in a pool key or a `currency` argument. */
export const NATIVE: Address = "0x0000000000000000000000000000000000000000";
