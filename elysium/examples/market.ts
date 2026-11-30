// Trending coins and the Trenches lanes on Elysium, from Aether's public API.
// Run: npx tsx elysium/examples/market.ts
// In your own project, import from "@aether-pad/sdk/elysium".
import { createClient } from "../index.js";

const aether = createClient();
const trending = await aether.api.trending({ window: "1h", limit: 5 });
for (const c of trending.coins) console.log(`${c.symbol.padEnd(10)} $${c.priceUsd}  mcap $${Math.round(c.mcapUsd ?? 0)}  ${c.mint}`);

const lanes = await aether.api.lanes();
console.log("Newest on the Trenches:", (lanes.fresh ?? []).slice(0, 3).map((c) => c.symbol));
