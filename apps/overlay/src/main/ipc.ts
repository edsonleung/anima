import { ipcMain, BrowserWindow, app } from 'electron';
import { exec } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { startServer, type AnimaServer } from '@anima/event-server';
import {
  EvolutionTracker,
  loadEvolutionData,
  saveEvolutionData,
  getDefaultEvolutionPath,
} from '@anima/evolution';
import type { AnimaEvent } from '@anima/protocol';
import { resizeForSlots } from './overlay-window.js';

let server: AnimaServer | null = null;
let tracker: EvolutionTracker | null = null;
let saveTimer: ReturnType<typeof setInterval> | null = null;
let dirty = false;
let onEvolutionUpdate: ((data: any) => void) | null = null;
let overlayWindow: BrowserWindow | null = null;
let currentThemeId = 'claude-droid';

/** Store a reference to the overlay window for interactive features */
export function setOverlayWindow(win: BrowserWindow): void {
  overlayWindow = win;
  win.on('closed', () => { overlayWindow = null; });
}

// ── Remote agent connections ──────────────────────────────────────

interface RemoteAgent {
  url: string;
  room: string;
  label: string;
}

const remoteAgents = new Map<string, RemoteAgent>();

function getRemotesPath(): string {
  return path.join(os.homedir(), '.anima', 'remotes.json');
}

// ── Theme persistence ───────────────────────────────────────────

function getThemePath(): string {
  return path.join(os.homedir(), '.anima', 'theme.json');
}

async function loadThemePreference(): Promise<string> {
  try {
    const data = await fs.readFile(getThemePath(), 'utf-8');
    const parsed = JSON.parse(data);
    if (parsed && typeof parsed.themeId === 'string') {
      return parsed.themeId;
    }
  } catch {
    // File doesn't exist or invalid — use default
  }
  return 'claude-droid';
}

async function saveThemePreference(themeId: string): Promise<void> {
  const themePath = getThemePath();
  await fs.mkdir(path.dirname(themePath), { recursive: true });
  await fs.writeFile(themePath, JSON.stringify({ themeId }, null, 2));
}

/** Get current theme ID (for tray menu) */
export function getCurrentThemeId(): string {
  return currentThemeId;
}

/** Set theme from tray — persists + notifies renderer */
export async function setThemeFromTray(themeId: string): Promise<void> {
  currentThemeId = themeId;
  await saveThemePreference(themeId);
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.send('theme-changed', themeId);
  }
}

async function loadRemoteAgents(): Promise<void> {
  try {
    const data = await fs.readFile(getRemotesPath(), 'utf-8');
    const entries: Array<[string, RemoteAgent]> = JSON.parse(data);
    for (const [id, agent] of entries) {
      remoteAgents.set(id, agent);
    }
  } catch {
    // File doesn't exist or invalid — start with no remotes
  }
}

async function saveRemoteAgents(): Promise<void> {
  const remotesPath = getRemotesPath();
  await fs.mkdir(path.dirname(remotesPath), { recursive: true });
  await fs.writeFile(remotesPath, JSON.stringify(Array.from(remoteAgents.entries()), null, 2));
}

/** Get loaded remote agents (for tray menu) */
export function getRemoteAgentList(): Array<{ id: string } & RemoteAgent> {
  return Array.from(remoteAgents.entries()).map(([id, agent]) => ({ id, ...agent }));
}

/** Called by tray to add a remote agent */
export async function addRemoteAgentFromTray(inviteCode: string): Promise<{ id: string; url: string; room: string } | null> {
  // Inline invite decode to avoid importing SDK at build time
  // Simple decode: try base64url first, fall back to plain room name
  let url: string;
  let room: string;

  try {
    const base64 = inviteCode.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - base64.length % 4) % 4);
    const decoded = Buffer.from(padded, 'base64').toString('utf-8');
    const hashIdx = decoded.indexOf('#');
    if (hashIdx > 0 && (decoded.startsWith('ws://') || decoded.startsWith('wss://'))) {
      url = decoded.substring(0, hashIdx);
      room = decoded.substring(hashIdx + 1);
    } else {
      // Not a full invite — treat as room name on default relay
      url = process.env.ANIMA_DEFAULT_RELAY || 'wss://anima-relay.up.railway.app';
      room = inviteCode;
    }
  } catch {
    url = process.env.ANIMA_DEFAULT_RELAY || 'wss://anima-relay.up.railway.app';
    room = inviteCode;
  }

  const id = room;
  if (remoteAgents.has(id)) return null; // Already connected

  const agent: RemoteAgent = { url, room, label: room };
  remoteAgents.set(id, agent);
  await saveRemoteAgents();

  // Notify renderer
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.send('remote-added', { id, url, room });
  }

  return { id, url, room };
}

/** Called by tray to remove a remote agent */
export async function removeRemoteAgentFromTray(id: string): Promise<void> {
  remoteAgents.delete(id);
  await saveRemoteAgents();

  // Notify renderer
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.send('remote-removed', { id });
  }
}

const SAVE_INTERVAL_MS = 30_000; // Auto-save every 30 seconds

/**
 * Starts the embedded event server, loads evolution data,
 * and sets up IPC handlers for the renderer.
 */
export async function setupIPC(): Promise<AnimaServer> {
  // Load evolution data from disk
  const evoPath = getDefaultEvolutionPath();
  const evoData = await loadEvolutionData(evoPath);
  tracker = new EvolutionTracker(evoData);
  console.log(`[anima] Evolution loaded: ${evoData.totalXP} XP, stage=${evoData.stage}`);

  // Start event server
  server = await startServer({ port: 4444 });
  console.log('[anima] Event server started on ws://localhost:4444');

  // Hook into incoming events to feed into evolution tracker
  hookIntoEventBroadcast(server);

  // Auto-save evolution data periodically
  saveTimer = setInterval(async () => {
    if (dirty && tracker) {
      await saveEvolutionData(evoPath, tracker.getData() as any);
      dirty = false;
    }
  }, SAVE_INTERVAL_MS);

  // IPC handlers for renderer
  ipcMain.handle('get-server-port', () => 4444);

  ipcMain.handle('get-server-status', () => ({
    running: true,
    clientCount: server?.clientCount() ?? 0,
    eventCount: server?.store.size() ?? 0,
  }));

  ipcMain.handle('get-evolution-data', () => {
    return tracker?.getData() ?? null;
  });

  ipcMain.handle('equip-accessory', (_event, accessoryId: string) => {
    if (!tracker) return false;
    const result = tracker.equip(accessoryId);
    if (result) dirty = true;
    return result;
  });

  ipcMain.handle('unequip-accessory', (_event, accessoryId: string) => {
    if (!tracker) return false;
    const result = tracker.unequip(accessoryId);
    if (result) dirty = true;
    return result;
  });

  // --- Interactive overlay IPC ---

  ipcMain.handle('set-interactive', (_event, enabled: boolean) => {
    if (!overlayWindow) return;
    if (enabled) {
      // Make window accept mouse clicks
      overlayWindow.setIgnoreMouseEvents(false);
    } else {
      // Resume click-through with forwarding (hover detection stays active)
      overlayWindow.setIgnoreMouseEvents(true, { forward: true });
    }
  });

  ipcMain.handle('hide-overlay', () => {
    if (overlayWindow) {
      overlayWindow.hide();
    }
  });

  ipcMain.handle('show-overlay', () => {
    if (overlayWindow) {
      overlayWindow.show();
    }
  });

  ipcMain.handle('set-slot-count', (_event, count: number) => {
    if (overlayWindow) {
      resizeForSlots(overlayWindow, count);
    }
  });

  // --- Remote agent management IPC ---

  ipcMain.handle('add-remote-agent', async (_event, inviteCode: string) => {
    return addRemoteAgentFromTray(inviteCode);
  });

  ipcMain.handle('remove-remote-agent', async (_event, id: string) => {
    await removeRemoteAgentFromTray(id);
    return true;
  });

  ipcMain.handle('get-remote-agents', () => {
    return getRemoteAgentList();
  });

  // --- Theme management IPC ---

  ipcMain.handle('get-theme', () => currentThemeId);

  ipcMain.handle('set-theme', async (_event, themeId: string) => {
    await setThemeFromTray(themeId);
    return true;
  });

  // Load saved theme preference
  currentThemeId = await loadThemePreference();
  console.log(`[anima] Theme preference loaded: ${currentThemeId}`);

  // Load saved remotes and notify renderer after window loads
  await loadRemoteAgents();

  ipcMain.handle('focus-terminal', () => {
    // Bring the user's terminal to front
    // On macOS, activate Terminal.app (or iTerm if running)
    if (process.platform === 'darwin') {
      // Try common terminals in order of preference
      exec(`osascript -e '
        tell application "System Events"
          set termApps to {"iTerm2", "iTerm", "Terminal", "Warp", "Alacritty", "kitty", "Hyper"}
          repeat with appName in termApps
            if (name of every process) contains (appName as string) then
              tell application (appName as string) to activate
              return
            end if
          end repeat
          -- Fallback: just activate Terminal
          tell application "Terminal" to activate
        end tell
      '`);
    }
  });

  return server;
}

/** Register a callback for evolution updates (used by tray) */
export function setEvolutionUpdateCallback(cb: (data: any) => void): void {
  onEvolutionUpdate = cb;
}

/** Get current evolution data snapshot */
export function getEvolutionData(): any {
  return tracker?.getData() ?? null;
}

/**
 * Intercepts events flowing through the WebSocket server to feed them
 * into the evolution tracker. On each valid event, updates XP/domain/stage
 * and broadcasts the evolution state to all connected overlay clients.
 */
function hookIntoEventBroadcast(server: AnimaServer) {
  const wss = server.wss;

  wss.on('connection', (ws) => {
    // Send current evolution data on connect (after history)
    if (tracker) {
      const evoMsg = JSON.stringify({
        type: 'evolution',
        data: tracker.getData(),
      });
      ws.send(evoMsg);
    }

    ws.on('message', (raw) => {
      try {
        const parsed = JSON.parse(raw.toString());
        if (parsed.type === 'event' && parsed.event && tracker) {
          const delta = tracker.processEvent(parsed.event as AnimaEvent);
          dirty = true;

          const currentData = tracker.getData();

          // Broadcast evolution update to all WS clients
          const evoUpdate = JSON.stringify({
            type: 'evolution',
            data: currentData,
            delta,
          });
          for (const client of wss.clients) {
            if (client.readyState === 1) { // WebSocket.OPEN
              client.send(evoUpdate);
            }
          }

          // Notify tray menu
          if (onEvolutionUpdate) {
            onEvolutionUpdate(currentData);
          }
        }
      } catch {
        // Ignore parse errors — the main server handler deals with those
      }
    });
  });
}

export async function shutdownIPC() {
  // Save evolution data before quitting
  if (tracker && dirty) {
    try {
      await saveEvolutionData(getDefaultEvolutionPath(), tracker.getData() as any);
    } catch {
      // Swallow — pipes may already be broken during quit
    }
  }

  if (saveTimer) {
    clearInterval(saveTimer);
    saveTimer = null;
  }

  if (server) {
    try {
      await server.close();
    } catch {
      // Swallow — server may already be closed
    }
    server = null;
  }
}
