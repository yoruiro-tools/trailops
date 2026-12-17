# TrailOps — Autonomous Ops Desk

**A multi-agent system that works an operations queue end-to-end — triage,
investigation, planning, guardrail review, execution, audit — and escalates
to humans only when policy demands it. Every step is written to a
hash-chained audit ledger, so the agent's work is verifiable, not vibes.**

Built for the **Zyrelyx Global AI Hackathon** (submission window
Dec 1–31, 2026). Zero dependencies. Runs fully offline — in the browser,
or in Node — with no API key.

## Run it

| Mode | Command / link | What you see |
|---|---|---|
| Live dashboard | Open `index.html` (static hosting / GitHub Pages) or `npm run serve` → http://localhost:8077 | The 8-item queue processed live, with the ledger streaming in |
| Terminal trace | `npm run demo` | The full shift as a printed agent trace |
| Tests | `npm test` | 8 tests: guardrails, retries, ledger integrity, evidence ranking |

## The problem

Small engineering teams drown in operational requests: incidents, change
requests, access requests. Most are routine and covered by a runbook or a
past decision — but a few are dangerous (production data access) or already
decided (a change the team explicitly rejected last quarter). A naive
"agent that does tickets" is either reckless on the dangerous ones or
useless because a human must re-check everything anyway.

## How TrailOps works

Six specialised agents, wired by an explicit state machine
(`queued → triaged → investigated → planned → reviewed → executing →
done / escalated / failed`):

1. **Triage** — classifies each item (incident / change / access),
   urgency and risk. Classification reads the title first, because bodies
   mention many things that would misroute the item.
2. **Evidence** — searches the knowledge base (runbooks + recorded
   decisions) and builds a *cited trail*, ranking records by decision
   signals (decision / rationale / rejection / risk), not keyword overlap
   alone. Records carry explicit rejection scopes (`rejects: [...]`), so a
   conflict means "this exact subject was turned down before", not "the
   word *rejected* appeared somewhere".
3. **Planner** — drafts a step plan from the item type, grounded in the
   trail's evidence IDs.
4. **Critic (guardrails)** — ordered, explicit policies:
   - **P1** Production customer-data access always needs a human approver.
   - **P2** A plan contradicting a recorded rejection is escalated, never
     auto-executed.
   - **P3** High-risk work with an empty evidence trail loops back for a
     deeper investigation (bounded: one loop).
   - **P4** High-risk work with no supporting evidence at all escalates.
   An escalation is a *success state*: the guardrail caught what it exists
   to catch.
5. **Executor** — runs the plan's tool steps (reports, notifications,
   follow-ups, ticket updates) against a sandboxed workspace, with a
   bounded retry policy (2 retries). The seeded notification gateway
   fails once per item, so the retry path is exercised on every run.
6. **Auditor** — appends every classification, verdict, tool call and
   outcome to an **append-only, hash-chained ledger** (FNV-1a checksum
   chain; identical in Node and browser). `verify()` replays the chain:
   edit any historical entry and verification fails at that sequence
   number. A test proves it.

### Design choice: deterministic core

The agents are deterministic policy engines on purpose. Hackathon demos
that depend on a live LLM are hard to verify and impossible to reproduce;
here, **the trace a judge sees is the trace anyone can reproduce**, byte
for byte, offline. An LLM adapter interface (`src/llm.js`, disabled by
default) is provided for *narration only* — no verdict in the pipeline
depends on a model.

## Seeded demo scenario

`src/seed.js` ships 8 work items + 8 knowledge-base records designed so a
single run exercises every path:

- **INC-1050** — nightly job failure matched to its runbook → auto-resolved
- **CHG-2077** — rate-limit raise covered by a pre-approval decision → executed
- **ACC-3091** — contractor production-DB access → **escalated by P1**
- **CHG-2090** — disabling the legacy endpoint a prior decision explicitly
  rejected → **escalated by P2**
- **ACC-3099** — supervised vendor staging access, pre-approved → executed
- plus a latency incident, a disk-pressure incident, and a key rotation.

Expected result: **6 done, 2 escalated, 0 failed, 85 ledger entries,
chain intact** — asserted by the test suite.

## Repository layout

```
index.html          Live dashboard (runs the same core in the browser)
src/
  engine.js         Orchestrator: state machine, retries, loop-backs, ledger writes
  agents.js         The six agents + guardrail policy definitions
  evidence.js       Decision-signal evidence ranking + rejection-scope matching
  ledger.js         Append-only hash-chained audit ledger
  tools.js          Sandboxed tool layer (with a deliberately flaky gateway)
  seed.js           Demo queue + knowledge base
  llm.js            Optional narration-only LLM adapter (disabled)
  run-demo.mjs      Headless terminal demo
  server.mjs        Zero-dependency static server for local review
test/engine.test.mjs
```

## Disclosure

- All code in this repository was written during the hackathon submission
  window (December 2026) for this entry. No third-party libraries are
  used; the only runtime is Node ≥ 18 or a modern browser.
- The evidence-ranking concept was refined from the author's own earlier
  December 2026 experiment in decision-trail retrieval; the
  implementation here is new and extended with rejection scopes, the
  guardrail critic, the orchestrator and the audit ledger.
- Demo data is fictional. Tool effects are sandboxed in memory; nothing
  leaves the machine.

## License

MIT
