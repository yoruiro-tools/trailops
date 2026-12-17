// Append-only audit ledger with a hash chain.
// Every agent action, tool call, guardrail decision and outcome is appended
// as an entry whose checksum covers the previous entry's checksum, so any
// later edit to the trail breaks the chain and is detectable by verify().
// The checksum is FNV-1a (32-bit): small, synchronous, and identical in
// Node and in the browser, which keeps traces reproducible everywhere.

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

export class Ledger {
  constructor() {
    this.entries = [];
  }

  append({ itemId = "-", actor, action, detail = "" }) {
    const prev = this.entries.length ? this.entries[this.entries.length - 1].hash : "GENESIS";
    const seq = this.entries.length + 1;
    const ts = new Date().toISOString();
    const hash = fnv1a([seq, ts, itemId, actor, action, detail, prev].join("|"));
    const entry = { seq, ts, itemId, actor, action, detail, prev, hash };
    this.entries.push(entry);
    return entry;
  }

  verify() {
    let prev = "GENESIS";
    for (const e of this.entries) {
      const expect = fnv1a([e.seq, e.ts, e.itemId, e.actor, e.action, e.detail, prev].join("|"));
      if (expect !== e.hash || e.prev !== prev) return { ok: false, atSeq: e.seq };
      prev = e.hash;
    }
    return { ok: true, entries: this.entries.length };
  }

  forItem(itemId) {
    return this.entries.filter((e) => e.itemId === itemId);
  }
}
