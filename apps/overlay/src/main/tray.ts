import { Tray, Menu, nativeImage, app, BrowserWindow, screen, ipcMain, dialog } from 'electron';
import { ACCESSORIES } from '@anima/evolution';
import { getRemoteAgentList, addRemoteAgentFromTray, removeRemoteAgentFromTray, getCurrentThemeId, setThemeFromTray } from './ipc.js';

const OVERLAY_SIZE = 160;
const MARGIN = 20;

type Corner = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

let trayRef: Tray | null = null;

/**
 * Creates the system tray with position controls, evolution stats,
 * and accessory management.
 */
function createTrayIcon(): Electron.NativeImage {
  // Create a 16x16 tray icon using raw RGBA pixel buffer.
  // SVG data URLs can be unreliable on some macOS + Electron combos,
  // so we draw a simple face with raw pixels instead.
  const size = 16;
  const buf = Buffer.alloc(size * size * 4, 0); // RGBA, all transparent

  function setPixel(x: number, y: number, r: number, g: number, b: number, a: number) {
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    const i = (y * size + x) * 4;
    buf[i] = r; buf[i+1] = g; buf[i+2] = b; buf[i+3] = a;
  }

  // Draw a filled circle (face)
  const cx = 7.5, cy = 7.5, r = 7;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx, dy = y - cy;
      if (dx*dx + dy*dy <= r*r) {
        setPixel(x, y, 0, 0, 0, 255); // Black fill
      }
    }
  }

  // Eyes (white dots)
  for (const [ex, ey] of [[5,6],[10,6]]) {
    setPixel(ex, ey, 255, 255, 255, 255);
    setPixel(ex+1, ey, 255, 255, 255, 255);
    setPixel(ex, ey+1, 255, 255, 255, 255);
    setPixel(ex+1, ey+1, 255, 255, 255, 255);
  }

  // Smile (white arc)
  for (const [sx, sy] of [[5,10],[6,11],[7,11],[8,11],[9,11],[10,10]]) {
    setPixel(sx, sy, 255, 255, 255, 255);
  }

  const icon = nativeImage.createFromBuffer(buf, { width: size, height: size });
  icon.setTemplateImage(true); // macOS: adapts to light/dark menu bar
  return icon;
}

export function createTray(overlayWindow: BrowserWindow): Tray {
  const icon = createTrayIcon();
  const tray = new Tray(icon);
  trayRef = tray;

  tray.setToolTip('Anima — Your AI Companion');

  // On macOS, setContextMenu() makes the tray open the menu on left-click
  // automatically. No explicit click handler needed — Electron handles it.

  function moveToCorner(corner: Corner) {
    const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize;
    const positions: Record<Corner, [number, number]> = {
      'bottom-right': [sw - OVERLAY_SIZE - MARGIN, sh - OVERLAY_SIZE - MARGIN],
      'bottom-left': [MARGIN, sh - OVERLAY_SIZE - MARGIN],
      'top-right': [sw - OVERLAY_SIZE - MARGIN, MARGIN],
      'top-left': [MARGIN, MARGIN],
    };
    const [x, y] = positions[corner];
    overlayWindow.setPosition(x, y);
  }

  // Build initial menu (will be rebuilt when evolution data changes)
  rebuildMenu(tray, overlayWindow, moveToCorner, null);

  // Listen for evolution data updates to rebuild menu with stats
  ipcMain.on('evolution-updated', (_event, data) => {
    rebuildMenu(tray, overlayWindow, moveToCorner, data);
  });

  return tray;
}

/**
 * Shows a small input dialog for entering an invite code.
 * Returns the entered code, or null if cancelled.
 */
async function showInviteCodeDialog(parentWindow: BrowserWindow): Promise<string | null> {
  return new Promise((resolve) => {
    const inputWin = new BrowserWindow({
      width: 360,
      height: 140,
      parent: parentWindow,
      modal: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      title: 'Connect Remote Agent',
      webPreferences: {
        contextIsolation: false,
        nodeIntegration: true,
      },
    });

    // Remove menu bar on Windows/Linux
    inputWin.setMenuBarVisibility(false);

    const html = `<!DOCTYPE html>
<html><head><style>
  body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 16px; background: #1a1a2e; color: #fff; }
  input { width: 100%; padding: 8px; border-radius: 6px; border: 1px solid #444; background: #16213e; color: #fff; font-size: 14px; box-sizing: border-box; }
  input:focus { outline: none; border-color: #5B8DEE; }
  .buttons { margin-top: 12px; text-align: right; }
  button { padding: 6px 16px; border-radius: 6px; border: none; cursor: pointer; font-size: 13px; margin-left: 8px; }
  .cancel { background: #333; color: #ccc; }
  .connect { background: #5B8DEE; color: #fff; }
  label { font-size: 13px; display: block; margin-bottom: 6px; color: #aaa; }
</style></head><body>
  <label>Enter invite code or room name:</label>
  <input id="code" autofocus placeholder="e.g. clover-abc123 or base64 invite" />
  <div class="buttons">
    <button class="cancel" onclick="cancel()">Cancel</button>
    <button class="connect" onclick="submit()">Connect</button>
  </div>
  <script>
    const { ipcRenderer } = require('electron');
    const input = document.getElementById('code');
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); if (e.key === 'Escape') cancel(); });
    function submit() { const v = input.value.trim(); if (v) ipcRenderer.send('invite-code-result', v); }
    function cancel() { ipcRenderer.send('invite-code-result', null); }
  </script>
</body></html>`;

    inputWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

    const handler = (_event: any, code: string | null) => {
      ipcMain.removeListener('invite-code-result', handler);
      inputWin.close();
      resolve(code);
    };

    ipcMain.on('invite-code-result', handler);

    inputWin.on('closed', () => {
      ipcMain.removeListener('invite-code-result', handler);
      resolve(null);
    });
  });
}

/**
 * Rebuilds the tray context menu with current evolution data.
 */
function rebuildMenu(
  tray: Tray,
  overlayWindow: BrowserWindow,
  moveToCorner: (corner: Corner) => void,
  evoData: any,
) {
  const stageLabels: Record<string, string> = {
    hatchling: 'Hatchling',
    juvenile: 'Juvenile',
    adult: 'Adult',
    veteran: 'Veteran',
    master: 'Master',
  };

  const domainLabels: Record<string, string> = {
    coder: 'Coder',
    scholar: 'Scholar',
    guardian: 'Guardian',
    engineer: 'Engineer',
    generalist: 'Generalist',
  };

  const items: Electron.MenuItemConstructorOptions[] = [
    { label: 'Anima v0.1.0', enabled: false },
    { type: 'separator' },
  ];

  // Evolution stats section
  if (evoData) {
    const stage = stageLabels[evoData.stage] || evoData.stage;
    const domain = domainLabels[evoData.primaryDomain] || evoData.primaryDomain;

    items.push(
      { label: `${stage} — ${evoData.totalXP} XP`, enabled: false },
      { label: `Domain: ${domain}`, enabled: false },
    );

    // Unlocked accessories submenu
    const unlockedIds = evoData.unlockedAccessories || [];
    const equippedIds = evoData.equippedAccessories || [];

    if (unlockedIds.length > 0) {
      const activeTheme = getCurrentThemeId();
      const accessoryItems: Electron.MenuItemConstructorOptions[] = ACCESSORIES
        .filter(a => a.theme === activeTheme && unlockedIds.includes(a.id))
        .map(a => ({
          label: `${equippedIds.includes(a.id) ? '✓ ' : '  '}${a.name}`,
          click: () => {
            if (equippedIds.includes(a.id)) {
              // Unequip via IPC
              overlayWindow.webContents.send('accessory-toggle', { id: a.id, action: 'unequip' });
            } else {
              overlayWindow.webContents.send('accessory-toggle', { id: a.id, action: 'equip' });
            }
          },
        }));

      items.push({
        label: 'Accessories',
        submenu: accessoryItems,
      });
    }

    items.push({ type: 'separator' });
  }

  // Remote Agents submenu
  const remoteAgents = getRemoteAgentList();
  const remoteItems: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'Connect (Invite Code)...',
      click: async () => {
        // Show a simple input dialog using Electron's prompt-like approach
        // We'll use a small BrowserWindow with a text field
        const result = await showInviteCodeDialog(overlayWindow);
        if (result) {
          await addRemoteAgentFromTray(result);
          // Rebuild menu to show new remote
          rebuildMenu(tray, overlayWindow, moveToCorner, evoData);
        }
      },
    },
  ];

  if (remoteAgents.length > 0) {
    remoteItems.push({ type: 'separator' });
    for (const agent of remoteAgents) {
      remoteItems.push({
        label: agent.label || agent.room,
        submenu: [
          { label: `Room: ${agent.room}`, enabled: false },
          { label: `URL: ${agent.url}`, enabled: false },
          {
            label: 'Disconnect',
            click: async () => {
              await removeRemoteAgentFromTray(agent.id);
              rebuildMenu(tray, overlayWindow, moveToCorner, evoData);
            },
          },
        ],
      });
    }
  }

  items.push({
    label: 'Remote Agents',
    submenu: remoteItems,
  });
  items.push({ type: 'separator' });

  // Theme selector
  const currentTheme = getCurrentThemeId();
  const themes = [
    { id: 'claude-droid', label: 'Claude Droid' },
    { id: 'pixel-pet', label: 'Pixel Pet' },
    { id: 'rpg-hero', label: 'RPG Hero' },
  ];
  items.push({
    label: 'Theme',
    submenu: themes.map(t => ({
      label: t.label,
      type: 'radio' as const,
      checked: currentTheme === t.id,
      click: async () => {
        await setThemeFromTray(t.id);
        rebuildMenu(tray, overlayWindow, moveToCorner, evoData);
      },
    })),
  });
  items.push({ type: 'separator' });

  // Position controls
  items.push({
    label: 'Position',
    submenu: [
      { label: 'Bottom Right', click: () => moveToCorner('bottom-right') },
      { label: 'Bottom Left', click: () => moveToCorner('bottom-left') },
      { label: 'Top Right', click: () => moveToCorner('top-right') },
      { label: 'Top Left', click: () => moveToCorner('top-left') },
    ],
  });

  items.push(
    { type: 'separator' },
    {
      label: 'Launch at Login',
      type: 'checkbox',
      checked: app.getLoginItemSettings().openAtLogin,
      click: (menuItem) => {
        app.setLoginItemSettings({ openAtLogin: menuItem.checked, openAsHidden: true });
      },
    },
    {
      label: 'Toggle Visibility',
      click: () => {
        if (overlayWindow.isVisible()) {
          overlayWindow.hide();
        } else {
          overlayWindow.show();
        }
      },
    },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  );

  const contextMenu = Menu.buildFromTemplate(items);
  tray.setContextMenu(contextMenu);
}

/**
 * Updates the tray menu with fresh evolution data.
 * Called from the main process when evolution state changes.
 */
export function updateTrayEvolution(evoData: any, overlayWindow: BrowserWindow) {
  if (!trayRef) return;

  const moveToCorner = (corner: Corner) => {
    const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize;
    const positions: Record<Corner, [number, number]> = {
      'bottom-right': [sw - OVERLAY_SIZE - MARGIN, sh - OVERLAY_SIZE - MARGIN],
      'bottom-left': [MARGIN, sh - OVERLAY_SIZE - MARGIN],
      'top-right': [sw - OVERLAY_SIZE - MARGIN, MARGIN],
      'top-left': [MARGIN, MARGIN],
    };
    const [x, y] = positions[corner];
    overlayWindow.setPosition(x, y);
  };

  rebuildMenu(trayRef, overlayWindow, moveToCorner, evoData);
}
