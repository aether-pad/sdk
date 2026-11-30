import { bytesToHex, getAddress, isAddress, isAddressEqual, keccak256, toBytes, type Address, type Hex } from "viem";

import { base58Decode } from "./base58.js";
import { CROSSCHAIN_DESTINATIONS, resolveChain, type ChainId } from "./chains.js";
import { NATIVE } from "./deployment.js";
import { fail } from "./errors.js";
import { LAUNCH_TYPE_IDS, TEAM_RULES, type LaunchTypeId } from "./launchTypes.js";

/**
 * A launch's terms beyond the coin itself, worked out the way the Aether contracts take them:
 *
 *   team        2-10 wallets with shares in bps adding up to 10 000
 *   treasury    beneficiary = the wallet named
 *   cause       beneficiary = a cause wallet the factory lists (factory.isCause)
 *   fork        beneficiary = the parent coin (an Aether coin on the same pair)
 *   person      ref = accountHash(provider, providerUserId), the escrow's key of the X or GitHub account
 *   repo        ref = keccak256("github:<owner>/<repo>"), lower case
 *   crosschain  destChainId + destRecipient (20-byte EVM address or 32-byte Solana key), native pair only
 *
 * Every other type leaves beneficiary, ref and destination empty, as the factory requires.
 */

export const ZERO_REF: Hex = "0x0000000000000000000000000000000000000000000000000000000000000000";

export type AccountProvider = "x" | "github";

export interface TeamMember {
  wallet: Address;
  bps: number;
}

export interface Destination {
  /** The chain the share goes to: a chain id such as "base" or "sol", or its bridge chain id. */
  chain: ChainId | "solana" | "ethereum" | number;
  /** A 0x address on an EVM chain, a base58 address on Solana. */
  address: string;
}

/** What a launch carries for its type. Only the field its type needs is read. */
export interface TermsInput {
  type: LaunchTypeId;
  team?: readonly TeamMember[];
  treasury?: Address;
  cause?: Address;
  parent?: Address;
  /** The X or GitHub account's permanent numeric user id (not the handle): resolve a handle with the API's `account()`. */
  person?: { provider: AccountProvider; providerUserId: string };
  /** "owner/repo" or a github.com link. */
  repo?: string;
  destination?: Destination;
}

export interface LaunchTerms {
  launchType: number;
  team: TeamMember[];
  beneficiary: Address;
  ref: Hex;
  /** The ref's pre-image ("x:12345", "github:org/repo"). */
  refKey?: string;
  destChainId: bigint;
  destRecipient: Hex;
}

const GITHUB_LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPO_NAME = /^[A-Za-z0-9._-]{1,100}$/;

/** The escrow's key text of an X or GitHub account: "<provider>:<providerUserId>". */
export const accountKey = (provider: AccountProvider, providerUserId: string): string => `${provider}:${providerUserId.trim()}`;
/** The escrow's key of an X or GitHub account: keccak256 of "<provider>:<providerUserId>". A Person coin's ref. */
export const accountHash = (provider: AccountProvider, providerUserId: string): Hex => keccak256(toBytes(accountKey(provider, providerUserId)));

/** "owner/repo" from the pair itself or a github.com link. */
export function cleanRepo(raw: string): { owner: string; name: string } {
  const m = raw
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "")
    .match(/^([^/\s]+)\/([^/\s]+)$/);
  if (!m || !GITHUB_LOGIN.test(m[1]!) || !REPO_NAME.test(m[2]!)) return fail("bad_repo", "Name a GitHub repo as owner/repo.");
  return { owner: m[1]!, name: m[2]! };
}
/** The pre-image of a repo coin's ref. */
export const repoKey = (owner: string, name: string): string => `github:${owner.toLowerCase()}/${name.toLowerCase()}`;
export const refOf = (key: string): Hex => keccak256(toBytes(key));

/** A cross-chain destination as the factory stores it. The launch chain itself and Tron are refused. */
export function crosschainTerms(launchChainId: number, d: Destination | undefined): { destChainId: bigint; destRecipient: Hex; chain: ChainId } {
  if (!d) return fail("no_destination", "A cross-chain coin names the chain its share goes to and the address there.");
  let target: (typeof CROSSCHAIN_DESTINATIONS)[number] | undefined;
  if (typeof d.chain === "number") target = CROSSCHAIN_DESTINATIONS.find((x) => x.chainId === d.chain);
  else {
    let id: ChainId | undefined;
    try {
      id = resolveChain(d.chain).id;
    } catch {
      id = undefined;
    }
    target = CROSSCHAIN_DESTINATIONS.find((x) => x.chain === id);
  }
  if (!target) return fail("bad_destination", "The coin's share can't be sent to that chain.");
  if (target.chainId === launchChainId) return fail("bad_destination", "Pick another chain than the one the coin launches on.");
  const a = (d.address ?? "").trim();
  if (target.address === "evm") {
    if (!isAddress(a, { strict: false }) || /^0x0{40}$/i.test(a)) return fail("bad_destination", "Name an address on that chain (0x...).");
    return { destChainId: BigInt(target.chainId), destRecipient: getAddress(a).toLowerCase() as Hex, chain: target.chain };
  }
  let key: Uint8Array;
  try {
    key = base58Decode(a);
  } catch {
    return fail("bad_destination", "Name a Solana address.");
  }
  if (key.length !== 32 || key.every((b) => b === 0)) return fail("bad_destination", "Name a Solana address.");
  return { destChainId: BigInt(target.chainId), destRecipient: bytesToHex(key), chain: target.chain };
}

const nonZero = (a: Address | undefined, code: string, message: string): Address => {
  if (!a || !isAddress(a, { strict: false }) || isAddressEqual(a, NATIVE)) return fail(code, message);
  return getAddress(a);
};

/** The terms that go on chain for a launch on `launchChainId`, checked by shape. Chain-side checks (a listed cause) happen in the client. */
export function launchTerms(launchChainId: number, p: TermsInput, quote: Address = NATIVE): LaunchTerms {
  const launchType = LAUNCH_TYPE_IDS.indexOf(p.type);
  if (launchType < 0) return fail("bad_type", `Unknown launch type ${String(p.type)}.`);
  const none: LaunchTerms = { launchType, team: [], beneficiary: NATIVE, ref: ZERO_REF, destChainId: 0n, destRecipient: "0x" };
  switch (p.type) {
    case "team": {
      const team = (p.team ?? []).map((m) => ({ wallet: nonZero(m.wallet, "bad_team", "Every team member needs a wallet."), bps: m.bps }));
      if (team.length < TEAM_RULES.min || team.length > TEAM_RULES.max) return fail("bad_team", `A team has ${TEAM_RULES.min} to ${TEAM_RULES.max} wallets.`);
      if (team.some((m) => !Number.isInteger(m.bps) || m.bps <= 0)) return fail("bad_team", "Every share is a whole number of bps above zero.");
      if (team.reduce((s, m) => s + m.bps, 0) !== TEAM_RULES.totalBps) return fail("bad_team", "The shares must add up to 10000 bps (100%).");
      if (new Set(team.map((m) => m.wallet)).size !== team.length) return fail("bad_team", "A wallet can be in a team once.");
      return { ...none, team };
    }
    case "treasury":
      return { ...none, beneficiary: nonZero(p.treasury, "no_treasury", "Name the treasury wallet.") };
    case "cause":
      return { ...none, beneficiary: nonZero(p.cause, "no_cause", "Name a cause wallet the factory lists.") };
    case "fork":
      return { ...none, beneficiary: nonZero(p.parent, "no_parent", "Name the parent coin.") };
    case "person": {
      const id = p.person?.providerUserId?.trim();
      if (!p.person || (p.person.provider !== "x" && p.person.provider !== "github")) return fail("no_person", "Name an X or GitHub account.");
      if (!id || !/^\d{1,32}$/.test(id)) return fail("no_person", "A Person coin needs the account's numeric user id; resolve a handle with the API's account().");
      const key = accountKey(p.person.provider, id);
      return { ...none, ref: accountHash(p.person.provider, id), refKey: key };
    }
    case "repo": {
      if (!p.repo) return fail("no_repo", "Name a GitHub repo.");
      const r = cleanRepo(p.repo);
      const key = repoKey(r.owner, r.name);
      return { ...none, ref: refOf(key), refKey: key };
    }
    case "crosschain": {
      if (!isAddressEqual(quote, NATIVE)) return fail("bad_terms", "A cross-chain coin pairs with the native coin.");
      const d = crosschainTerms(launchChainId, p.destination);
      return { ...none, destChainId: d.destChainId, destRecipient: d.destRecipient };
    }
    default:
      return none;
  }
}
