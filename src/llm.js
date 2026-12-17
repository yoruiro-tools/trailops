// Optional LLM adapter. TrailOps' decisions are made by the deterministic
// agents in agents.js; this adapter exists so a team can attach a model for
// *narration only* (e.g. prose summaries of a finished trace) without
// changing any verdict. It is disabled by default and the demo, the tests
// and the CLI all run fully offline with no API key.

export const llmAdapter = {
  enabled: false,
  // Implement summarize(traceText) with your provider of choice and set
  // enabled = true. The pipeline never calls this for decisions.
  async summarize(_traceText) {
    return null;
  },
};
