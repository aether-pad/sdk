import {
  createPublicClient,
  defineChain,
  encodeFunctionData,
  fallback,
  getAddress,
  http,
  isAddressEqual,
  parseEventLogs,
  type Address,
  type Chain,
  type Hex,
  type PublicClient,
  type WalletClient,
} from "viem";

import { erc20Abi, infinityQuoterAbi, v4QuoterAbi } from "./abi/dex.js";
import * as v4 from "./abi/v4.js";
import { AetherApi, type ApiOptions } from "./api.js";
import type { ChainInfo } from "./chains.js";
import { NATIVE, type AetherContracts, type AetherDeployment, type Pair } from "./deployment.js";
import { encodeLaunch, encodeSwap, type LaunchCall, type PoolKey } from "./encode.js";
import { AetherError, ComingSoonError, fail, TradingOnlyError } from "./errors.js";
import { DEFAULT_TAX_BPS, FEE_TIERS_BPS, LAUNCH_TYPES, type LaunchTypeId } from "./launchTypes.js";
import { accountHash, launchTerms, type AccountProvider, type TermsInput } from "./terms.js";

/** An unsigned transaction: hand it to any wallet. The SDK never holds keys unless you give it a wallet client. */
export interface UnsignedTx {
  chainId: number;
  to: Address;
  data: Hex;
  value: bigint;
}

export interface ClientOptions {
  /** Your own RPC URL(s). Default: the chain's public endpoints, in order. */
  rpcUrl?: string | readonly string[];
  /** A viem public client of your own (overrides `rpcUrl`). */
  publicClient?: PublicClient;
  /** A viem wallet client with an account, for the methods that send (launch, buy, sell, claim...). */
  wallet?: WalletClient;
  /** Aether's HTTP API (market data), or its options. */
  api?: AetherApi | ApiOptions;
}

export interface LaunchInput extends Omit<TermsInput, "type"> {
  name: string;
  symbol: string;
  /** Default "creator". */
  type?: LaunchTypeId;
  /** An image URL. */
  logo?: string;
  description?: string;
  socials?: Partial<LaunchCall["socials"]>;
  /** One of 125, 225, 325, 425, 575. Default 125. */
  taxBps?: number;
  /** A listed pair token (see `pairs`). Default: the native coin. */
  quote?: Address;
  /** A first buy in the native coin's smallest unit (wei), native pairs only. Capped by the contracts at 5% of supply. */
  firstBuy?: bigint;
  /** Someone else as the coin's creator. Default: the sender. */
  creator?: Address;
  /** Slippage on the first buy's minimum, in bps. Default 100 (1%). */
  slippageBps?: number;
}

export interface BuiltLaunch {
  tx: UnsignedTx;
  /** The exact factory call (useful to inspect or re-encode). */
  call: LaunchCall;
  launchFee: bigint;
  firstBuy: bigint;
  /** Tokens the first buy is expected to get (0 without one). */
  estTokens: bigint;
  /** The ref's pre-image of a Person or Repo coin. */
  refKey?: string;
}

export interface LaunchQuote {
  launchFee: bigint;
  target: bigint;
  configVersion: bigint;
  firstBuy: bigint;
  tokensOut: bigint;
  /** What the first buy really uses: less than `firstBuy` when it would pass the 5% cap. */
  quoteUsed: bigint;
  overCap: boolean;
  /** launch fee + first buy: the transaction's value. */
  value: bigint;
  launchesPaused: boolean;
}

export interface TradeQuote {
  token: Address;
  side: "buy" | "sell";
  key: PoolKey;
  amountIn: bigint;
  expectedOut: bigint;
  minOut: bigint;
  /** The currency paid in (NATIVE = the gas coin). */
  currencyIn: Address;
  currencyOut: Address;
  /** Unix seconds the coin's anti-sniper window ends; a buy before then can pay a far higher fee. */
  sniperWindowEndsAt: number;
  sniperWindowOpen: boolean;
}

export interface BuiltTrade extends TradeQuote {
  tx: UnsignedTx;
  /** Approvals to send first (ERC-20 input): empty when the allowance is already there or unknown (no `from`). */
  approvals: UnsignedTx[];
}

export interface TradeInput {
  token: Address;
  /** Exact input: the native coin (or pair token) for a buy, the coin for a sell, in smallest units. */
  amountIn: bigint;
  /** The wallet that sends and receives. */
  from: Address;
  /** Default 100 (1%). */
  slippageBps?: number;
  /** Seconds from now the swap stays valid. Default 300. */
  deadlineSec?: number;
}

export interface CoinInfo {
  token: Address;
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: bigint;
  launchType: LaunchTypeId;
  launchTypeIndex: number;
  creator: Address;
  quote: Address;
  beneficiary: Address;
  ref: Hex;
  pot: { owed: bigint; paid: bigint; nonce: bigint };
  progress: { sqrtPriceX96: bigint; quoteRaised: bigint; tokensSold: bigint; graduated: boolean };
  destination: { chainId: bigint; recipient: Hex } | null;
  sniperWindowEndsAt: number;
}

export interface AccountWaiting {
  account: Hex;
  link: { wallet: Address; activeAt: number; live: boolean } | null;
  /** Per currency: what the escrow holds for the account and what it has paid out. Person coins not settled yet add their `coinOwed`. */
  balances: { currency: Address; symbol: string; balance: bigint; paid: bigint }[];
  /** Person coins named in `tokens` whose ref is this account: their pot still in the vault. */
  unsettled: { token: Address; owed: bigint }[];
}

const BPS = 10_000n;
const toBps = (v: number | undefined, dflt: number) => {
  const b = v ?? dflt;
  if (!Number.isInteger(b) || b < 0 || b > 5000) fail("bad_slippage", "Slippage is a whole number of bps from 0 to 5000.");
  return BigInt(b);
};

const viemChain = (info: ChainInfo, d: AetherDeployment, rpcs: readonly string[]): Chain =>
  defineChain({
    id: d.chainId,
    name: info.name,
    nativeCurrency: { name: info.native, symbol: info.native, decimals: info.nativeDecimals },
    rpcUrls: { default: { http: [...rpcs] } },
    blockExplorers: { default: { name: info.name, url: info.explorer } },
    contracts: { multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" } },
  });

/**
 * The Aether client of one EVM chain. On a live chain (Elysium) everything works; on a chain whose contracts are not
 * deployed, reads of the contracts, launches and trades throw a ComingSoonError (or TradingOnlyError), and the market
 * data in `api` still works.
 */
export class AetherClient {
  readonly info: ChainInfo;
  readonly deployment: AetherDeployment;
  readonly chain: Chain;
  readonly public: PublicClient;
  readonly api: AetherApi;
  readonly wallet: WalletClient | undefined;

  constructor(info: ChainInfo, deployment: AetherDeployment, o: ClientOptions = {}) {
    this.info = info;
    this.deployment = deployment;
    const rpcs = o.rpcUrl ? (typeof o.rpcUrl === "string" ? [o.rpcUrl] : o.rpcUrl) : info.rpcs;
    this.chain = viemChain(info, deployment, rpcs);
    this.public =
      o.publicClient ??
      (createPublicClient({ chain: this.chain, transport: rpcs.length > 1 ? fallback(rpcs.map((u) => http(u, { timeout: 15_000 }))) : http(rpcs[0], { timeout: 15_000 }), batch: { multicall: true } }) as PublicClient);
    this.api = o.api instanceof AetherApi ? o.api : new AetherApi(o.api);
    this.wallet = o.wallet;
  }

  /** Whether Aether launches and trades work on this chain now. */
  get live(): boolean {
    return this.deployment.status === "live" && this.deployment.contracts != null && this.info.launch === "live";
  }

  /** The deployed contracts, or the chain's "coming soon" / "trading only" refusal. */
  contracts(what = "Launching"): AetherContracts {
    if (this.info.launch === "trading") throw new TradingOnlyError(this.info.name);
    if (!this.live || !this.deployment.contracts) throw new ComingSoonError(this.info.name, what);
    return this.deployment.contracts;
  }

  /** Quote tokens a launch can pair with besides the native coin. */
  pairs(): readonly Pair[] {
    return this.deployment.pairs;
  }

  // ---- launch ------------------------------------------------------------------------------------------------------

  /** The factory's config now: launch fee, targets, whether launches are paused, and the config version a launch must carry. */
  async launchConfig() {
    const c = this.contracts();
    const [config, configVersion] = await Promise.all([
      this.public.readContract({ address: c.factory, abi: v4.aetherFactoryAbi, functionName: "config" }),
      this.public.readContract({ address: c.factory, abi: v4.aetherFactoryAbi, functionName: "configVersion" }),
    ]);
    return { ...config, configVersion };
  }

  /** A pair token's launch config (listed, decimals, targets in its own units). */
  async pairConfig(quote: Address) {
    const c = this.contracts();
    return this.public.readContract({ address: c.factory, abi: v4.aetherFactoryAbi, functionName: "quoteConfig", args: [getAddress(quote)] });
  }

  /** Whether the factory lists this wallet as a cause. */
  async isCause(wallet: Address): Promise<boolean> {
    const c = this.contracts();
    return this.public.readContract({ address: c.factory, abi: v4.aetherFactoryAbi, functionName: "isCause", args: [getAddress(wallet)] });
  }

  /** What a launch costs now and what its first buy gets. */
  async quoteLaunch(o: { firstBuy?: bigint; taxBps?: number; quote?: Address } = {}): Promise<LaunchQuote> {
    const c = this.contracts();
    const taxBps = checkTax(o.taxBps);
    const cfg = await this.launchConfig();
    const onPair = !!o.quote && !isAddressEqual(o.quote, NATIVE);
    const firstBuy = o.firstBuy ?? 0n;
    if (firstBuy < 0n) fail("bad_amount", "A first buy is not negative.");
    if (onPair && firstBuy > 0n) fail("pair_first_buy", "A first buy is native-pair only in this SDK; launch on the pair without one and buy after.");
    let target = cfg.defaultTarget as bigint;
    if (onPair) {
      const q = await this.pairConfig(o.quote!);
      if (!q.listed) fail("pair_off", "The factory does not list that pair for launches yet (quoteConfig.listed is false).");
      target = q.defaultTarget;
    }
    let tokensOut = 0n;
    let quoteUsed = 0n;
    if (firstBuy > 0n) {
      [tokensOut, quoteUsed] = await this.public.readContract({ address: c.locker, abi: v4.aetherLockerAbi, functionName: "quoteLaunchBuy", args: [target, taxBps, firstBuy] });
    }
    const overCap = firstBuy > 0n && quoteUsed * 1000n < firstBuy * 999n;
    return { launchFee: cfg.launchFee, target, configVersion: cfg.configVersion, firstBuy, tokensOut, quoteUsed, overCap, value: cfg.launchFee + firstBuy, launchesPaused: cfg.launchesPaused };
  }

  /**
   * Builds a launch as an unsigned transaction: fresh config, the type's terms checked, the first buy quoted with a
   * minimum. `from` is only used for chain-side checks; the transaction itself can be sent by any wallet.
   */
  async buildLaunch(input: LaunchInput): Promise<BuiltLaunch> {
    const c = this.contracts();
    const type = input.type ?? "creator";
    const quote = input.quote ? getAddress(input.quote) : NATIVE;
    const onPair = !isAddressEqual(quote, NATIVE);
    if (onPair && !this.deployment.pairs.some((p) => isAddressEqual(p.token, quote))) fail("pair_off", "That token is not a pair on this chain (see pairs()).");
    const terms = launchTerms(this.deployment.chainId, { ...input, type }, quote);
    if (type === "cause" && !(await this.isCause(terms.beneficiary))) fail("cause_not_listed", "The factory does not list that wallet as a cause.");
    if (type === "fork") {
      const vault = { address: c.feeVault, abi: v4.aetherFeeVaultAbi } as const;
      const [parentCreator, parentQuote] = await Promise.all([
        this.public.readContract({ ...vault, functionName: "creatorOf", args: [terms.beneficiary] }).catch(() => NATIVE),
        this.public.readContract({ ...vault, functionName: "quoteOf", args: [terms.beneficiary] }).catch(() => NATIVE),
      ]);
      if (isAddressEqual(parentCreator, NATIVE)) fail("bad_parent", "The parent is not an Aether coin on this chain.");
      if (!isAddressEqual(parentQuote, quote)) fail("bad_parent", "The parent coin trades on another pair: a fork launches on its parent's pair.");
    }
    const name = input.name.trim();
    const symbol = input.symbol.trim();
    if (!name || !symbol) fail("bad_coin", "A coin needs a name and a symbol.");
    const q = await this.quoteLaunch({ firstBuy: input.firstBuy, taxBps: input.taxBps, quote });
    if (q.launchesPaused) fail("launches_paused", "New launches are paused on this chain.");
    if (q.overCap) fail("first_buy_over_cap", `A first buy stops at 5% of supply: at most ${q.quoteUsed} wei here.`, { maxWei: q.quoteUsed.toString() });
    const slip = toBps(input.slippageBps, 100);
    const s = input.socials ?? {};
    const call: LaunchCall = {
      name,
      symbol,
      logo: input.logo ?? "",
      description: input.description ?? "",
      socials: { twitter: s.twitter ?? "", telegram: s.telegram ?? "", discord: s.discord ?? "", website: s.website ?? "", farcaster: s.farcaster ?? "" },
      taxBps: checkTax(input.taxBps),
      quote,
      target: q.target,
      minTokensOut: (q.tokensOut * (BPS - slip)) / BPS,
      configVersion: q.configVersion,
      launchType: type,
      team: terms.team,
      beneficiary: terms.beneficiary,
      ref: terms.ref,
      destChainId: terms.destChainId,
      destRecipient: terms.destRecipient,
      ...(input.creator ? { creator: getAddress(input.creator) } : {}),
    };
    return {
      tx: { chainId: this.deployment.chainId, to: c.factory, data: encodeLaunch(call), value: q.value },
      call,
      launchFee: q.launchFee,
      firstBuy: q.firstBuy,
      estTokens: q.tokensOut,
      ...(terms.refKey ? { refKey: terms.refKey } : {}),
    };
  }

  /**
   * Runs a transaction as eth_call from `from` (nothing is sent). `fund` puts a large balance on `from` for the call only
   * (a state override), so an empty wallet can check that a launch or a buy would go through. Returns the raw result.
   */
  async simulate(tx: UnsignedTx, from: Address, o: { fund?: boolean } = {}): Promise<Hex> {
    const r = await this.public.call({
      account: getAddress(from),
      to: tx.to,
      data: tx.data,
      value: tx.value,
      ...(o.fund ? { stateOverride: [{ address: getAddress(from), balance: tx.value + 10n ** 24n }] } : {}),
    });
    return r.data ?? "0x";
  }

  /** The token address a launch would create, by simulating it from `from`. */
  async simulateLaunch(built: BuiltLaunch, from: Address, o: { fund?: boolean } = {}): Promise<Address> {
    const data = await this.simulate(built.tx, from, o);
    if (data.length < 66) fail("simulation_empty", "The launch simulation returned nothing.");
    return getAddress(`0x${data.slice(26, 66)}`);
  }

  /** Builds, sends and waits for a launch with the wallet client. Returns the hash and the new coin's address. */
  async launch(input: LaunchInput): Promise<{ hash: Hex; token: Address | null; built: BuiltLaunch }> {
    const built = await this.buildLaunch(input);
    const hash = await this.send(built.tx);
    const receipt = await this.public.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") fail("reverted", "The launch reverted.", { hash });
    const logs = parseEventLogs({ abi: v4.aetherFactoryAbi, eventName: "Launched", logs: receipt.logs });
    return { hash, token: logs[0]?.args.token ?? null, built };
  }

  // ---- coins -------------------------------------------------------------------------------------------------------

  /** Everything the contracts say about an Aether coin. Throws `not_aether_coin` for other tokens. */
  async coin(token: Address): Promise<CoinInfo> {
    const c = this.contracts("Reading Aether coins");
    const t = getAddress(token);
    const vault = { address: c.feeVault, abi: v4.aetherFeeVaultAbi } as const;
    const typeIndex = await this.public.readContract({ ...vault, functionName: "launchTypeOf", args: [t] }).catch(() => null);
    const creator = await this.public.readContract({ ...vault, functionName: "creatorOf", args: [t] }).catch(() => null);
    if (typeIndex == null || !creator || isAddressEqual(creator, NATIVE)) fail("not_aether_coin", "That token is not an Aether coin on this chain.");
    const [name, symbol, decimals, totalSupply, quote, beneficiary, ref, pot, progress, sniperEnd] = await Promise.all([
      this.public.readContract({ address: t, abi: erc20Abi, functionName: "name" }),
      this.public.readContract({ address: t, abi: erc20Abi, functionName: "symbol" }),
      this.public.readContract({ address: t, abi: erc20Abi, functionName: "decimals" }),
      this.public.readContract({ address: t, abi: erc20Abi, functionName: "totalSupply" }),
      this.public.readContract({ ...vault, functionName: "quoteOf", args: [t] }),
      this.public.readContract({ ...vault, functionName: "beneficiaryOf", args: [t] }),
      this.public.readContract({ ...vault, functionName: "refOf", args: [t] }),
      this.public.readContract({ ...vault, functionName: "potOf", args: [t] }),
      this.public.readContract({ address: c.locker, abi: v4.aetherLockerAbi, functionName: "progress", args: [t] }),
      this.public.readContract({ address: c.hook, abi: v4.aetherHookAbi, functionName: "sniperWindowEnd", args: [t] }),
    ]);
    const type = LAUNCH_TYPES[typeIndex!];
    let destination: CoinInfo["destination"] = null;
    if (type?.id === "crosschain") {
      const [chainId, recipient] = await this.public.readContract({ address: c.factory, abi: v4.aetherFactoryAbi, functionName: "destinationOf", args: [t] });
      destination = { chainId, recipient };
    }
    return {
      token: t,
      name,
      symbol,
      decimals,
      totalSupply,
      launchType: type?.id ?? ("creator" as LaunchTypeId),
      launchTypeIndex: typeIndex!,
      creator: creator!,
      quote,
      beneficiary,
      ref,
      pot: { owed: pot[1], paid: pot[2], nonce: pot[3] },
      progress: { sqrtPriceX96: progress[0], quoteRaised: progress[1], tokensSold: progress[2], graduated: progress[3] },
      destination,
      sniperWindowEndsAt: Number(sniperEnd),
    };
  }

  /** The coin's pool key (from the locker). */
  async poolKey(token: Address): Promise<PoolKey> {
    const c = this.contracts("Trading through the Aether router");
    const key = await this.public.readContract({ address: c.locker, abi: v4.aetherLockerAbi, functionName: "poolKey", args: [getAddress(token)] });
    if (isAddressEqual(key.hooks, NATIVE)) fail("not_aether_coin", "That token has no Aether pool on this chain.");
    return key as PoolKey;
  }

  // ---- trading -----------------------------------------------------------------------------------------------------

  /** What the pool pays now for an exact input, from the DEX's quoter (tax and any anti-sniper fee included). */
  async quoteTrade(side: "buy" | "sell", token: Address, amountIn: bigint, slippageBps = 100): Promise<TradeQuote> {
    const c = this.contracts("Trading through the Aether router");
    if (!this.deployment.quoter) fail("no_quoter", `No quoter is known on ${this.info.name}.`);
    if (amountIn <= 0n) fail("bad_amount", "The amount must be above zero.");
    const t = getAddress(token);
    const key = await this.poolKey(t);
    const tokenIs0 = isAddressEqual(key.currency0, t);
    const other = tokenIs0 ? key.currency1 : key.currency0;
    // a buy pays the pair currency in; a sell pays the coin in
    const zeroForOne = side === "buy" ? !tokenIs0 : tokenIs0;
    const abi = this.deployment.build === "infinity" ? infinityQuoterAbi : v4QuoterAbi;
    const [{ result }, sniperEnd] = await Promise.all([
      this.public.simulateContract({ address: this.deployment.quoter!, abi, functionName: "quoteExactInputSingle", args: [{ poolKey: key, zeroForOne, exactAmount: amountIn, hookData: "0x" }] } as never) as Promise<{ result: readonly [bigint, bigint] }>,
      this.public.readContract({ address: c.hook, abi: v4.aetherHookAbi, functionName: "sniperWindowEnd", args: [t] }),
    ]);
    const expectedOut = result[0];
    const slip = toBps(slippageBps, 100);
    const now = Math.floor(Date.now() / 1000);
    return {
      token: t,
      side,
      key,
      amountIn,
      expectedOut,
      minOut: (expectedOut * (BPS - slip)) / BPS,
      currencyIn: side === "buy" ? other : t,
      currencyOut: side === "buy" ? t : other,
      sniperWindowEndsAt: Number(sniperEnd),
      sniperWindowOpen: Number(sniperEnd) > now,
    };
  }

  quoteBuy(token: Address, amountIn: bigint, slippageBps?: number) {
    return this.quoteTrade("buy", token, amountIn, slippageBps);
  }

  quoteSell(token: Address, tokensIn: bigint, slippageBps?: number) {
    return this.quoteTrade("sell", token, tokensIn, slippageBps);
  }

  /** A buy or sell through the Aether router as an unsigned transaction, plus any approval to send first. */
  async buildTrade(side: "buy" | "sell", p: TradeInput): Promise<BuiltTrade> {
    const c = this.contracts("Trading through the Aether router");
    const from = getAddress(p.from);
    const q = await this.quoteTrade(side, p.token, p.amountIn, p.slippageBps);
    if (q.minOut <= 0n) fail("too_small", "That amount gets nothing out of the pool.");
    const zeroForOne = isAddressEqual(q.key.currency0, q.currencyIn);
    const deadline = BigInt(Math.floor(Date.now() / 1000) + (p.deadlineSec ?? 300));
    const data = encodeSwap(this.deployment.build, { key: q.key, zeroForOne, amount: p.amountIn, limit: q.minOut, recipient: from, deadline });
    const nativeIn = isAddressEqual(q.currencyIn, NATIVE);
    const approvals: UnsignedTx[] = [];
    if (!nativeIn) {
      const allowance = await this.public.readContract({ address: q.currencyIn, abi: erc20Abi, functionName: "allowance", args: [from, c.router] });
      if (allowance < p.amountIn) approvals.push(this.buildApprove(q.currencyIn, c.router, p.amountIn));
    }
    return { ...q, tx: { chainId: this.deployment.chainId, to: c.router, data, value: nativeIn ? p.amountIn : 0n }, approvals };
  }

  buildBuy(p: TradeInput) {
    return this.buildTrade("buy", p);
  }

  buildSell(p: TradeInput) {
    return this.buildTrade("sell", p);
  }

  /** An ERC-20 approval as an unsigned transaction. */
  buildApprove(token: Address, spender: Address, amount: bigint): UnsignedTx {
    return { chainId: this.deployment.chainId, to: getAddress(token), data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [getAddress(spender), amount] }), value: 0n };
  }

  /** Builds and sends a buy (approval first when needed) with the wallet client. */
  async buy(p: Omit<TradeInput, "from"> & { from?: Address }) {
    return this.#trade("buy", p);
  }

  async sell(p: Omit<TradeInput, "from"> & { from?: Address }) {
    return this.#trade("sell", p);
  }

  async #trade(side: "buy" | "sell", p: Omit<TradeInput, "from"> & { from?: Address }) {
    const from = p.from ?? this.#account();
    const built = await this.buildTrade(side, { ...p, from });
    for (const a of built.approvals) await this.public.waitForTransactionReceipt({ hash: await this.send(a) });
    const hash = await this.send(built.tx);
    const receipt = await this.public.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") fail("reverted", "The trade reverted.", { hash });
    return { hash, built };
  }

  // ---- fees --------------------------------------------------------------------------------------------------------

  /** What a wallet can claim of a coin's fees now (creator, team member, treasury...). */
  async claimable(token: Address, wallet: Address): Promise<bigint> {
    const c = this.contracts("Fee claims");
    return this.public.readContract({ address: c.feeVault, abi: v4.aetherFeeVaultAbi, functionName: "claimable", args: [getAddress(token), getAddress(wallet)] });
  }

  /** A Cashback coin's credit for a trader. */
  async cashbackOf(token: Address, trader: Address): Promise<bigint> {
    const c = this.contracts("Fee claims");
    return this.public.readContract({ address: c.feeVault, abi: v4.aetherFeeVaultAbi, functionName: "cashbackOf", args: [getAddress(token), getAddress(trader)] });
  }

  /** The fee vault's books of a coin. */
  async feeBooks(token: Address) {
    const c = this.contracts("Fee claims");
    const t = getAddress(token);
    const vault = { address: c.feeVault, abi: v4.aetherFeeVaultAbi } as const;
    const [b, coinOwed, creatorOwed] = await Promise.all([
      this.public.readContract({ ...vault, functionName: "balances", args: [t] }),
      this.public.readContract({ ...vault, functionName: "coinOwed", args: [t] }),
      this.public.readContract({ ...vault, functionName: "creatorOwed", args: [t] }),
    ]);
    return { coinUnpaid: b[0], creatorUnpaid: b[1], directPaidOut: b[3], potPaidOut: b[4], coinOwed, creatorOwed };
  }

  /** Claim the creator's fees (or, with `amount` and `to`, part of them to another wallet). */
  buildClaimCreator(token: Address, o: { amount?: bigint; to?: Address } = {}): UnsignedTx {
    const c = this.contracts("Fee claims");
    const data =
      o.amount != null && o.to
        ? encodeFunctionData({ abi: v4.aetherFeeVaultAbi, functionName: "claimCreatorAmount", args: [getAddress(token), o.amount, getAddress(o.to)] })
        : encodeFunctionData({ abi: v4.aetherFeeVaultAbi, functionName: "claimCreator", args: [getAddress(token)] });
    return { chainId: this.deployment.chainId, to: c.feeVault, data, value: 0n };
  }

  /** Claim a Cashback coin's credit. */
  buildClaimCashback(token: Address): UnsignedTx {
    const c = this.contracts("Fee claims");
    return { chainId: this.deployment.chainId, to: c.feeVault, data: encodeFunctionData({ abi: v4.aetherFeeVaultAbi, functionName: "claimCashback", args: [getAddress(token)] }), value: 0n };
  }

  /** Push a Treasury or Cause coin's balance to its fixed wallet (anyone may). */
  buildPayBeneficiary(token: Address): UnsignedTx {
    const c = this.contracts("Fee claims");
    return { chainId: this.deployment.chainId, to: c.feeVault, data: encodeFunctionData({ abi: v4.aetherFeeVaultAbi, functionName: "payBeneficiary", args: [getAddress(token)] }), value: 0n };
  }

  async claimCreator(token: Address, o: { amount?: bigint; to?: Address } = {}): Promise<Hex> {
    return this.send(this.buildClaimCreator(token, o));
  }

  // ---- X / GitHub account escrow -----------------------------------------------------------------------------------

  /**
   * What waits in the escrow for an X or GitHub account (by its permanent numeric user id, or the account hash), in
   * the native coin and every pair. Pass Person coins in `tokens` to add what each still holds in the vault.
   */
  async accountWaiting(who: { provider: AccountProvider; providerUserId: string } | Hex, o: { tokens?: readonly Address[] } = {}): Promise<AccountWaiting> {
    const c = this.contracts("The account escrow");
    const account = typeof who === "string" ? who : accountHash(who.provider, who.providerUserId);
    const esc = { address: c.escrow, abi: v4.aetherEscrowAbi } as const;
    const currencies: { currency: Address; symbol: string }[] = [{ currency: NATIVE, symbol: this.info.native }, ...this.deployment.pairs.map((p) => ({ currency: p.token, symbol: p.symbol }))];
    const [link, rows, unsettled] = await Promise.all([
      this.public.readContract({ ...esc, functionName: "linkOf", args: [account] }),
      Promise.all(
        currencies.map(async (x) => {
          const [balance, paid] = await Promise.all([
            this.public.readContract({ ...esc, functionName: "accountBalance", args: [account, x.currency] }),
            this.public.readContract({ ...esc, functionName: "accountPaid", args: [account, x.currency] }),
          ]);
          return { ...x, balance, paid };
        }),
      ),
      Promise.all(
        (o.tokens ?? []).map(async (token) => {
          const t = getAddress(token);
          const [ref, owed] = await Promise.all([
            this.public.readContract({ address: c.feeVault, abi: v4.aetherFeeVaultAbi, functionName: "refOf", args: [t] }),
            this.public.readContract({ address: c.feeVault, abi: v4.aetherFeeVaultAbi, functionName: "coinOwed", args: [t] }),
          ]);
          return { token: t, owed, mine: ref.toLowerCase() === account.toLowerCase() };
        }),
      ),
    ]);
    const [wallet, activeAt, live] = link;
    return {
      account,
      link: isAddressEqual(wallet, NATIVE) ? null : { wallet, activeAt: Number(activeAt), live },
      balances: rows,
      unsettled: unsettled.filter((u) => u.mine && u.owed > 0n).map(({ token, owed }) => ({ token, owed })),
    };
  }

  /** The linked wallet claims what waits for its account in one currency (NATIVE by default), paid to `to`. */
  buildClaimAccount(account: Hex, o: { to: Address; currency?: Address }): UnsignedTx {
    const c = this.contracts("The account escrow");
    return { chainId: this.deployment.chainId, to: c.escrow, data: encodeFunctionData({ abi: v4.aetherEscrowAbi, functionName: "claimAccount", args: [account, o.currency ?? NATIVE, getAddress(o.to)] }), value: 0n };
  }

  /** Anyone pushes what waits for a linked account to its wallet. */
  buildPayAccount(account: Hex, currency: Address = NATIVE): UnsignedTx {
    const c = this.contracts("The account escrow");
    return { chainId: this.deployment.chainId, to: c.escrow, data: encodeFunctionData({ abi: v4.aetherEscrowAbi, functionName: "payAccount", args: [account, currency] }), value: 0n };
  }

  /** Anyone moves a Person coin's pot from the vault to its account's escrow balance. */
  buildSettlePerson(token: Address): UnsignedTx {
    const c = this.contracts("The account escrow");
    return { chainId: this.deployment.chainId, to: c.escrow, data: encodeFunctionData({ abi: v4.aetherEscrowAbi, functionName: "settlePerson", args: [getAddress(token)] }), value: 0n };
  }

  // ---- sending -----------------------------------------------------------------------------------------------------

  #account(): Address {
    const a = this.wallet?.account?.address;
    if (!a) fail("no_wallet", "Pass a viem wallet client with an account to send transactions, or use the build* methods.");
    return a!;
  }

  /** Sends an unsigned transaction with the wallet client. */
  async send(tx: UnsignedTx): Promise<Hex> {
    if (!this.wallet?.account) fail("no_wallet", "Pass a viem wallet client with an account to send transactions, or use the build* methods.");
    if (tx.chainId !== this.deployment.chainId) fail("wrong_chain", `That transaction is for chain ${tx.chainId}, not ${this.info.name}.`);
    return this.wallet!.sendTransaction({ account: this.wallet!.account!, chain: this.chain, to: tx.to, data: tx.data, value: tx.value });
  }
}

function checkTax(taxBps: number | undefined): number {
  const t = taxBps ?? DEFAULT_TAX_BPS;
  if (!(FEE_TIERS_BPS as readonly number[]).includes(t)) throw new AetherError("bad_tax", `Pick a tax tier: ${FEE_TIERS_BPS.join(", ")} bps.`);
  return t;
}
