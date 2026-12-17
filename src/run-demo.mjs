// Headless demo: runs the full TrailOps shift in the terminal and prints
// the live agent trace. Usage: node src/run-demo.mjs
import { TrailOps } from "./engine.js";
import { WORK_ITEMS, KNOWLEDGE_BASE } from "./seed.js";

const ops = new TrailOps({
  items: WORK_ITEMS,
  kb: KNOWLEDGE_BASE,
  onEvent(ev) {
    if (ev.type === "ledger") {
      const e = ev.entry;
      console.log(`#${String(e.seq).padStart(3, "0")} [${e.itemId}] ${e.actor} :: ${e.action} — ${e.detail}  (hash ${e.hash})`);
    }
  },
});

const { summary } = ops.runAll();
console.log("\n=== SHIFT SUMMARY ===");
console.log(JSON.stringify(summary, null, 2));
