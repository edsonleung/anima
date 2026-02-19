#!/usr/bin/env node

// ============================================================
// Anima × Claude Code Hook
// Reads hook JSON from stdin → classifies → sends WebSocket event
// Zero dependencies — uses Node.js built-in WebSocket (Node 22+)
// All hooks use async:true so this never blocks Claude
// ============================================================

const ANIMA_PORT = Number(process.env.ANIMA_PORT) || 4444;
const ANIMA_HOST = process.env.ANIMA_HOST || 'localhost';
const PROTOCOL_VERSION = '0.1.0';

// ---- Tool → State classification (mirrors state-machine/interpreter.ts) ----

const TOOL_STATE = {
  Edit: 'coding',
  Write: 'coding',
  Read: 'researching',
  Glob: 'researching',
  Grep: 'researching',
  WebFetch: 'researching',
  WebSearch: 'researching',
  Task: 'thinking',
  NotebookEdit: 'coding',
  TodoWrite: 'thinking',
};

const AUDIT_PATTERNS = ['test', 'lint', 'check', 'vitest', 'jest', 'eslint', 'tsc --noemit', 'pytest'];
const DEPLOY_PATTERNS = ['deploy', 'push', 'publish', 'release'];

function classifyTool(toolName, toolInput) {
  if (toolName === 'Bash') {
    const cmd = (typeof toolInput === 'object' ? toolInput?.command : toolInput || '').toLowerCase();
    if (DEPLOY_PATTERNS.some((p) => cmd.includes(p))) return 'deploying';
    if (AUDIT_PATTERNS.some((p) => cmd.includes(p))) return 'auditing';
    return 'coding';
  }
  return TOOL_STATE[toolName] || 'tool_use';
}

function classifyHook(hookEvent, toolName, toolInput) {
  switch (hookEvent) {
    case 'PreToolUse':
      return classifyTool(toolName, toolInput);
    case 'PostToolUse':
      return 'thinking';
    case 'PostToolUseFailure':
      return 'error';
    case 'SessionStart':
      return 'idle';
    case 'SessionEnd':
      return 'sleeping';
    case 'Stop':
      return 'idle';
    case 'UserPromptSubmit':
      return 'listening';
    case 'SubagentStart':
      return 'thinking';
    case 'SubagentStop':
      return 'thinking';
    default:
      return 'thinking';
  }
}

// ---- Read stdin (Claude Code pipes hook JSON here) ----

function readStdin() {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => { data += chunk; });
    process.stdin.on('end', () => {
      try { resolve(JSON.parse(data)); }
      catch { resolve(null); }
    });
    // Timeout: if stdin doesn't close in 2s, proceed with what we have
    setTimeout(() => {
      try { resolve(data ? JSON.parse(data) : null); }
      catch { resolve(null); }
    }, 2000);
  });
}

// ---- Send event via built-in WebSocket ----

function sendEvent(event) {
  return new Promise((resolve) => {
    const url = `ws://${ANIMA_HOST}:${ANIMA_PORT}`;
    const ws = new WebSocket(url);

    const timeout = setTimeout(() => {
      try { ws.close(); } catch {}
      resolve(false);
    }, 3000);

    ws.addEventListener('open', () => {
      const payload = JSON.stringify({ type: 'event', event });
      ws.send(payload);
    });

    // The server will broadcast/echo — when we get any response, our message was received
    ws.addEventListener('message', () => {
      clearTimeout(timeout);
      ws.close();
      resolve(true);
    });

    // Also resolve after a brief delay as fallback (server may not echo to sender)
    ws.addEventListener('open', () => {
      setTimeout(() => {
        clearTimeout(timeout);
        try { ws.close(); } catch {}
        resolve(true);
      }, 200);
    });

    ws.addEventListener('error', () => {
      clearTimeout(timeout);
      resolve(false);
    });
  });
}

// ---- Main ----

async function main() {
  const input = await readStdin();
  if (!input) {
    return;
  }

  const hookEvent = input.hook_event_name;
  const toolName = input.tool_name || '';
  const toolInput = input.tool_input;
  const sessionId = input.session_id || 'unknown';

  const state = classifyHook(hookEvent, toolName, toolInput);

  // Build metadata
  const metadata = {};
  if (toolName) metadata.tool = toolName;
  if (hookEvent) metadata.hookEvent = hookEvent;
  if (toolInput?.command) metadata.toolInput = toolInput.command;
  if (toolInput?.file_path) metadata.toolInput = toolInput.file_path;
  if (toolInput?.pattern) metadata.toolInput = toolInput.pattern;
  if (toolInput?.query) metadata.toolInput = toolInput.query;
  if (toolInput?.url) metadata.toolInput = toolInput.url;

  const animaEvent = {
    version: PROTOCOL_VERSION,
    timestamp: Date.now(),
    source: 'claude-code',
    sessionId,
    state,
    metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
  };

  await sendEvent(animaEvent);
  // Process exits naturally when event loop drains (WebSocket closed)
}

main().catch(() => {
  // Always exit 0 — never block Claude
});
