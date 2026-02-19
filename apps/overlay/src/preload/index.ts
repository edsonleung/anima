import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('animaAPI', {
  // Server info
  getServerPort: () => ipcRenderer.invoke('get-server-port'),
  getServerStatus: () => ipcRenderer.invoke('get-server-status'),

  // Evolution
  getEvolutionData: () => ipcRenderer.invoke('get-evolution-data'),
  equipAccessory: (id: string) => ipcRenderer.invoke('equip-accessory', id),
  unequipAccessory: (id: string) => ipcRenderer.invoke('unequip-accessory', id),

  // Listen for tray-initiated accessory toggles
  onAccessoryToggle: (cb: (data: { id: string; action: string }) => void) => {
    ipcRenderer.on('accessory-toggle', (_event, data) => cb(data));
  },

  // Interactive overlay controls
  setInteractive: (enabled: boolean) => ipcRenderer.invoke('set-interactive', enabled),
  focusTerminal: () => ipcRenderer.invoke('focus-terminal'),
  hideOverlay: () => ipcRenderer.invoke('hide-overlay'),
  showOverlay: () => ipcRenderer.invoke('show-overlay'),
  setSlotCount: (count: number) => ipcRenderer.invoke('set-slot-count', count),

  // Remote agent management
  addRemoteAgent: (inviteCode: string) => ipcRenderer.invoke('add-remote-agent', inviteCode),
  removeRemoteAgent: (id: string) => ipcRenderer.invoke('remove-remote-agent', id),
  getRemoteAgents: () => ipcRenderer.invoke('get-remote-agents'),

  // Listen for remote agent changes
  onRemoteAdded: (cb: (data: { id: string; url: string; room: string }) => void) => {
    ipcRenderer.on('remote-added', (_event, data) => cb(data));
  },
  onRemoteRemoved: (cb: (data: { id: string }) => void) => {
    ipcRenderer.on('remote-removed', (_event, data) => cb(data));
  },

  // Theme management
  getTheme: () => ipcRenderer.invoke('get-theme'),
  setTheme: (themeId: string) => ipcRenderer.invoke('set-theme', themeId),
  onThemeChanged: (cb: (themeId: string) => void) => {
    ipcRenderer.on('theme-changed', (_event, themeId) => cb(themeId));
  },
});
