// Quote and build a buy of an Aether coin on Elysium. Nothing is sent unless AETHER_PRIVATE_KEY is set and --send is passed.
// Run: npx tsx elysium/examples/trade.ts [token] [--send]
import { createWalletClient, formatEther, http, parseEther, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

import { chain, createClient } from "../index.js";

const arg = process.argv[2];
const token = (arg && !arg.startsWith("--") ? arg : "0x96aB8b37d1f9FA75dd1289E14B6783b3CFfD4979") as Address;
const key = process.env.AETHER_PRIVATE_KEY as Hex | undefined;
const account = key ? privateKeyToAccount(key) : undefined;
const aether = createClient({ wallet: account ? createWalletClient({ account, transport: http(chain.rpcs[0]) }) : undefined });
const from = account?.address ?? "0x00000000000000000000000000000000000A37e5";

const buy = await aether.buildBuy({ token, amountIn: parseEther("0.001"), from, slippageBps: 200 });
console.log(`0.001 HYPE buys about ${formatEther(buy.expectedOut)} (at least ${formatEther(buy.minOut)})`);
if (buy.sniperWindowOpen) console.log("The anti-sniper window is still open: the fee is much higher until", new Date(buy.sniperWindowEndsAt * 1000));
console.log("Unsigned buy:", buy.tx);

if (process.argv.includes("--send")) {
  const { hash } = await aether.buy({ token, amountIn: parseEther("0.001"), slippageBps: 200 });
  console.log("Bought:", `${chain.explorer}/tx/${hash}`);
}
