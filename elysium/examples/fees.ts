// A coin's fees and what waits for an X or GitHub account, on Elysium. Read only.
// Run: npx tsx elysium/examples/fees.ts [token] [x|github] [handle]
import { formatEther, type Address } from "viem";

import { createClient } from "../index.js";

const aether = createClient();
const token = (process.argv[2] ?? "0x96aB8b37d1f9FA75dd1289E14B6783b3CFfD4979") as Address;
const coin = await aether.coin(token);
console.log(`${coin.symbol}: ${coin.launchType} coin by ${coin.creator}`);
console.log("Creator can claim:", formatEther(await aether.claimable(token, coin.creator)), "HYPE");
console.log("Claim transaction:", aether.buildClaimCreator(token));

const provider = process.argv[3] as "x" | "github" | undefined;
const handle = process.argv[4];
if (provider && handle) {
  const who = await aether.api.account(provider, handle);
  const waiting = await aether.accountWaiting({ provider, providerUserId: who.providerUserId });
  console.log(`${provider}:${who.handle}`, waiting.link ?? "not linked yet", waiting.balances.map((b) => `${formatEther(b.balance)} ${b.symbol}`));
}
