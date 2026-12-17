// Tool layer used by the Executor agent. Tools act on a sandboxed in-memory
// workspace (outbox, reports, follow-ups, ticket store) so the demo is safe
// to run anywhere and every effect is inspectable afterwards.
// One tool is deliberately flaky on its first call per item: production
// systems fail, and the orchestrator's retry policy is part of the demo.

export function createWorkspace() {
  return {
    outbox: [],      // notifications that would be sent to channels
    reports: [],     // generated reports
    followUps: [],   // scheduled follow-up tasks
    tickets: {},     // itemId -> final ticket record
    toolCalls: [],   // raw tool invocation log
    _flakySeen: new Set(),
  };
}

export const TOOLS = {
  sendNotification(ws, item, { channel, message }) {
    ws.toolCalls.push({ tool: "sendNotification", itemId: item.id });
    const key = `notify:${item.id}`;
    if (!ws._flakySeen.has(key)) {
      ws._flakySeen.add(key);
      throw new Error("channel gateway timeout (simulated transient failure)");
    }
    ws.outbox.push({ itemId: item.id, channel, message });
    return { delivered: true, channel };
  },

  writeReport(ws, item, { title, body }) {
    ws.toolCalls.push({ tool: "writeReport", itemId: item.id });
    const report = { itemId: item.id, title, body, at: new Date().toISOString() };
    ws.reports.push(report);
    return { stored: true, title };
  },

  scheduleFollowUp(ws, item, { task, dueInHours }) {
    ws.toolCalls.push({ tool: "scheduleFollowUp", itemId: item.id });
    ws.followUps.push({ itemId: item.id, task, dueInHours });
    return { scheduled: true, dueInHours };
  },

  updateTicket(ws, item, { status, note }) {
    ws.toolCalls.push({ tool: "updateTicket", itemId: item.id });
    ws.tickets[item.id] = { status, note, at: new Date().toISOString() };
    return { updated: true, status };
  },
};

export function callTool(ws, name, item, args) {
  const tool = TOOLS[name];
  if (!tool) throw new Error(`unknown tool: ${name}`);
  return tool(ws, item, args);
}
