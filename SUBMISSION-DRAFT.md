# Devpost Submission Draft — TrailOps (Zyrelyx Global AI Hackathon)

Status: DRAFT. Do not submit until the repository is public, the demo video
is uploaded, and the main review approves the final text.
Deadline: **December 31, 2026, 10:15 AM EST (15:15 UTC / Jan 1, 00:15 JST)**.
Prizes: 1st $7,000 / 2nd $5,000 / 3rd $3,000 cash (+ Adaption Labs credits).

---

## Project name

TrailOps — Autonomous Ops Desk

## Tagline (one line)

Six agents work your ops queue end-to-end — and every step is sealed in a
hash-chained audit ledger a human can verify.

## Elevator pitch (short description field)

TrailOps is a multi-agent operations desk that triages, investigates,
plans, guardrail-checks, executes and audits incidents, change requests
and access requests autonomously. It escalates to humans only when an
explicit policy demands it — production data access, or a plan that
contradicts a decision the team already made. Every agent action lands in
an append-only, hash-chained audit ledger, so autonomous work is
verifiable instead of trusted. Zero dependencies, fully offline,
reproducible in the browser or in Node with no API key.

## Inspiration

Operations queues are where autonomous agents should shine — most items
are routine — and where they are most dangerous, because a minority of
items are exactly the ones that must never be automated blindly:
production data access, and changes a team has already considered and
rejected. We built TrailOps to show that the answer is not "more human
review of everything" but *machine-checkable guardrails plus a tamper-
evident trail*: autonomy where policy allows it, escalation where it
doesn't, and proof either way.

## What it does

A work item flows through six specialised agents on an explicit state
machine:

1. **Triage** classifies type / urgency / risk.
2. **Evidence** builds a cited trail from runbooks and recorded
   decisions, ranked by decision signals (decision, rationale, rejection,
   risk). Decision records carry explicit rejection scopes, so conflicts
   are precise.
3. **Planner** drafts a step plan grounded in the trail's evidence.
4. **Critic** applies ordered guardrail policies: P1 production data
   always needs a human; P2 never auto-execute against a recorded
   rejection; P3 high-risk + thin evidence loops back for investigation;
   P4 high-risk + no evidence escalates.
5. **Executor** runs tool steps with bounded retries (the demo's flaky
   notification gateway fails once per item, on purpose).
6. **Auditor** seals everything into a hash-chained ledger whose
   integrity anyone can re-verify.

The seeded shift (8 items) ends 6 done / 2 escalated / 0 failed, with the
two escalations being the guardrails' designed catches.

## How we built it

Vanilla JavaScript ES modules, zero dependencies, one isomorphic core
that runs identically in Node (CLI demo + `node --test` suite) and in the
browser (live dashboard). The orchestrator is an explicit state machine
with bounded retries and a bounded critic loop-back. The ledger uses an
FNV-1a checksum chain so verification is synchronous and identical
everywhere. We deliberately made the agents deterministic policy engines:
every trace in the demo and video can be reproduced exactly, offline —
we consider reproducibility a feature for agent systems that ask to be
trusted. An optional LLM adapter is included for narration only; no
verdict depends on a model.

## Challenges

The first working version escalated *everything*: nearly every decision
record mentions a rejection somewhere in its text, so a naive
"rejection mentioned ⇒ conflict" rule fired constantly. The fix —
structured rejection scopes on decision records, matched against what
the item actually proposes — made the guardrail precise, and is a small
example of the project's thesis: agent safety comes from explicit,
inspectable structure, not from more text.

## Accomplishments we're proud of

- A guardrail critic whose two escalations in the demo are both correct
  catches, with the policy and the conflicting decision cited in the
  ledger.
- A tamper-evident audit ledger with a test that edits history and
  proves verification catches it.
- One codebase, three faces: browser dashboard, terminal trace, and a
  test suite that asserts the whole shift's outcome.

## What we learned

Autonomy is a routing problem: the valuable engineering is in deciding
*which* items may proceed, and in making that decision auditable — the
execution itself is the easy part.

## What's next

- Pluggable evidence sources (issue trackers, docs) behind the same
  ranking interface.
- Human-approval round-trip: an escalation queue UI where an approver's
  decision is itself written back into the ledger.
- Policy packs for regulated domains (finance, health) on the same
  critic interface.

## Built with

JavaScript (ES modules), Node.js, HTML/CSS. No frameworks, no external
APIs, no LLM required at runtime.

## Links to fill in before submitting

- [ ] Public GitHub repository: `https://github.com/yoruiro-tools/trailops` (to create)
- [ ] Live demo: GitHub Pages URL of `index.html` (to enable)
- [ ] Demo video: YouTube URL (see DEMO-SCRIPT.md, target ≈ 3.5 minutes)
- [ ] Try it: `git clone … && npm test && npm run demo`

## Submission checklist (from the official rules, verified 2026-12-17)

- [x] Working build in a live/inspectable environment (dashboard + Node)
- [x] Source code / repository access (pending: make repo public)
- [ ] Technical walkthrough video (script ready: DEMO-SCRIPT.md)
- [x] Architecture & setup summary (README.md)
- [x] All core code written inside the Dec 1–31, 2026 window; third-party
      components: none (disclosed in README)
- [x] Solo entry (team of 1, within the 4-member limit)
