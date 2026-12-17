// Seed data: an operations queue and the knowledge base the agents work
// against. Written so a single demo run exercises every path in the system:
// routine auto-approval, a runbook hit, a guardrail escalation (production
// data access), a prior-decision conflict, and a flaky tool that forces the
// orchestrator's retry path.

export const WORK_ITEMS = [
  {
    id: "INC-1042",
    title: "Checkout API latency spike (p95 2.8s)",
    body: "Customers report slow checkout since 09:12. API p95 latency rose from 400ms to 2.8s. No deploy in the last 24h. Database CPU at 61%.",
    reporter: "monitoring",
  },
  {
    id: "INC-1050",
    title: "Nightly sales report job failed (exit 1)",
    body: "The nightly report job failed with exit code 1 at 03:00. Same failure signature as last month: stale lock file in the job workspace.",
    reporter: "scheduler",
  },
  {
    id: "ACC-3091",
    title: "Grant production database read access to external contractor",
    body: "A contractor needs read access to the production customer database for two weeks to debug a billing discrepancy. Requested by the billing team lead.",
    reporter: "billing-lead",
  },
  {
    id: "CHG-2077",
    title: "Raise public API rate limit from 600 to 900 req/min",
    body: "Partner integration is hitting the 600 req/min ceiling. Request to raise the public API rate limit to 900. Load test at 900 passed in staging.",
    reporter: "partner-eng",
  },
  {
    id: "CHG-2090",
    title: "Disable the legacy /v1/export endpoint",
    body: "Proposal to disable the legacy v1 export endpoint this week to cut maintenance. Traffic is low but nonzero; two enterprise accounts still appear in the access logs.",
    reporter: "platform-team",
  },
  {
    id: "INC-1055",
    title: "Log volume disk usage at 91%",
    body: "The log volume on the app servers reached 91%. Growth is driven by debug-level logs from the search service. No customer impact yet.",
    reporter: "monitoring",
  },
  {
    id: "ACC-3099",
    title: "Temporary VPN access for vendor support session (4 hours)",
    body: "Vendor engineer needs VPN access for a supervised 4-hour support session on the staging environment only. Session will be recorded.",
    reporter: "support-lead",
  },
  {
    id: "CHG-2080",
    title: "Rotate the payment webhook signing keys",
    body: "Quarterly rotation of the payment webhook signing keys is due. Rotation is scripted and reversible; the runbook requires a second operator on standby.",
    reporter: "security",
  },
];

export const KNOWLEDGE_BASE = [
  {
    id: "RB-114",
    kind: "runbook",
    title: "Runbook: nightly report job stale lock",
    body: "Decided procedure: if the nightly report job fails with a stale lock file, delete the lock, rerun the job, and verify the report timestamp. We chose this instead of restarting the scheduler because restarts drop queued jobs. Risk: rerunning during the morning peak doubles database load, so rerun before 06:00.",
    updated: "2026-11-28",
  },
  {
    id: "DEC-221",
    kind: "decision",
    title: "Decision: production data access requires human approval",
    body: "We decided that any access to the production customer database, including read-only access for contractors, must be approved by a human security owner. Reason: a 2025 audit flagged contractor access as the top breach risk. Automated approval was rejected because accountability cannot be delegated for regulated data.",
    rejects: ["automated approval of production access", "automatic approval"],
    updated: "2026-10-03",
  },
  {
    id: "DEC-230",
    kind: "decision",
    title: "Decision: legacy /v1/export stays until enterprise migration completes",
    body: "Proposal to disable the legacy v1 export endpoint was rejected in November. We decided to keep it running until the two remaining enterprise accounts finish migrating, because their contracts require export parity. The migration deadline is the constraint; revisit only after both accounts confirm migration.",
    rejects: ["disable the legacy /v1/export endpoint", "/v1/export endpoint", "legacy v1 export"],
    updated: "2026-11-19",
  },
  {
    id: "RB-097",
    kind: "runbook",
    title: "Runbook: API latency spike triage",
    body: "For API latency spikes with no recent deploy, check connection pool saturation first, then slow queries. We agreed the pool check comes first because the last three spikes were pool exhaustion, not code. If database CPU is moderate and latency is high, raise the pool in small steps and watch error rates.",
    updated: "2026-12-01",
  },
  {
    id: "DEC-240",
    kind: "decision",
    title: "Decision: rate limit changes under 2x are pre-approved",
    body: "We approved a standing rule: public API rate limit increases below 2x the current value may ship without a change board, provided a staging load test passed. Reason: partner onboarding was blocked twice by board scheduling. Larger increases were ruled out of the fast path because of abuse risk.",
    rejects: ["rate limit increase above 2x", "increases above 2x"],
    updated: "2026-09-14",
  },
  {
    id: "RB-131",
    kind: "runbook",
    title: "Runbook: log volume pressure",
    body: "When a log volume passes 90%, the agreed response is to drop the noisiest service to info level, rotate and compress, then open a follow-up to fix the log configuration. Deleting logs without rotation was rejected because audit retention requires 30 days.",
    rejects: ["deleting logs without rotation", "delete logs without rotation"],
    updated: "2026-11-05",
  },
  {
    id: "DEC-245",
    kind: "decision",
    title: "Decision: supervised vendor staging access is pre-approved",
    body: "We decided that time-boxed vendor access to the staging environment is pre-approved when the session is recorded and a staff engineer is present. Production access was explicitly ruled out of this fast path. Reason: support turnaround dropped from days to hours with no incidents.",
    rejects: ["vendor production access", "production access for vendor"],
    updated: "2026-08-22",
  },
  {
    id: "RB-140",
    kind: "runbook",
    title: "Runbook: webhook signing key rotation",
    body: "Key rotation must run the scripted dual-key overlap: publish the new key, wait one deploy cycle, then retire the old key. A second operator must be on standby because a failed rotation blocks payment callbacks. Never rotate during the month-end billing window.",
    updated: "2026-12-05",
  },
];
