// Orchestrator: runs each work item through the agent pipeline as an
// explicit state machine, with a bounded retry policy for tool calls and a
// bounded loop-back when the Critic demands more evidence. Every transition
// and tool call is written to the hash-chained audit ledger, and emitted as
// an event so the dashboard (browser) and the CLI runner render the same
// trace from the same core.

import { Ledger } from "./ledger.js";
import { createWorkspace, callTool } from "./tools.js";
import { triageAgent, evidenceAgent, plannerAgent, criticAgent, toolArgsFor } from "./agents.js";

const MAX_TOOL_RETRIES = 2;   // retries after the first failed attempt
const MAX_REINVESTIGATE = 1;  // critic loop-backs per item

export class TrailOps {
  constructor({ items, kb, onEvent = null } = {}) {
    this.items = items;
    this.kb = kb;
    this.onEvent = onEvent;
    this.ledger = new Ledger();
    this.ws = createWorkspace();
    this.states = new Map(); // itemId -> current state
  }

  emit(type, data) {
    if (this.onEvent) this.onEvent({ type, ...data });
  }

  log(item, actor, action, detail = "") {
    const entry = this.ledger.append({ itemId: item?.id ?? "-", actor, action, detail });
    this.emit("ledger", { entry });
    return entry;
  }

  setState(item, state) {
    this.states.set(item.id, state);
    this.emit("state", { itemId: item.id, state });
  }

  runTool(item, step) {
    let attempts = 0;
    for (;;) {
      attempts++;
      try {
        const result = callTool(this.ws, step.tool, item, toolArgsFor(item, step));
        this.log(item, "Executor", "tool.ok", `${step.tool} attempt ${attempts}: ${JSON.stringify(result)}`);
        return { ok: true, attempts };
      } catch (err) {
        this.log(item, "Executor", "tool.error", `${step.tool} attempt ${attempts}: ${err.message}`);
        if (attempts > MAX_TOOL_RETRIES) return { ok: false, attempts, error: err.message };
        this.log(item, "Orchestrator", "tool.retry", `${step.tool} retry ${attempts}/${MAX_TOOL_RETRIES}`);
      }
    }
  }

  processItem(item) {
    this.setState(item, "triaged");
    const triage = triageAgent(item);
    this.log(item, "Triage", "classified", `type=${triage.type} urgency=${triage.urgency} risk=${triage.risk}`);

    let evidence = null;
    let plan = null;
    let verdict = null;
    for (let round = 0; ; round++) {
      this.setState(item, "investigated");
      evidence = evidenceAgent(item, this.kb);
      this.log(item, "Evidence", "trail.built",
        evidence.trail.length
          ? evidence.trail.map((t) => `${t.id}(${t.score}:${t.signals.join("+") || "match"})`).join(", ")
          : "no matching evidence");
      if (evidence.conflict) {
        this.log(item, "Evidence", "conflict.found", `${evidence.conflict.id}: ${evidence.conflict.title}`);
      }

      this.setState(item, "planned");
      plan = plannerAgent(item, triage, evidence);
      this.log(item, "Planner", "plan.created", `${plan.steps.length} steps. ${plan.narration}`);

      this.setState(item, "reviewed");
      verdict = criticAgent(item, triage, evidence, plan);
      this.log(item, "Critic", `verdict.${verdict.verdict}`, verdict.policy ? `[${verdict.policy}] ${verdict.reason}` : verdict.reason);

      if (verdict.verdict !== "reinvestigate" || round >= MAX_REINVESTIGATE) break;
      this.log(item, "Orchestrator", "loop.reinvestigate", "Critic requested a deeper evidence pass.");
    }

    if (verdict.verdict === "escalate") {
      this.setState(item, "escalated");
      callTool(this.ws, "updateTicket", item, { status: "escalated", note: verdict.reason });
      this.log(item, "Auditor", "closed.escalated", "Routed to the human approval queue with the full evidence trail attached.");
      return { item, triage, verdict: "escalated", reason: verdict.reason };
    }

    this.setState(item, "executing");
    const toolResults = [];
    for (const step of plan.steps) {
      if (!step.tool) {
        this.log(item, "Executor", "step.done", `step ${step.n}: ${step.step}`);
        continue;
      }
      const res = this.runTool(item, step);
      toolResults.push({ step: step.n, tool: step.tool, ...res });
      if (!res.ok) {
        this.setState(item, "failed");
        this.log(item, "Auditor", "closed.failed", `Tool ${step.tool} failed after ${res.attempts} attempts: ${res.error}`);
        return { item, triage, verdict: "failed", reason: res.error, toolResults };
      }
    }

    this.setState(item, "done");
    this.log(item, "Auditor", "closed.done", "Executed end-to-end. All steps, tool calls and verdicts are in the ledger.");
    return { item, triage, verdict: "done", toolResults };
  }

  runAll() {
    this.log(null, "Orchestrator", "shift.start", `${this.items.length} work items in queue`);
    const results = this.items.map((item) => this.processItem(item));
    const check = this.ledger.verify();
    this.log(null, "Auditor", "ledger.verify", check.ok ? `chain intact across ${check.entries} entries` : `CHAIN BROKEN at seq ${check.atSeq}`);
    const summary = {
      total: results.length,
      done: results.filter((r) => r.verdict === "done").length,
      escalated: results.filter((r) => r.verdict === "escalated").length,
      failed: results.filter((r) => r.verdict === "failed").length,
      ledgerEntries: this.ledger.entries.length,
      ledgerValid: check.ok,
    };
    this.log(null, "Orchestrator", "shift.end", JSON.stringify(summary));
    return { results, summary, ledger: this.ledger, workspace: this.ws };
  }
}
