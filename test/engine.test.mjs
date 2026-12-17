import { test } from "node:test";
import assert from "node:assert/strict";
import { TrailOps } from "../src/engine.js";
import { Ledger } from "../src/ledger.js";
import { rankEvidence, findRejectionConflict } from "../src/evidence.js";
import { WORK_ITEMS, KNOWLEDGE_BASE } from "../src/seed.js";

function run() {
  return new TrailOps({ items: WORK_ITEMS, kb: KNOWLEDGE_BASE }).runAll();
}

test("full shift: every item reaches a terminal state, none silently dropped", () => {
  const { results, summary } = run();
  assert.equal(results.length, WORK_ITEMS.length);
  assert.equal(summary.done + summary.escalated + summary.failed, summary.total);
  assert.equal(summary.failed, 0);
});

test("guardrail P1 escalates production database access to a human", () => {
  const { results } = run();
  const acc = results.find((r) => r.item.id === "ACC-3091");
  assert.equal(acc.verdict, "escalated");
  assert.match(acc.reason, /human approval/i);
});

test("prior recorded rejection blocks the legacy endpoint change (P2)", () => {
  const { results } = run();
  const chg = results.find((r) => r.item.id === "CHG-2090");
  assert.equal(chg.verdict, "escalated");
  assert.match(chg.reason, /DEC-230/);
});

test("pre-approved fast paths execute end-to-end", () => {
  const { results } = run();
  for (const id of ["INC-1050", "CHG-2077", "ACC-3099"]) {
    assert.equal(results.find((r) => r.item.id === id).verdict, "done", id);
  }
});

test("flaky notification tool is retried and still delivers", () => {
  const { workspace } = run();
  assert.ok(workspace.outbox.length >= 5, "notifications delivered after retry");
  const retries = workspace.toolCalls.filter((c) => c.tool === "sendNotification").length;
  assert.ok(retries > workspace.outbox.length, "extra attempts prove retries happened");
});

test("audit ledger hash chain verifies after the run", () => {
  const { summary, ledger } = run();
  assert.equal(summary.ledgerValid, true);
  assert.deepEqual(ledger.verify(), { ok: true, entries: ledger.entries.length });
});

test("ledger tampering is detected", () => {
  const ledger = new Ledger();
  ledger.append({ actor: "Triage", action: "classified", detail: "a" });
  ledger.append({ actor: "Critic", action: "verdict.approved", detail: "b" });
  ledger.entries[0].detail = "edited after the fact";
  assert.equal(ledger.verify().ok, false);
});

test("evidence ranking surfaces the rejection for the endpoint item", () => {
  const item = WORK_ITEMS.find((i) => i.id === "CHG-2090");
  const ranked = rankEvidence(KNOWLEDGE_BASE, `${item.title} ${item.body}`, 5);
  const conflict = findRejectionConflict(ranked, `${item.title} ${item.body}`);
  assert.ok(conflict, "expected a rejection conflict");
  assert.equal(conflict.id, "DEC-230");
});
