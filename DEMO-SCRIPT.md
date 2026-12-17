# Demo Video Script — TrailOps (target ≈ 3.5 minutes, English narration)

Format: screen recording. Two windows: (A) browser dashboard, (B) terminal.
Record at 1080p. No AI-generated imagery is used in the product or needed
in the video; all visuals are the real UI and real terminal output.

Pre-flight: `npm test` green; dashboard open locally (`npm run serve`);
terminal in the repo root, font size large.

---

**[0:00–0:20] Hook — the problem**
*Screen: dashboard, queue visible, idle.*
> "Every small team has a queue like this: incidents, change requests,
> access requests. Most are routine. A few must never be automated
> blindly. TrailOps works the whole queue — and knows the difference."

**[0:20–0:50] Architecture in one breath**
*Screen: scroll the README architecture section / agents list in the repo.*
> "Six agents, one state machine. Triage classifies. Evidence builds a
> cited trail from runbooks and past decisions. The Planner drafts.
> The Critic applies explicit guardrail policies. The Executor runs
> tools with retries. And the Auditor seals every step into a
> hash-chained ledger."

**[0:50–1:50] The run**
*Screen: click "Run the shift". Let the trace stream; slow-scroll.*
> "Watch the routine items flow: the nightly-job failure matches its
> runbook and resolves. The rate-limit raise is covered by a standing
> pre-approval decision, so it executes. And notice the notification
> tool failing once per item — that's deliberate. The orchestrator
> retries, and the ledger records the failure *and* the recovery."

**[1:50–2:40] The two catches (the point of the system)**
*Screen: highlight ACC-3091 and CHG-2090 ledger lines.*
> "Now the two escalations — these are successes, not failures.
> ACC-3091 asks for contractor access to the production database.
> Policy P1: that always needs a human. Escalated, with the governing
> decision cited. CHG-2090 proposes disabling a legacy endpoint — but
> decision DEC-230 explicitly rejected that exact move in November.
> Policy P2: never auto-execute against a recorded rejection.
> Escalated, with the conflict named."

**[2:40–3:10] Proof, not promises**
*Screen: terminal — `npm test`, then the tail of `npm run demo`.*
> "Everything you just saw is reproducible. The test suite asserts the
> whole shift: six done, two escalated, zero failed — and it verifies
> the ledger chain, including a test that tampers with history and
> proves the chain catches it."

**[3:10–3:30] Close**
*Screen: dashboard summary stats (6 / 2 / 0 / 85 / chain intact).*
> "TrailOps: autonomy where policy allows it, escalation where it
> doesn't, and a tamper-evident trail either way. Zero dependencies,
> runs offline — the repository and the live demo are linked below."

---

Recording notes:
- If the trace streams too fast on camera, the dashboard replays events
  at ~45 ms per entry (≈ 4 s per item); a full run is ~40 s of stream.
  It is fine to cut between items.
- Keep the two escalation ledger entries readable on screen for at least
  3 seconds each — they are the evidence for the judging criteria.
- Upload as public or unlisted YouTube; paste the URL into
  SUBMISSION-DRAFT.md and the Devpost form.
