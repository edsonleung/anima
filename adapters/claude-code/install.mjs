#!/usr/bin/env node

// ============================================================
// Anima × Claude Code — Hook Installer
// Patches ~/.claude/settings.json to register Anima hooks
// Usage: node install.mjs [--uninstall] [--project] [--settings-path <path>]
// ============================================================

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { homedir } from 'node:os';

const HOOK_SCRIPT = resolve(dirname(new URL(import.meta.url).pathname), 'hooks/anima-hook.mjs');

// All hook events we want to listen to
const HOOK_EVENTS = [
  'PreToolUse',
  'PostToolUse',
  'PostToolUseFailure',
  'SessionStart',
  'SessionEnd',
  'Stop',
  'UserPromptSubmit',
  'SubagentStart',
  'SubagentStop',
];

function createHookEntry(hookScript) {
  return {
    matcher: '',  // empty = match everything
    hooks: [
      {
        type: 'command',
        command: `node ${hookScript}`,
        async: true,  // CRITICAL: never block the agent
        timeout: 10,
      },
    ],
  };
}

function getSettingsPath(args) {
  // --settings-path takes priority
  const pathIdx = args.indexOf('--settings-path');
  if (pathIdx !== -1 && args[pathIdx + 1]) {
    return args[pathIdx + 1];
  }

  // --project uses .claude/settings.local.json in current dir
  if (args.includes('--project')) {
    return join(process.cwd(), '.claude', 'settings.local.json');
  }

  // Default: user-level settings
  return join(homedir(), '.claude', 'settings.json');
}

function readSettings(settingsPath) {
  try {
    const raw = readFileSync(settingsPath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function writeSettings(settingsPath, settings) {
  const dir = dirname(settingsPath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + '\n', 'utf8');
}

function isAnimaHook(hookEntry) {
  return hookEntry?.hooks?.some((h) =>
    h.command?.includes('anima-hook')
  );
}

function install(settingsPath) {
  const settings = readSettings(settingsPath);
  if (!settings.hooks) settings.hooks = {};

  const hookEntry = createHookEntry(HOOK_SCRIPT);
  let installed = 0;

  for (const event of HOOK_EVENTS) {
    if (!settings.hooks[event]) settings.hooks[event] = [];

    // Don't duplicate — check if Anima hook already registered
    const existing = settings.hooks[event].find(isAnimaHook);
    if (existing) {
      // Update the command path in case it moved
      existing.hooks[0].command = `node ${HOOK_SCRIPT}`;
      existing.hooks[0].async = true;
      console.log(`  [update] ${event}`);
    } else {
      settings.hooks[event].push(hookEntry);
      console.log(`  [add]    ${event}`);
      installed++;
    }
  }

  writeSettings(settingsPath, settings);
  console.log(`\nAnima hooks ${installed > 0 ? 'installed' : 'updated'} in: ${settingsPath}`);
  console.log(`Hook script: ${HOOK_SCRIPT}`);
  console.log('\nStart the overlay: pnpm --filter anima-overlay dev');
}

function uninstall(settingsPath) {
  const settings = readSettings(settingsPath);
  if (!settings.hooks) {
    console.log('No hooks found — nothing to uninstall.');
    return;
  }

  let removed = 0;

  for (const event of HOOK_EVENTS) {
    if (!settings.hooks[event]) continue;
    const before = settings.hooks[event].length;
    settings.hooks[event] = settings.hooks[event].filter((e) => !isAnimaHook(e));
    if (settings.hooks[event].length === 0) {
      delete settings.hooks[event];
    }
    removed += before - (settings.hooks[event]?.length ?? 0);
  }

  if (Object.keys(settings.hooks).length === 0) {
    delete settings.hooks;
  }

  writeSettings(settingsPath, settings);
  console.log(`Removed ${removed} Anima hook(s) from: ${settingsPath}`);
}

// ---- CLI ----

const args = process.argv.slice(2);
const settingsPath = getSettingsPath(args);

console.log('Anima × Claude Code Hook Installer');
console.log('===================================\n');

if (args.includes('--uninstall')) {
  uninstall(settingsPath);
} else {
  install(settingsPath);
}
