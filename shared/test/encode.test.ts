import { readFileSync } from "node:fs";

import { decodeFunctionData, keccak256, toBytes, toEventSelector, toFunctionSelector, type AbiEvent, type AbiFunction, type Address, type Hex } from "viem";
import { describe, expect, it } from "vitest";

import { createAetherClient } from "../../index.js";
import * as v4 from "../abi/v4.js";
import * as infinity from "../abi/infinity.js";
import { CHAINS, CHAIN_IDS, resolveChain } from "../chains.js";
import { NATIVE } from "../deployment.js";
import { encodeLaunch, encodeSwap, LAUNCH_SELECTOR, type LaunchCall } from "../encode.js";
import { AetherError, ComingSoonError, TradingOnlyError } from "../errors.js";
import { LAUNCH_TYPES, LAUNCH_TYPE_IDS } from "../launchTypes.js";
import { accountHash, launchTerms } from "../terms.js";

/** Reference calldata produced by the encoder the Aether site uses for the same inputs. */
const reference = JSON.parse(readFileSync(new URL("./fixtures/launch-calldata.json", import.meta.url), "utf8")) as Record<string, Hex>;

const A: Address = "0x1111111111111111111111111111111111111111";
const B: Address = "0x2222222222222222222222222222222222222222";
const base: Omit<LaunchCall, "launchType"> = {
  name: "Fixture Coin",
  symbol: "FIX",
  logo: "https://example.com/logo.png",
  description: "A fixture.",
  socials: { twitter: "", telegram: "", discord: "", website: "https://aether-app.xyz", farcaster: "" },
  taxBps: 225,
  target: 4_000_000_000_000_000_000n,
  minTokensOut: 123_456n,
  configVersion: 3n,
  team: [],
};

const cases: Record<string, LaunchCall> = {
  creator: { ...base, launchType: "creator" },
  team: { ...base, launchType: "team", team: [{ wallet: A, bps: 6000 }, { wallet: B, bps: 4000 }] },
  treasury: { ...base, launchType: "treasury", beneficiary: A },
  person: { ...base, launchType: "person", ref: `0x${"ab".repeat(32)}` },
  crosschain_evm: { ...base, launchType: "crosschain", destChainId: 8453n, destRecipient: B.toLowerCase() as Hex },
  crosschain_sol: { ...base, launchType: "crosschain", destChainId: 792703809n, destRecipient: `0x${"cd".repeat(32)}` },
  pair_creator: { ...base, launchType: "creator", quote: "0x248888D396A546A69A188f3Deb476964e581E9d0", creator: B },
  jackpot: { ...base, launchType: "jackpot" },
};

const fn = (abi: readonly unknown[], name: string) => (abi as AbiFunction[]).find((x) => x.type === "function" && x.name === name)!;
const ev = (abi: readonly unknown[], name: string) => (abi as AbiEvent[]).find((x) => x.type === "event" && x.name === name)!;

describe("launch encoding", () => {
  for (const [name, call] of Object.entries(cases)) {
    it(`matches the reference calldata: ${name}`, () => {
      expect(encodeLaunch(call)).toBe(reference[name]);
    });
  }

  it("uses the factory's launch selector", () => {
    expect(LAUNCH_SELECTOR).toBe("0x1a5a2f5f");
    expect(toFunctionSelector(fn(v4.aetherFactoryAbi, "launch"))).toBe(LAUNCH_SELECTOR);
    expect(encodeLaunch(cases.creator!).slice(0, 10)).toBe(LAUNCH_SELECTOR);
  });

  it("encodes every one of the 16 types with its enum index", () => {
    for (const t of LAUNCH_TYPE_IDS) {
      const terms = launchTerms(99901, {
        type: t,
        team: [{ wallet: A, bps: 5000 }, { wallet: B, bps: 5000 }],
        treasury: A,
        cause: A,
        parent: B,
        person: { provider: "github", providerUserId: "583231" },
        repo: "https://github.com/aether-pad/sdk",
        destination: { chain: "base", address: B },
      });
      const data = encodeLaunch({ ...base, launchType: t, team: terms.team, beneficiary: terms.beneficiary, ref: terms.ref, destChainId: terms.destChainId, destRecipient: terms.destRecipient });
      const { args } = decodeFunctionData({ abi: v4.aetherFactoryAbi, data });
      const p = (args as readonly [{ options: { launchType: number; destChainId: bigint } }])[0];
      expect(p.options.launchType).toBe(LAUNCH_TYPE_IDS.indexOf(t));
      expect(p.options.destChainId).toBe(t === "crosschain" ? 8453n : 0n);
    }
  });

  it("refuses a destination on any type but crosschain, and crosschain without one or on a pair", () => {
    expect(() => encodeLaunch({ ...base, launchType: "creator", destChainId: 8453n, destRecipient: B })).toThrow(AetherError);
    expect(() => encodeLaunch({ ...base, launchType: "crosschain" })).toThrow(AetherError);
    expect(() => encodeLaunch({ ...base, launchType: "crosschain", destChainId: 8453n, destRecipient: B, quote: "0x248888D396A546A69A188f3Deb476964e581E9d0" })).toThrow(AetherError);
  });
});

describe("selectors and events (contracts docs, section 8)", () => {
  const functions: [readonly unknown[], string, string][] = [
    [v4.aetherFeeVaultAbi, "escrow", "0xe2fdcc17"],
    [v4.aetherFeeVaultAbi, "hotOwed", "0x733bed0e"],
    [v4.aetherFeeVaultAbi, "withdrawPot", "0xbba204da"],
    [v4.aetherEscrowAbi, "accountBalance", "0xbf1effdb"],
    [v4.aetherEscrowAbi, "accountPaid", "0x98018f39"],
    [v4.aetherEscrowAbi, "claimAccount", "0xfd19bfd8"],
    [v4.aetherEscrowAbi, "linkOf", "0xf7696e38"],
    [v4.aetherEscrowAbi, "payAccount", "0x1a647507"],
    [v4.aetherEscrowAbi, "settlePerson", "0xef8f3820"],
    [v4.aetherEscrowAbi, "releaseCrosschain", "0xfb006ef5"],
    [v4.aetherFactoryAbi, "destinationOf", "0xaa13d2e5"],
  ];
  for (const [abi, name, selector] of functions) it(`${name} = ${selector}`, () => expect(toFunctionSelector(fn(abi, name))).toBe(selector));

  const events: [readonly unknown[], string, string][] = [
    [v4.aetherFeeVaultAbi, "Paid", "0x3f11c44e37637f8642eb1a848d3ceaea1494e02f6b2bc4610b519f8f8781bf36"],
    [v4.aetherFeeVaultAbi, "FeeCredited", "0x756cd4f23cd30610a07cdf95117ad99ef817927d02b561334b1bff2bcae8a8ee"],
    [v4.aetherEscrowAbi, "AccountLinked", "0x591021c586808ea2330e5a1b86a09be685424259d51a84de470b169941904f7e"],
    [v4.aetherEscrowAbi, "CrosschainReleased", "0xa23e2134fc69ea4159b0b9c8a30579d8248567eb80b8ec975b583f6cc3eb2d7a"],
    [v4.aetherFactoryAbi, "CrosschainDestinationSet", "0x1bd44564a9604a95d1b0a4db00534f8dc3221f33e29f0fb4d6a7a6ddb18b251d"],
  ];
  for (const [abi, name, topic] of events) it(`${name} topic0`, () => expect(toEventSelector(ev(abi, name))).toBe(topic));

  it("the factory ABI is the same in both builds", () => {
    expect(JSON.stringify(infinity.aetherFactoryAbi)).toBe(JSON.stringify(v4.aetherFactoryAbi));
  });
});

describe("swap encoding", () => {
  const key = { currency0: NATIVE, currency1: A, fee: 8388608, tickSpacing: 200, hooks: B };
  it("round-trips a v4 buy", () => {
    const data = encodeSwap("v4", { key, zeroForOne: true, amount: 10n ** 15n, limit: 1n, recipient: A, deadline: 2_000_000_000n });
    const { functionName, args } = decodeFunctionData({ abi: v4.aetherRouterAbi, data });
    expect(functionName).toBe("swap");
    const s = (args as readonly [{ zeroForOne: boolean; exactInput: boolean; amount: bigint; recipient: Address; usePermit2: boolean }])[0];
    expect(s).toMatchObject({ zeroForOne: true, exactInput: true, amount: 10n ** 15n, recipient: A, usePermit2: false });
  });
  it("refuses a swap without a minimum", () => {
    expect(() => encodeSwap("v4", { key, zeroForOne: true, amount: 1n, limit: 0n, recipient: A, deadline: 1n })).toThrow(AetherError);
  });
  it("encodes an Infinity key on the Infinity build", () => {
    const ikey = { currency0: NATIVE, currency1: A, hooks: B, poolManager: A, fee: 0, parameters: `0x${"00".repeat(32)}` as Hex };
    const data = encodeSwap("infinity", { key: ikey, zeroForOne: true, amount: 1n, limit: 1n, recipient: A, deadline: 1n });
    expect(decodeFunctionData({ abi: infinity.aetherRouterAbi, data }).functionName).toBe("swap");
  });
});

describe("terms", () => {
  it("hashes an account as keccak256('<provider>:<id>')", () => {
    expect(accountHash("x", "12345")).toBe(keccak256(toBytes("x:12345")));
  });
  it("needs a numeric user id for a Person coin", () => {
    expect(() => launchTerms(99901, { type: "person", person: { provider: "x", providerUserId: "someone" } })).toThrow(/numeric user id/);
  });
  it("keys a repo coin by lower-case owner/repo", () => {
    const t = launchTerms(99901, { type: "repo", repo: "https://github.com/Aether-Pad/SDK.git" });
    expect(t.refKey).toBe("github:aether-pad/sdk");
    expect(t.ref).toBe(keccak256(toBytes("github:aether-pad/sdk")));
  });
  it("checks a team", () => {
    expect(() => launchTerms(99901, { type: "team", team: [{ wallet: A, bps: 10_000 }] })).toThrow(/2 to 10/);
    expect(() => launchTerms(99901, { type: "team", team: [{ wallet: A, bps: 5000 }, { wallet: B, bps: 4000 }] })).toThrow(/10000/);
  });
  it("decodes a Solana destination to its 32 bytes", () => {
    const t = launchTerms(99901, { type: "crosschain", destination: { chain: "solana", address: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" } });
    expect(t.destChainId).toBe(792703809n);
    expect(t.destRecipient).toBe("0x06ddf6e1d765a193d9cbe146ceeb79ac1cb485ed5f5b37913a8cf5857eff00a9");
  });
  it("refuses the launch chain itself and Tron as a destination", () => {
    expect(() => launchTerms(99901, { type: "crosschain", destination: { chain: "elysium", address: A } })).toThrow(/another chain/);
    expect(() => launchTerms(99901, { type: "crosschain", destination: { chain: "tron", address: A } })).toThrow(/can't be sent/);
  });
});

describe("catalogue and chains", () => {
  it("has the 16 launch types in enum order", () => {
    expect(LAUNCH_TYPES).toHaveLength(16);
    LAUNCH_TYPES.forEach((t, i) => expect(t.index).toBe(i));
    expect(LAUNCH_TYPES[15]!.id).toBe("crosschain");
  });
  it("lists 15 chains, Solana first", () => {
    expect(CHAINS.map((c) => c.id)).toEqual([...CHAIN_IDS]);
    expect(CHAINS[0]!.id).toBe("sol");
    expect(CHAINS[1]!.id).toBe("elysium");
    expect(CHAINS[2]!.id).toBe("bsc");
    expect(resolveChain().id).toBe("sol");
    expect(resolveChain("solana").id).toBe("sol");
    expect(resolveChain(56).id).toBe("bsc");
  });
  it("defaults the client to Elysium", () => {
    expect(createAetherClient().deployment.chainId).toBe(99901);
    expect(createAetherClient().live).toBe(true);
  });
  it("refuses launches on coming-soon chains", async () => {
    for (const chain of ["hyperevm", "base", "ethereum", "robinhood", "arbitrum", "avalanche", "arc", "monad", "xlayer", "megaeth"]) {
      const c = createAetherClient({ chain });
      expect(c.live).toBe(false);
      await expect(c.buildLaunch({ name: "X", symbol: "X" })).rejects.toBeInstanceOf(ComingSoonError);
      await expect(c.buildBuy({ token: A, amountIn: 1n, from: A })).rejects.toBeInstanceOf(ComingSoonError);
    }
  });
  it("BNB Chain is live too", () => {
    const c = createAetherClient({ chain: "bsc" });
    expect(c.live).toBe(true);
    expect(c.deployment.chainId).toBe(56);
  });
  it("calls Stable trading only and sends Solana and Tron to their folders", async () => {
    await expect(createAetherClient({ chain: "stable" }).buildLaunch({ name: "X", symbol: "X" })).rejects.toBeInstanceOf(TradingOnlyError);
    expect(() => createAetherClient({ chain: "sol" })).toThrow(/not an EVM chain/);
    expect(() => createAetherClient({ chain: "tron" })).toThrow(/not an EVM chain/);
  });
});
