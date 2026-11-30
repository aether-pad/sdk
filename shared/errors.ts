/** Every error the SDK throws on purpose is an AetherError with a stable `code`. */
export class AetherError extends Error {
  readonly code: string;
  readonly details?: Record<string, unknown>;
  constructor(code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "AetherError";
    this.code = code;
    if (details) this.details = details;
  }
}

/** The chain has no live Aether contracts yet: launches and trades through the Aether router are refused. */
export class ComingSoonError extends AetherError {
  constructor(chainName: string, what = "Launching") {
    super("coming_soon", `${what} on ${chainName} is coming soon: the Aether contracts are not live there yet. Elysium is live today.`);
    this.name = "ComingSoonError";
  }
}

/** The chain is market data and trading through other venues only: Aether launches are not planned there. */
export class TradingOnlyError extends AetherError {
  constructor(chainName: string) {
    super("trading_only", `${chainName} is trading only on Aether: there are no Aether launches there.`);
    this.name = "TradingOnlyError";
  }
}

export const fail = (code: string, message: string, details?: Record<string, unknown>): never => {
  throw new AetherError(code, message, details);
};
