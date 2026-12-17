// TrailOps evidence engine.
// Ranks knowledge-base records by how strongly they carry *decision signals*
// (decisions, rationale, rejections, risks) for a given work item, and
// returns a cited trail. Pure functions, no I/O: the same module runs in
// Node (tests, CLI demo) and in the browser (live dashboard).

const SIGNALS = [
  { kind: "decision", weight: 5, re: /\b(decided|decision|we chose|agreed|approved|adopted|final call)\b/i },
  { kind: "decision", weight: 5, re: /(決定|決めた|合意|承認|採用)/ },
  { kind: "rationale", weight: 3, re: /\b(because|reason|trade-?off|instead of|rather than|so that)\b/i },
  { kind: "rationale", weight: 3, re: /(理由|なぜなら|代わりに|トレードオフ)/ },
  { kind: "rejection", weight: 4, re: /\b(rejected|ruled out|dropped|won't do|not doing|reverted)\b/i },
  { kind: "rejection", weight: 4, re: /(見送り|却下|やらない|不採用|差し戻し)/ },
  { kind: "risk", weight: 2, re: /\b(risk|blocker|deadline|must|constraint|outage|breach)\b/i },
  { kind: "risk", weight: 2, re: /(リスク|締切|必須|制約|障害|漏洩)/ },
];

const STOPWORDS = new Set([
  "the", "a", "an", "to", "of", "for", "and", "or", "is", "at", "on", "in",
  "with", "from", "by", "as", "it", "its", "this", "that", "was", "were",
  "are", "be", "been", "has", "have", "had", "not", "no", "but", "if",
  "then", "so", "into", "over", "under", "per", "via", "only", "last",
  "same", "will", "would", "can", "could", "should", "may", "must",
]);

export function tokenize(text) {
  const raw = String(text ?? "").toLowerCase().match(/[a-z0-9][a-z0-9_-]{1,}|[぀-ヿ㐀-鿿]{2,}/g) ?? [];
  return [...new Set(raw.filter((t) => !STOPWORDS.has(t)))];
}

export function scoreRecord(record, queryTokens) {
  const haystack = `${record.title ?? ""}\n${record.body ?? ""}`.toLowerCase();
  let score = 0;
  const signals = [];
  for (const token of queryTokens) {
    if (haystack.includes(token)) score += (record.title ?? "").toLowerCase().includes(token) ? 4 : 1;
  }
  for (const { kind, weight, re } of SIGNALS) {
    if (re.test(haystack)) {
      score += weight;
      if (!signals.includes(kind)) signals.push(kind);
    }
  }
  if (record.kind === "decision") score += 1; // durable decisions outweigh chatter
  return { ...record, score, signals };
}

export function rankEvidence(records, query, limit = 5) {
  const tokens = tokenize(query);
  return records
    .map((r) => scoreRecord(r, tokens))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || String(b.updated ?? "").localeCompare(String(a.updated ?? "")))
    .slice(0, limit);
}

export function excerpt(body, query, max = 240) {
  const text = String(body ?? "").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const lower = text.toLowerCase();
  const hits = tokenize(query).map((t) => lower.indexOf(t)).filter((i) => i >= 0).sort((a, b) => a - b);
  const start = Math.max(0, (hits[0] ?? 0) - 60);
  return `${start > 0 ? "…" : ""}${text.slice(start, start + max)}…`;
}

// A conflict is declared only when a record in the trail carries an
// explicit rejection scope (`rejects`: subject phrases the recorded
// decision turned down) and the current item's text actually proposes one
// of those subjects. A rejection *mentioned in passing* inside an otherwise
// supportive record is not a conflict — that distinction is what keeps the
// guardrail precise instead of escalating everything.
export function findRejectionConflict(ranked, itemText) {
  const text = String(itemText ?? "").toLowerCase();
  return (
    ranked.find(
      (r) => Array.isArray(r.rejects) && r.rejects.some((phrase) => text.includes(phrase.toLowerCase()))
    ) ?? null
  );
}
