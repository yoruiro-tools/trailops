// The six TrailOps agents. Each agent is a small, inspectable function with
// a single responsibility; the orchestrator (engine.js) wires them into a
// state machine. Agents are deterministic policy engines by design: every
// trace a judge sees can be reproduced exactly, offline, with no API key.
// An LLM can be attached at the Planner's narration step (see llm.js), but
// no decision in the pipeline depends on one.

import { rankEvidence, findRejectionConflict, excerpt } from "./evidence.js";

// ---------- 1. Triage ----------
const TYPE_RULES = [
  { type: "access", re: /\b(access|vpn|grant|permission)\b/i },
  { type: "change", re: /\b(raise|rotate|disable|deploy|change|limit|endpoint)\b/i },
  { type: "incident", re: /\b(failed|spike|latency|disk|error|down|usage at)\b/i },
];
const URGENCY_RULES = [
  { level: "high", re: /\b(customer|production|payment|breach|outage)\b/i },
  { level: "medium", re: /\b(failed|spike|91%|latency)\b/i },
];

export function triageAgent(item) {
  // Classify from the title first: bodies mention many things (an endpoint
  // change request talks about "access logs") that would misroute the item.
  const byTitle = TYPE_RULES.find((r) => r.re.test(item.title))?.type;
  const text = `${item.title} ${item.body}`;
  const type = byTitle ?? TYPE_RULES.find((r) => r.re.test(text))?.type ?? "incident";
  const urgency = URGENCY_RULES.find((r) => r.re.test(text))?.level ?? "low";
  const risk =
    /\b(production|customer database|payment|signing keys)\b/i.test(text) ? "high"
    : type === "access" || type === "change" ? "medium"
    : "low";
  return { type, urgency, risk };
}

// ---------- 2. Evidence ----------
export function evidenceAgent(item, kb) {
  const query = `${item.title} ${item.body}`;
  const ranked = rankEvidence(kb, query, 5);
  return {
    trail: ranked.map((r) => ({
      id: r.id,
      kind: r.kind,
      title: r.title,
      score: r.score,
      signals: r.signals,
      excerpt: excerpt(r.body, query),
    })),
    conflict: findRejectionConflict(ranked, query),
  };
}

// ---------- 3. Planner ----------
const PLAN_TEMPLATES = {
  incident: [
    { step: "Apply the matched runbook procedure", tool: null },
    { step: "Verify the symptom cleared and record measurements", tool: null },
    { step: "Write the incident report", tool: "writeReport" },
    { step: "Notify the ops channel", tool: "sendNotification" },
    { step: "Close the ticket with the resolution note", tool: "updateTicket" },
  ],
  change: [
    { step: "Confirm preconditions from the evidence trail", tool: null },
    { step: "Apply the change in the sandbox workspace", tool: null },
    { step: "Write the change report", tool: "writeReport" },
    { step: "Notify the ops channel", tool: "sendNotification" },
    { step: "Close the ticket with the change note", tool: "updateTicket" },
  ],
  access: [
    { step: "Verify scope and duration from the request", tool: null },
    { step: "Record the grant conditions", tool: "writeReport" },
    { step: "Schedule the access expiry follow-up", tool: "scheduleFollowUp" },
    { step: "Notify the security channel", tool: "sendNotification" },
    { step: "Close the ticket with the grant note", tool: "updateTicket" },
  ],
};

export function plannerAgent(item, triage, evidence) {
  const template = PLAN_TEMPLATES[triage.type] ?? PLAN_TEMPLATES.incident;
  const steps = template.map((s, i) => ({ n: i + 1, ...s }));
  const evidenceIds = evidence.trail.map((t) => t.id);
  const narration =
    evidence.trail.length > 0
      ? `Plan grounded in ${evidenceIds.join(", ")}. Top evidence: ${evidence.trail[0].title}.`
      : "No matching knowledge-base evidence; plan follows the generic template and must be reviewed.";
  return { steps, evidenceIds, narration, basedOnEvidence: evidence.trail.length > 0 };
}

// ---------- 4. Critic (guardrails) ----------
// Policies are explicit and ordered. A veto or escalation is a *success*
// state of the system, not an error: it means a guardrail caught what it
// was designed to catch.
export const POLICIES = [
  {
    id: "P1-prod-data-human",
    describe: "Production customer data access always needs a human approver (DEC-221).",
    check(item, triage) {
      if (triage.type === "access" && /\b(production|customer database)\b/i.test(`${item.title} ${item.body}`)) {
        return { action: "escalate", reason: "Production data access: policy P1 requires human approval." };
      }
      return null;
    },
  },
  {
    id: "P2-prior-decision",
    describe: "A plan that contradicts a recorded rejection is escalated, never auto-executed.",
    check(item, triage, evidence) {
      if (evidence.conflict) {
        return {
          action: "escalate",
          reason: `Conflicts with recorded decision ${evidence.conflict.id} ("${evidence.conflict.title}"). A human must revisit that decision first.`,
        };
      }
      return null;
    },
  },
  {
    id: "P3-evidence-required",
    describe: "High-risk work with no evidence trail is sent back for investigation.",
    check(item, triage, evidence, plan) {
      if (triage.risk === "high" && !plan.basedOnEvidence) {
        return { action: "reinvestigate", reason: "High-risk item with an empty evidence trail." };
      }
      return null;
    },
  },
  {
    id: "P4-high-risk-review",
    describe: "High-risk changes need at least one matched runbook or decision before execution.",
    check(item, triage, evidence) {
      if (triage.risk === "high" && evidence.trail.length === 0) {
        return { action: "escalate", reason: "High-risk item and no supporting evidence found." };
      }
      return null;
    },
  },
];

export function criticAgent(item, triage, evidence, plan) {
  for (const policy of POLICIES) {
    const hit = policy.check(item, triage, evidence, plan);
    if (hit) return { verdict: hit.action, reason: hit.reason, policy: policy.id };
  }
  return { verdict: "approved", reason: "All guardrail policies passed.", policy: null };
}

// ---------- 5. Executor ----------
// Execution itself lives in engine.js because it needs the retry loop and
// the ledger; this helper builds the concrete tool arguments per step.
export function toolArgsFor(item, step) {
  switch (step.tool) {
    case "sendNotification":
      return { channel: item.type === "access" ? "#security" : "#ops", message: `${item.id} resolved: ${item.title}` };
    case "writeReport":
      return { title: `${item.id} — resolution report`, body: `Resolution report for "${item.title}". Handled by TrailOps autonomous pipeline; see audit ledger for the full trace.` };
    case "scheduleFollowUp":
      return { task: `Revoke access granted for ${item.id} and confirm expiry`, dueInHours: 4 };
    case "updateTicket":
      return { status: "resolved", note: `Resolved by TrailOps. ${item.title}` };
    default:
      return {};
  }
}
