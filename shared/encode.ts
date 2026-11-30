import { encodeFunctionData, getAddress, type Address, type Hex } from "viem";

import * as infinity from "./abi/infinity.js";
import * as v4 from "./abi/v4.js";
import { NATIVE } from "./deployment.js";
import { fail } from "./errors.js";
import { LAUNCH_TYPE_IDS, type LaunchTypeId } from "./launchTypes.js";
import { ZERO_REF, type TeamMember } from "./terms.js";

/** One launch exactly as the factory's `launch(LaunchParams)` takes it (Aether contracts, all 16 types). */
export interface LaunchCall {
  name: string;
  symbol: string;
  logo: string;
  description: string;
  socials: { twitter: string; telegram: string; discord: string; website: string; farcaster: string };
  /** One of the five tiers; 0 lets the factory pick the default (125). */
  taxBps: number;
  /** The pair: the native coin by default. */
  quote?: Address;
  target: bigint;
  /** ERC-20 pairs only: a first buy pulled from the caller. Native: the first buy is `msg.value - launchFee`. */
  quoteAmount?: bigint;
  minTokensOut: bigint;
  configVersion: bigint;
  /** Someone else as the coin's creator. None: the caller. */
  creator?: Address;
  launchType: LaunchTypeId;
  team: readonly TeamMember[];
  beneficiary?: Address;
  ref?: Hex;
  /** Crosschain only: the destination's bridge chain id and the recipient's bytes (20 or 32). None: 0 and "0x". */
  destChainId?: bigint;
  destRecipient?: Hex;
  /** Optional trading limits in the first window (0 = none): max wallet 50-500 bps, max buy 10-500 bps of supply. */
  maxWalletBps?: number;
  maxBuyBps?: number;
  limitsWindow?: number;
  firstBuyLock?: number;
}

/** The factory's launch selector (docs: INTERFACE-CHANGES section 8). */
export const LAUNCH_SELECTOR = "0x1a5a2f5f";

/** The calldata of a launch. The same encoding on the v4 and Infinity builds (their factory ABIs are identical). */
export function encodeLaunch(l: LaunchCall): Hex {
  const launchType = LAUNCH_TYPE_IDS.indexOf(l.launchType);
  if (launchType < 0) fail("bad_type", `Unknown launch type ${String(l.launchType)}.`);
  const destChainId = l.destChainId ?? 0n;
  const destRecipient = l.destRecipient ?? "0x";
  const crosschain = destChainId !== 0n || destRecipient !== "0x";
  const quote = l.quote ? getAddress(l.quote) : NATIVE;
  if (l.launchType === "crosschain" ? !crosschain || quote !== NATIVE : crosschain)
    fail("bad_terms", "A cross-chain coin names its destination and pairs with the native coin; no other type names one.");
  return encodeFunctionData({
    abi: v4.aetherFactoryAbi,
    functionName: "launch",
    args: [
      {
        name: l.name,
        symbol: l.symbol,
        logo: l.logo,
        description: l.description,
        socials: l.socials,
        taxBps: l.taxBps,
        quote,
        target: l.target,
        quoteAmount: l.quoteAmount ?? 0n,
        minTokensOut: l.minTokensOut,
        configVersion: l.configVersion,
        creator: l.creator ? getAddress(l.creator) : NATIVE,
        options: {
          launchType,
          team: l.team.map((m) => ({ wallet: getAddress(m.wallet), bps: m.bps })),
          beneficiary: l.beneficiary ? getAddress(l.beneficiary) : NATIVE,
          ref: l.ref ?? ZERO_REF,
          maxWalletBps: l.maxWalletBps ?? 0,
          maxBuyBps: l.maxBuyBps ?? 0,
          limitsWindow: l.limitsWindow ?? 0,
          firstBuyLock: l.firstBuyLock ?? 0,
          destChainId,
          destRecipient,
        },
      },
    ],
  });
}

export interface PoolKeyV4 {
  currency0: Address;
  currency1: Address;
  fee: number;
  tickSpacing: number;
  hooks: Address;
}
export interface PoolKeyInfinity {
  currency0: Address;
  currency1: Address;
  hooks: Address;
  poolManager: Address;
  fee: number;
  parameters: Hex;
}
export type PoolKey = PoolKeyV4 | PoolKeyInfinity;

export interface SwapCall {
  key: PoolKey;
  zeroForOne: boolean;
  /** Exact input amount. */
  amount: bigint;
  /** The least out (exact input). */
  limit: bigint;
  recipient: Address;
  deadline: bigint;
  usePermit2?: boolean;
}

const MAX_UINT128 = (1n << 128n) - 1n;

/** The router's `swap` calldata (exact input), for the chain's DEX build. */
export function encodeSwap(build: "v4" | "infinity", s: SwapCall): Hex {
  if (s.amount <= 0n || s.amount > MAX_UINT128) fail("bad_amount", "Not a swap amount.");
  if (s.limit <= 0n || s.limit > MAX_UINT128) fail("no_minimum", "A swap needs a minimum out above zero.");
  const swap = { zeroForOne: s.zeroForOne, exactInput: true, amount: s.amount, limit: s.limit, recipient: getAddress(s.recipient), usePermit2: s.usePermit2 ?? false, deadline: s.deadline };
  if (build === "infinity") {
    if (!("poolManager" in s.key)) return fail("bad_key", "An Infinity pool key names its pool manager.");
    return encodeFunctionData({ abi: infinity.aetherRouterAbi, functionName: "swap", args: [{ key: s.key, ...swap }] });
  }
  if (!("tickSpacing" in s.key)) return fail("bad_key", "A v4 pool key has a tick spacing.");
  return encodeFunctionData({ abi: v4.aetherRouterAbi, functionName: "swap", args: [{ key: s.key, ...swap }] });
}
