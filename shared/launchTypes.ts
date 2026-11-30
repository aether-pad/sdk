/**
 * The 16 launch types of the Aether contracts. `index` is the contract's LaunchType enum value: new types are
 * appended, none ever moves. The same catalogue serves every EVM chain; Elysium is the first one live.
 */

export const LAUNCH_TYPE_IDS = [
  "creator",
  "team",
  "treasury",
  "holders",
  "buyback",
  "burn",
  "liquidity",
  "cashback",
  "top10",
  "cause",
  "person",
  "repo",
  "fork",
  "bagwork",
  "jackpot",
  "crosschain",
] as const;

export type LaunchTypeId = (typeof LAUNCH_TYPE_IDS)[number];

/** The trade tax tiers a launch picks from, in bps (locked at launch). 125 is the default. */
export const FEE_TIERS_BPS = [125, 225, 325, 425, 575] as const;
export type FeeTierBps = (typeof FEE_TIERS_BPS)[number];
export const DEFAULT_TAX_BPS: FeeTierBps = 125;

/** A team: 2 to 10 wallets whose shares (bps) add up to 10 000. */
export const TEAM_RULES = { min: 2, max: 10, totalBps: 10_000 } as const;

/** What a launch of the type needs beyond the coin itself (the field names of `LaunchInput`). */
export type LaunchField = "team" | "treasury" | "cause" | "person" | "repo" | "parent" | "destination";

export interface LaunchType {
  id: LaunchTypeId;
  /** The contract's LaunchType enum value. */
  index: number;
  name: string;
  short: string;
  /** Where the fee goes, who gets paid and when, in plain words. */
  explain: string;
  /** "direct": the fee vault pays the wallets itself. "pot": the vault keeps a pot that is paid out by the type's rule. */
  payout: "direct" | "pot";
  fields: readonly LaunchField[];
}

export const LAUNCH_TYPES: readonly LaunchType[] = [
  {
    id: "creator", index: 0, name: "Creator", payout: "direct", fields: [],
    short: "The coin's share of every trade fee goes to your wallet.",
    explain: "The coin's share of every trade fee builds up for the wallet that creates it. You claim it whenever you like, in the coin's pair. Nobody else is paid from it.",
  },
  {
    id: "team", index: 1, name: "Team split", payout: "direct", fields: ["team"],
    short: "2 to 10 wallets share the fees at set percentages.",
    explain: "The coin's share of every trade fee is split between 2 and 10 wallets at the shares you set, which must add up to 100%. The fee vault pays each wallet its part directly. The split is fixed at launch.",
  },
  {
    id: "treasury", index: 2, name: "Treasury", payout: "direct", fields: ["treasury"],
    short: "One treasury wallet you name, a multisig if you like.",
    explain: "The coin's share of every trade fee goes to one treasury wallet you name at launch. It can be a multisig. Anyone can push the balance to that wallet; nobody can send it anywhere else.",
  },
  {
    id: "holders", index: 3, name: "Holders", payout: "pot", fields: [],
    short: "Fees are shared by everyone holding the coin.",
    explain: "The coin's share of every trade fee fills a pot that is paid out to all real holders, in proportion to what they hold. Pools, the burn address and contracts are left out.",
  },
  {
    id: "buyback", index: 4, name: "Buyback & burn", payout: "pot", fields: [],
    short: "Fees buy the coin back and burn it.",
    explain: "The coin's share of every trade fee fills a pot. The pot is spent buying the coin on the market, and those coins are burned on chain.",
  },
  {
    id: "burn", index: 5, name: "Auto-burn", payout: "direct", fields: [],
    short: "The coin's fee buys the coin and burns it, in every trade.",
    explain: "The coin's share of every trade fee never waits anywhere: in the same trade it buys the coin from its own pool and burns what it bought.",
  },
  {
    id: "liquidity", index: 6, name: "Liquidity", payout: "pot", fields: [],
    short: "Fees deepen the coin's liquidity.",
    explain: "The coin's share of every trade fee fills a pot. After the coin graduates, the pot is added to the coin's liquidity; before that, it buys the coin and burns it.",
  },
  {
    id: "cashback", index: 7, name: "Cashback", payout: "pot", fields: [],
    short: "No creator fee: traders get it back.",
    explain: "There is no creator fee. The coin's share of every trade fee is credited back to the traders, in proportion to how much they traded, and each trader claims their own cashback.",
  },
  {
    id: "top10", index: 8, name: "Top 10 holders", payout: "pot", fields: [],
    short: "The 10 largest holders share the fees.",
    explain: "The coin's share of every trade fee fills a pot that is paid to the 10 largest real holders, by how much each holds.",
  },
  {
    id: "cause", index: 9, name: "Cause", payout: "direct", fields: ["cause"],
    short: "Fees go to a listed cause.",
    explain: "The coin's share of every trade fee goes to one wallet from the factory's list of causes. Anyone can push the balance to that wallet, and every payout is public on chain.",
  },
  {
    id: "person", index: 10, name: "X or GitHub account", payout: "pot", fields: ["person"],
    short: "Fees wait for an X or GitHub account to claim them.",
    explain: "The coin's share of every trade fee is held in escrow for the X or GitHub account you name. It builds up until that account's owner signs in at aether-app.xyz; their wallet is then linked on chain and the balance is theirs to claim.",
  },
  {
    id: "repo", index: 11, name: "GitHub repo", payout: "pot", fields: ["repo"],
    short: "You and the GitHub repo's contributors share the fees.",
    explain: "Half of the coin's share of every trade fee is yours to claim. The other half fills a pot for the contributors of the GitHub repo you name, shared by their contributions.",
  },
  {
    id: "fork", index: 12, name: "Fork", payout: "pot", fields: ["parent"],
    short: "Part of the fees buys a parent coin and burns it.",
    explain: "Half of the coin's share of every trade fee is yours to claim. The other half buys the parent coin you name (an Aether coin on the same pair) and burns it.",
  },
  {
    id: "bagwork", index: 13, name: "Bag Work", payout: "pot", fields: [],
    short: "Fees pay the X accounts that post about it best.",
    explain: "The coin's share of every trade fee fills a pot. Each round, the X accounts whose posts about the coin did best are paid; a winner without a linked wallet waits on chain under their account.",
  },
  {
    id: "jackpot", index: 14, name: "Jackpot", payout: "pot", fields: [],
    short: "Each round one holder wins the whole pot.",
    explain: "The coin's share of every trade fee fills a pot. Each round one real holder wins all of it, picked at random and weighted by how much they hold.",
  },
  {
    id: "crosschain", index: 15, name: "Cross-chain", payout: "pot", fields: ["destination"],
    short: "The coin's fees are sent to an address on another chain.",
    explain: "The coin's share of every trade fee fills a pot for one address on another chain, named at launch and never changeable. The pot is bridged there when the bridge and gas cost no more than 3% of it; the creator can claim it on the launch chain instead at any time.",
  },
];

export const isLaunchTypeId = (v: unknown): v is LaunchTypeId => typeof v === "string" && (LAUNCH_TYPE_IDS as readonly string[]).includes(v);

/** The type with this id or enum index. */
export function launchType(idOrIndex: LaunchTypeId | number): LaunchType {
  const t = typeof idOrIndex === "number" ? LAUNCH_TYPES[idOrIndex] : LAUNCH_TYPES[LAUNCH_TYPE_IDS.indexOf(idOrIndex)];
  if (!t) throw new RangeError(`No launch type ${String(idOrIndex)}.`);
  return t;
}
