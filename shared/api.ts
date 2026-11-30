import { DEFAULT_CHAIN, resolveChain, type ChainId } from "./chains.js";
import { AetherError } from "./errors.js";

/**
 * Aether's public HTTP API (the same one aether-app.xyz reads): market data on all 15 chains, the launch config, and
 * what waits for an X or GitHub account. Read only; nothing here needs a key. Answers are passed through as the API
 * gives them; image paths are made absolute.
 */

export const DEFAULT_API_URL = "https://aether-app.xyz";

export type TrendingWindow = "1m" | "5m" | "1h" | "6h" | "24h";

/** One coin in a market list. More fields may be present; these are the common ones. */
export interface MarketCoin {
  /** The coin's address (a mint on Solana). */
  mint: string;
  name: string;
  symbol: string;
  image: string | null;
  priceUsd: number | null;
  mcapUsd: number | null;
  liquidityUsd: number | null;
  volumeUsd: number | null;
  changePct: number | null;
  holders: number | null;
  createdAt: number | null;
  chain: string;
  launchpad?: string;
  [key: string]: unknown;
}

export interface TrendingAnswer {
  window: TrendingWindow;
  coins: MarketCoin[];
  ts: number;
  chain: string;
}

/** The Trenches lanes: new coins, coins close to graduating, and graduated ones. */
export interface LanesAnswer {
  fresh?: MarketCoin[];
  [lane: string]: unknown;
}

export interface ApiOptions {
  /** Defaults to https://aether-app.xyz. */
  baseUrl?: string;
  /** Request timeout in ms (default 15 000). */
  timeoutMs?: number;
  fetch?: typeof fetch;
}

export class AetherApi {
  readonly baseUrl: string;
  readonly #timeoutMs: number;
  readonly #fetch: typeof fetch;

  constructor(o: ApiOptions = {}) {
    this.baseUrl = (o.baseUrl ?? DEFAULT_API_URL).replace(/\/+$/, "");
    this.#timeoutMs = o.timeoutMs ?? 15_000;
    this.#fetch = o.fetch ?? globalThis.fetch;
  }

  async get<T = unknown>(path: string, query: Record<string, string | number | undefined> = {}): Promise<T> {
    const url = new URL(this.baseUrl + path);
    for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
    const res = await this.#fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(this.#timeoutMs) });
    const text = await res.text();
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      throw new AetherError("api_bad_answer", `The API answered ${res.status} with something that is not JSON.`);
    }
    if (!res.ok) {
      const b = body as { error?: { message?: string; code?: string } | string; message?: string } | null;
      const message = (typeof b?.error === "object" ? b.error?.message : b?.error) ?? b?.message ?? `HTTP ${res.status}`;
      throw new AetherError("api_error", String(message), { status: res.status, path });
    }
    return this.#absolute(body) as T;
  }

  /** Makes "/api/img/..." image paths absolute, so they can be shown anywhere. */
  #absolute(v: unknown): unknown {
    if (Array.isArray(v)) return v.map((x) => this.#absolute(x));
    if (v && typeof v === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v)) out[k] = (k === "image" || k === "logo") && typeof x === "string" && x.startsWith("/") ? this.baseUrl + x : this.#absolute(x);
      return out;
    }
    return v;
  }

  /** Trending coins on a chain (default Elysium), or "all" chains. */
  trending(o: { chain?: ChainId | "all"; window?: TrendingWindow; limit?: number } = {}): Promise<TrendingAnswer> {
    const chain = o.chain === "all" ? "all" : resolveChain(o.chain ?? DEFAULT_CHAIN).id;
    return this.get("/api/market/trending", { chain, window: o.window ?? "1h", limit: o.limit ?? 50 });
  }

  /** The Trenches page's lanes on a chain (default Elysium). */
  lanes(o: { chain?: ChainId } = {}): Promise<LanesAnswer> {
    return this.get("/api/market/lanes", { chain: resolveChain(o.chain ?? DEFAULT_CHAIN).id });
  }

  /** One coin: price, market cap, liquidity, holders, pool and more. */
  token(address: string, o: { chain?: ChainId } = {}): Promise<MarketCoin> {
    return this.get(`/api/market/token/${encodeURIComponent(address)}`, { chain: resolveChain(o.chain ?? DEFAULT_CHAIN).id });
  }

  /** The coin's top holders. */
  holders(address: string, o: { chain?: ChainId } = {}): Promise<unknown> {
    return this.get(`/api/market/token/${encodeURIComponent(address)}/holders`, { chain: resolveChain(o.chain ?? DEFAULT_CHAIN).id });
  }

  /** Price candles. `res` is 1s, 30s, 1m, 5m, 15m, 1h, 4h or 1d. */
  candles(address: string, o: { chain?: ChainId; res?: string; limit?: number; to?: number } = {}): Promise<unknown> {
    return this.get(`/api/market/token/${encodeURIComponent(address)}/candles`, { chain: resolveChain(o.chain ?? DEFAULT_CHAIN).id, res: o.res ?? "1m", limit: o.limit, to: o.to });
  }

  /** Search coins by name, symbol or address. */
  search(q: string, o: { chain?: ChainId | "all" } = {}): Promise<unknown> {
    const chain = o.chain === "all" ? "all" : resolveChain(o.chain ?? DEFAULT_CHAIN).id;
    return this.get("/api/market/search", { q, chain });
  }

  /** The launch config of every EVM chain: launch types, tax tiers, pairs, which chains are live and their contracts. */
  launchConfig(): Promise<Record<string, unknown>> {
    return this.get("/api/evm/config");
  }

  /** What waits for an X or GitHub account on every Aether chain, and the account's permanent user id. */
  account(provider: "x" | "github", handle: string): Promise<{ provider: string; handle: string; providerUserId: string; chains: unknown[]; [k: string]: unknown }> {
    return this.get(`/api/evm/accounts/${provider}/${encodeURIComponent(handle.replace(/^@/, ""))}`);
  }
}
