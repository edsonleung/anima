import { BrowserWindow, screen } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OVERLAY_SIZE = 160;
const MARGIN = 20;

export function createOverlayWindow(): BrowserWindow {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;

  const win = new BrowserWindow({
    width: OVERLAY_SIZE,
    height: OVERLAY_SIZE,
    x: screenWidth - OVERLAY_SIZE - MARGIN,
    y: screenHeight - OVERLAY_SIZE - MARGIN,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    focusable: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, '../preload/index.js'),
    },
  });

  // Click-through — mouse events pass to windows behind
  win.setIgnoreMouseEvents(true, { forward: true });

  // Highest z-level — above fullscreen apps
  win.setAlwaysOnTop(true, 'screen-saver');

  // Visible on all workspaces/desktops
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  return win;
}

export const SLOT_SIZE = OVERLAY_SIZE;

/**
 * Resizes the overlay window to accommodate N sprite slots.
 * Keeps the right edge anchored in position.
 */
export function resizeForSlots(win: BrowserWindow, slotCount: number): void {
  const count = Math.max(1, slotCount);
  const newWidth = SLOT_SIZE * count;
  const [currentWidth] = win.getSize();
  const [x, y] = win.getPosition();

  // Adjust x to keep right edge in same position
  const newX = x + currentWidth - newWidth;
  win.setSize(newWidth, OVERLAY_SIZE);
  win.setPosition(Math.max(0, newX), y);
}
