import { app, BrowserWindow, globalShortcut } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createOverlayWindow } from './overlay-window.js';
import { createTray, updateTrayEvolution } from './tray.js';
import { setupIPC, shutdownIPC, setEvolutionUpdateCallback, getEvolutionData, setOverlayWindow } from './ipc.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Suppress EPIPE errors that occur when stdout/stderr pipes break during quit
process.stdout?.on?.('error', () => {});
process.stderr?.on?.('error', () => {});

let mainWindow: BrowserWindow | null = null;

// Keep a global reference to the tray to prevent garbage collection
let trayRef: Electron.Tray | null = null;

function getHtmlPath() {
  return path.join(__dirname, '../../src/renderer/index.html');
}

function createWindow() {
  mainWindow = createOverlayWindow();
  mainWindow.loadFile(getHtmlPath());

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Log renderer crashes for debugging
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('[anima] Renderer crashed:', details.reason);
  });

  mainWindow.webContents.on('did-fail-load', (_event, code, desc) => {
    console.error('[anima] Failed to load:', code, desc);
  });

  return mainWindow;
}

app.whenReady().then(async () => {
  // Start the embedded event server + load evolution data
  await setupIPC();

  // Create the transparent overlay window
  createWindow();

  // Wire overlay window to IPC for interactive features
  setOverlayWindow(mainWindow!);

  // Create system tray — store global ref to prevent GC
  trayRef = createTray(mainWindow!);

  // Wire evolution updates → tray menu refresh
  setEvolutionUpdateCallback((data) => {
    if (mainWindow) {
      updateTrayEvolution(data, mainWindow);
    }
  });

  // Initial tray update with current evolution data
  const evoData = getEvolutionData();
  if (evoData && mainWindow) {
    updateTrayEvolution(evoData, mainWindow);
  }

  // Auto-launch at login (default: on)
  // Users can toggle via tray menu
  const loginSettings = app.getLoginItemSettings();
  if (!loginSettings.openAtLogin) {
    app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true });
  }

  // Global shortcut: Cmd+Shift+A to toggle overlay visibility
  globalShortcut.register('CommandOrControl+Shift+A', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
      }
    }
  });

  // macOS: don't show dock icon for an overlay
  if (process.platform === 'darwin') {
    app.dock?.hide();
  }

  console.log('[anima] Overlay started. Event server on ws://localhost:4444');
  console.log('[anima] Toggle visibility: Cmd+Shift+A or click tray icon');
});

// Don't quit when all windows close — tray keeps app alive
app.on('window-all-closed', () => {
  // Intentionally empty — tray app stays alive
});

// Recreate window when app is activated
app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

app.on('before-quit', async () => {
  try {
    globalShortcut.unregisterAll();
    await shutdownIPC();
  } catch {
    // Swallow errors during shutdown — pipes may already be broken
  }
});
