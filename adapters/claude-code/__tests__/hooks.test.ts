import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { WebSocketServer } from 'ws';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const HOOK_SCRIPT = join(__dirname, '../hooks/anima-hook.mjs');
const INSTALL_SCRIPT = join(__dirname, '../install.mjs');

// ---- Async hook runner (must be async so WS server can process events) ----

function runHookAsync(input: Record<string, unknown>, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn('node', [HOOK_SCRIPT], {
      env: { ...process.env, ANIMA_PORT: String(port) },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    child.stdin.write(JSON.stringify(input));
    child.stdin.end();

    const timeout = setTimeout(() => {
      child.kill();
      reject(new Error('Hook process timed out'));
    }, 5000);

    child.on('close', () => {
      clearTimeout(timeout);
      resolve();
    });

    child.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}

describe('anima-hook.mjs — classification + WebSocket delivery', () => {
  let wss: WebSocketServer;
  let port: number;
  let receivedMessages: unknown[];

  beforeAll(async () => {
    receivedMessages = [];
    await new Promise<void>((resolve) => {
      wss = new WebSocketServer({ port: 0 }, () => {
        port = (wss.address() as { port: number }).port;
        resolve();
      });
      wss.on('connection', (ws) => {
        // Send history like the real Anima event server does
        ws.send(JSON.stringify({ type: 'history', events: [] }));
        ws.on('message', (data) => {
          receivedMessages.push(JSON.parse(data.toString()));
        });
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      wss.close(() => resolve());
    });
  });

  beforeEach(() => {
    receivedMessages = [];
  });

  async function runAndWait(input: Record<string, unknown>): Promise<any> {
    // Run hook and wait for both the hook process to finish AND the message to arrive
    await runHookAsync(input, port);
    // Give a small window for the message to be processed
    const start = Date.now();
    while (Date.now() - start < 2000) {
      if (receivedMessages.length > 0) return receivedMessages[0];
      await new Promise((r) => setTimeout(r, 30));
    }
    throw new Error('No WebSocket message received');
  }

  it('classifies PreToolUse Edit → coding', async () => {
    const msg = await runAndWait({
      hook_event_name: 'PreToolUse',
      tool_name: 'Edit',
      tool_input: { file_path: '/some/file.ts', old_string: 'a', new_string: 'b' },
      session_id: 'test-1',
    });
    expect(msg.type).toBe('event');
    expect(msg.event.state).toBe('coding');
    expect(msg.event.source).toBe('claude-code');
    expect(msg.event.metadata.tool).toBe('Edit');
    expect(msg.event.metadata.toolInput).toBe('/some/file.ts');
  });

  it('classifies PreToolUse Bash (test) → auditing', async () => {
    const msg = await runAndWait({
      hook_event_name: 'PreToolUse',
      tool_name: 'Bash',
      tool_input: { command: 'pnpm test' },
      session_id: 'test-2',
    });
    expect(msg.event.state).toBe('auditing');
    expect(msg.event.metadata.tool).toBe('Bash');
    expect(msg.event.metadata.toolInput).toBe('pnpm test');
  });

  it('classifies PreToolUse Bash (git push) → deploying', async () => {
    const msg = await runAndWait({
      hook_event_name: 'PreToolUse',
      tool_name: 'Bash',
      tool_input: { command: 'git push origin main' },
      session_id: 'test-3',
    });
    expect(msg.event.state).toBe('deploying');
  });

  it('classifies PreToolUse Grep → researching', async () => {
    const msg = await runAndWait({
      hook_event_name: 'PreToolUse',
      tool_name: 'Grep',
      tool_input: { pattern: 'TODO' },
      session_id: 'test-4',
    });
    expect(msg.event.state).toBe('researching');
    expect(msg.event.metadata.tool).toBe('Grep');
  });

  it('classifies PreToolUse WebSearch → researching', async () => {
    const msg = await runAndWait({
      hook_event_name: 'PreToolUse',
      tool_name: 'WebSearch',
      tool_input: { query: 'electron transparent window' },
      session_id: 'test-5',
    });
    expect(msg.event.state).toBe('researching');
    expect(msg.event.metadata.toolInput).toBe('electron transparent window');
  });

  it('classifies PreToolUse Task → thinking', async () => {
    const msg = await runAndWait({
      hook_event_name: 'PreToolUse',
      tool_name: 'Task',
      tool_input: { prompt: 'explore codebase' },
      session_id: 'test-6',
    });
    expect(msg.event.state).toBe('thinking');
  });

  it('classifies PreToolUse unknown tool → tool_use', async () => {
    const msg = await runAndWait({
      hook_event_name: 'PreToolUse',
      tool_name: 'SomeNewTool',
      tool_input: {},
      session_id: 'test-7',
    });
    expect(msg.event.state).toBe('tool_use');
  });

  it('classifies PostToolUse → thinking', async () => {
    const msg = await runAndWait({
      hook_event_name: 'PostToolUse',
      tool_name: 'Edit',
      session_id: 'test-8',
    });
    expect(msg.event.state).toBe('thinking');
  });

  it('classifies PostToolUseFailure → error', async () => {
    const msg = await runAndWait({
      hook_event_name: 'PostToolUseFailure',
      tool_name: 'Bash',
      session_id: 'test-9',
    });
    expect(msg.event.state).toBe('error');
  });

  it('classifies SessionStart → idle with correct protocol fields', async () => {
    const before = Date.now();
    const msg = await runAndWait({
      hook_event_name: 'SessionStart',
      session_id: 'test-10',
    });
    expect(msg.event.state).toBe('idle');
    // Also verify protocol fields here
    expect(msg.event.version).toBe('0.1.0');
    expect(msg.event.timestamp).toBeGreaterThanOrEqual(before);
    expect(msg.event.sessionId).toBe('test-10');
    expect(msg.event.source).toBe('claude-code');
  });

  it('classifies SessionEnd → sleeping', async () => {
    const msg = await runAndWait({
      hook_event_name: 'SessionEnd',
      session_id: 'test-11',
    });
    expect(msg.event.state).toBe('sleeping');
  });

  it('classifies UserPromptSubmit → listening', async () => {
    const msg = await runAndWait({
      hook_event_name: 'UserPromptSubmit',
      session_id: 'test-12',
    });
    expect(msg.event.state).toBe('listening');
  });

  it('classifies Stop → idle', async () => {
    const msg = await runAndWait({
      hook_event_name: 'Stop',
      session_id: 'test-13',
    });
    expect(msg.event.state).toBe('idle');
  });

}, { timeout: 60000 });

// ---- Installer tests ----

describe('install.mjs — settings patching', () => {
  let tmpDir: string;
  let settingsPath: string;

  beforeEach(() => {
    tmpDir = join(tmpdir(), `anima-test-${Date.now()}`);
    mkdirSync(tmpDir, { recursive: true });
    settingsPath = join(tmpDir, 'settings.json');
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it('creates hooks in empty settings file', () => {
    writeFileSync(settingsPath, '{}');

    execFileSync('node', [INSTALL_SCRIPT, '--settings-path', settingsPath], {
      encoding: 'utf8',
    });

    const settings = JSON.parse(readFileSync(settingsPath, 'utf8'));
    expect(settings.hooks).toBeDefined();
    expect(Object.keys(settings.hooks)).toHaveLength(9);

    for (const [_event, entries] of Object.entries(settings.hooks) as [string, any[]][]) {
      const animaEntry = entries.find((e: any) =>
        e.hooks?.some((h: any) => h.command?.includes('anima-hook'))
      );
      expect(animaEntry).toBeDefined();
      expect(animaEntry.hooks[0].async).toBe(true);
    }
  });

  it('preserves existing hooks when installing', () => {
    const existing = {
      hooks: {
        PreToolUse: [
          { matcher: 'Bash', hooks: [{ type: 'command', command: 'my-other-hook.sh' }] },
        ],
      },
    };
    writeFileSync(settingsPath, JSON.stringify(existing));

    execFileSync('node', [INSTALL_SCRIPT, '--settings-path', settingsPath], {
      encoding: 'utf8',
    });

    const settings = JSON.parse(readFileSync(settingsPath, 'utf8'));
    const preToolUse = settings.hooks.PreToolUse;
    expect(preToolUse.length).toBe(2);
    expect(preToolUse[0].hooks[0].command).toBe('my-other-hook.sh');
    expect(preToolUse[1].hooks[0].command).toContain('anima-hook');
  });

  it('does not duplicate hooks on re-install', () => {
    writeFileSync(settingsPath, '{}');

    execFileSync('node', [INSTALL_SCRIPT, '--settings-path', settingsPath], { encoding: 'utf8' });
    execFileSync('node', [INSTALL_SCRIPT, '--settings-path', settingsPath], { encoding: 'utf8' });

    const settings = JSON.parse(readFileSync(settingsPath, 'utf8'));
    for (const entries of Object.values(settings.hooks) as any[][]) {
      const animaHooks = entries.filter((e: any) =>
        e.hooks?.some((h: any) => h.command?.includes('anima-hook'))
      );
      expect(animaHooks).toHaveLength(1);
    }
  });

  it('uninstalls cleanly', () => {
    writeFileSync(settingsPath, '{}');
    execFileSync('node', [INSTALL_SCRIPT, '--settings-path', settingsPath], { encoding: 'utf8' });
    execFileSync('node', [INSTALL_SCRIPT, '--uninstall', '--settings-path', settingsPath], { encoding: 'utf8' });

    const settings = JSON.parse(readFileSync(settingsPath, 'utf8'));
    expect(settings.hooks).toBeUndefined();
  });

  it('uninstall preserves non-anima hooks', () => {
    const existing = {
      hooks: {
        PreToolUse: [
          { matcher: 'Bash', hooks: [{ type: 'command', command: 'my-other-hook.sh' }] },
        ],
      },
    };
    writeFileSync(settingsPath, JSON.stringify(existing));

    execFileSync('node', [INSTALL_SCRIPT, '--settings-path', settingsPath], { encoding: 'utf8' });
    execFileSync('node', [INSTALL_SCRIPT, '--uninstall', '--settings-path', settingsPath], { encoding: 'utf8' });

    const settings = JSON.parse(readFileSync(settingsPath, 'utf8'));
    expect(settings.hooks.PreToolUse).toHaveLength(1);
    expect(settings.hooks.PreToolUse[0].hooks[0].command).toBe('my-other-hook.sh');
  });

  it('creates settings directory if it does not exist', () => {
    const deepPath = join(tmpDir, 'nested', '.claude', 'settings.json');

    execFileSync('node', [INSTALL_SCRIPT, '--settings-path', deepPath], { encoding: 'utf8' });

    expect(existsSync(deepPath)).toBe(true);
    const settings = JSON.parse(readFileSync(deepPath, 'utf8'));
    expect(settings.hooks).toBeDefined();
  });
});
