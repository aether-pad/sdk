// Build an Aether launch on Elysium. Prints the unsigned transaction and simulates it (eth_call): nothing is sent.
// To really launch, set AETHER_PRIVATE_KEY (a wallet you control, funded with HYPE) and pass --send.
// Run: npx tsx elysium/examples/launch.ts [creator|crosschain|team|...] [--send]
import { createWalletClient, http, parseEther, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

import { isLaunchTypeId, type LaunchInput } from "../../shared/index.js";
import { chain, createClient } from "../index.js";

const type = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "creator";
if (!isLaunchTypeId(type)) throw new Error(`Unknown launch type ${type}`);
const key = process.env.AETHER_PRIVATE_KEY as Hex | undefined;
const account = key ? privateKeyToAccount(key) : undefined;
const wallet = account ? createWalletClient({ account, transport: http(chain.rpcs[0]) }) : undefined;
const aether = createClient({ wallet });
const from = account?.address ?? "0x00000000000000000000000000000000000A37e5";

const input: LaunchInput = {
  name: "My Coin",
  symbol: "MINE",
  description: "Launched with the Aether SDK.",
  socials: { website: "https://aether-app.xyz" },
  type,
  firstBuy: parseEther("0.001"),
  // only the field the type needs is read:
  team: [{ wallet: from, bps: 5000 }, { wallet: "0x000000000000000000000000000000000000dEaD", bps: 5000 }],
  treasury: from,
  parent: "0x96aB8b37d1f9FA75dd1289E14B6783b3CFfD4979",
  repo: "aether-pad/sdk",
  destination: { chain: "base", address: from },
};

const built = await aether.buildLaunch(input);
console.log({ to: built.tx.to, value: built.tx.value, bytes: (built.tx.data.length - 2) / 2, estTokens: built.estTokens });
console.log("The coin would be at", await aether.simulateLaunch(built, from, { fund: !account }));

if (process.argv.includes("--send")) {
  if (!wallet) throw new Error("Set AETHER_PRIVATE_KEY to send.");
  const { hash, token } = await aether.launch(input);
  console.log("Launched", token, `${chain.explorer}/tx/${hash}`);
}
