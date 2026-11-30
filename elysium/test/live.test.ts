/**
 * Read-only checks against Elysium mainnet. Nothing here sends a transaction: launches and buys are built and, at
 * most, run as eth_call with a state override. Skipped when the RPC can't be reached or AETHER_OFFLINE=1.
 */
import { decodeFunctionData, getAddress, isAddressEqual, parseEther, type Address } from "viem";
import { describe, expect, it } from "vitest";

import { NATIVE } from "../../shared/deployment.js";
import * as v4 from "../../shared/abi/v4.js";
import { createClient, ELYSIUM_CONTRACTS, KHYPE } from "../index.js";

const TEST_COIN: Address = "0x96aB8b37d1f9FA75dd1289E14B6783b3CFfD4979";
const SOMEONE: Address = "0x00000000000000000000000000000000000A37e5";

async function reachable(): Promise<boolean> {
  if (process.env.AETHER_OFFLINE === "1") return false;
  try {
    const r = await fetch("https://rpc.elysium.kinetiq.xyz", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
      signal: AbortSignal.timeout(8000),
    });
    return ((await r.json()) as { result?: string }).result === "0x1863d";
  } catch {
    return false;
  }
}

const online = await reachable();
const aether = createClient({ rpcUrl: "https://rpc.elysium.kinetiq.xyz" });

describe.skipIf(!online)("Elysium mainnet (read only)", () => {
  it("reads the factory config", async () => {
    const cfg = await aether.launchConfig();
    expect(cfg.configVersion).toBeGreaterThan(0n);
    expect(cfg.defaultTarget).toBeGreaterThanOrEqual(cfg.minTarget);
    expect(cfg.defaultTarget).toBeLessThanOrEqual(cfg.maxTarget);
  });

  it("finds the vault and escrow wired to each other", async () => {
    const [escrow, vault] = await Promise.all([
      aether.public.readContract({ address: ELYSIUM_CONTRACTS.feeVault, abi: v4.aetherFeeVaultAbi, functionName: "escrow" }),
      aether.public.readContract({ address: ELYSIUM_CONTRACTS.escrow, abi: v4.aetherEscrowAbi, functionName: "vault" }),
    ]);
    expect(getAddress(escrow)).toBe(ELYSIUM_CONTRACTS.escrow);
    expect(getAddress(vault)).toBe(ELYSIUM_CONTRACTS.feeVault);
  });

  it("reads kHYPE's pair config and builds a kHYPE launch only once the factory lists it", async () => {
    const q = await aether.pairConfig(KHYPE);
    expect(typeof q.listed).toBe("boolean");
    const build = aether.buildLaunch({ name: "SDK Pair", symbol: "SIMK", quote: KHYPE });
    if (q.listed) await expect(build).resolves.toMatchObject({ call: { quote: KHYPE } });
    else await expect(build).rejects.toMatchObject({ code: "pair_off" });
  });

  it("reads the test coin", async () => {
    const coin = await aether.coin(TEST_COIN);
    expect(coin.launchType).toBe("creator");
    expect(coin.quote).toBe(NATIVE);
    expect(coin.decimals).toBe(18);
    expect(coin.totalSupply).toBeGreaterThan(0n);
    expect(coin.destination).toBeNull();
    expect(await aether.claimable(TEST_COIN, coin.creator)).toBeGreaterThanOrEqual(0n);
  });

  it("refuses a token that is not an Aether coin", async () => {
    await expect(aether.coin(KHYPE)).rejects.toMatchObject({ code: "not_aether_coin" });
  });

  it("quotes and builds a buy and a sell of the test coin", async () => {
    const key = await aether.poolKey(TEST_COIN);
    expect(isAddressEqual(key.hooks, ELYSIUM_CONTRACTS.hook)).toBe(true);
    expect(key.currency0).toBe(NATIVE);

    const buy = await aether.buildBuy({ token: TEST_COIN, amountIn: parseEther("0.0001"), from: SOMEONE });
    expect(buy.expectedOut).toBeGreaterThan(0n);
    expect(buy.minOut).toBeLessThan(buy.expectedOut);
    expect(buy.tx.to).toBe(ELYSIUM_CONTRACTS.router);
    expect(buy.tx.value).toBe(parseEther("0.0001"));
    expect(buy.approvals).toEqual([]);
    expect(decodeFunctionData({ abi: v4.aetherRouterAbi, data: buy.tx.data }).functionName).toBe("swap");

    const sell = await aether.buildSell({ token: TEST_COIN, amountIn: 10n ** 18n, from: SOMEONE });
    expect(sell.expectedOut).toBeGreaterThan(0n);
    expect(sell.tx.value).toBe(0n);
    expect(sell.approvals).toHaveLength(1);
  });

  it("quotes a first buy", async () => {
    const q = await aether.quoteLaunch({ firstBuy: parseEther("0.001") });
    expect(q.tokensOut).toBeGreaterThan(0n);
    expect(q.value).toBe(q.launchFee + parseEther("0.001"));
  });

  it("builds a Creator launch and simulates it (eth_call only)", async () => {
    const built = await aether.buildLaunch({ name: "SDK Simulation", symbol: "SIM", firstBuy: parseEther("0.0005") });
    expect(built.tx.to).toBe(ELYSIUM_CONTRACTS.factory);
    expect(built.estTokens).toBeGreaterThan(0n);
    const token = await aether.simulateLaunch(built, SOMEONE, { fund: true });
    expect(token).toMatch(/^0x[0-9a-fA-F]{40}$/);
  });

  it("builds a Cross-chain launch to a Base address and simulates it (eth_call only)", async () => {
    const built = await aether.buildLaunch({ name: "SDK Crosschain", symbol: "SIMX", type: "crosschain", destination: { chain: "base", address: SOMEONE } });
    expect(built.call.destChainId).toBe(8453n);
    const token = await aether.simulateLaunch(built, SOMEONE, { fund: true });
    expect(token).toMatch(/^0x[0-9a-fA-F]{40}$/);
  });

  it("reads what waits for an account in the escrow", async () => {
    const w = await aether.accountWaiting({ provider: "github", providerUserId: "1" }, { tokens: [TEST_COIN] });
    expect(w.balances[0]!.currency).toBe(NATIVE);
    expect(w.balances.length).toBe(1 + aether.pairs().length);
    expect(w.unsettled).toEqual([]);
  });
});
