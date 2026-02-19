import WebSocket from 'ws';
import type { AnimaEvent, AnimaEventMetadata } from '@anima/protocol';

const DEFAULT_URL = 'ws://localhost:4444';
const DEFAULT_PING_INTERVAL_MS = 30_000;
const DEFAULT_MAX_RETRIES = Infinity;
const DEFAULT_BASE_DELAY_MS = 1_000;
const DEFAULT_MAX_DELAY_MS = 30_000;

export interface AnimaClientOptions {
  /** WebSocket URL. Default: ws://localhost:4444 */
  url?: string;
  /** Room ID for relay connections. When set, appends /room/<id> to the URL. */
  room?: string;
  /** Enable auto-reconnect on disconnect. Default: true */
  autoReconnect?: boolean;
  /** Max reconnect attempts. Default: Infinity */
  maxRetries?: number;
  /** Base delay for exponential backoff in ms. Default: 1000 */
  baseDelay?: number;
  /** Max delay cap for backoff in ms. Default: 30000 */
  maxDelay?: number;
  /** Ping interval in ms. 0 to disable. Default: 30000 */
  pingInterval?: number;
}

export type EventCallback = (event: AnimaEvent) => void;
export type EvolutionCallback = (data: any, delta?: any) => void;
export type HistoryCallback = (events: AnimaEvent[]) => void;
export type ConnectionCallback = () => void;
export type ErrorCallback = (error: Error) => void;

/**
 * WebSocket client for the Anima event server.
 *
 * Features:
 * - Auto-reconnect with exponential backoff
 * - Event queue: events sent while disconnected are buffered and flushed on reconnect
 * - Ping/pong keepalive
 * - Typed callbacks for events, evolution updates, and history replay
 */
export class AnimaClient {
  private url: string;
  private room: string | undefined;
  private autoReconnect: boolean;
  private maxRetries: number;
  private baseDelay: number;
  private maxDelay: number;
  private pingIntervalMs: number;

  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private intentionalClose = false;
  private _connected = false;

  /** Queue of events to send when connection is restored. */
  private queue: AnimaEvent[] = [];

  // Callbacks
  private eventCallbacks: EventCallback[] = [];
  private evolutionCallbacks: EvolutionCallback[] = [];
  private historyCallbacks: HistoryCallback[] = [];
  private connectCallbacks: ConnectionCallback[] = [];
  private disconnectCallbacks: ConnectionCallback[] = [];
  private errorCallbacks: ErrorCallback[] = [];

  constructor(options: AnimaClientOptions = {}) {
    this.url = options.url ?? DEFAULT_URL;
    this.room = options.room;
    this.autoReconnect = options.autoReconnect ?? true;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.baseDelay = options.baseDelay ?? DEFAULT_BASE_DELAY_MS;
    this.maxDelay = options.maxDelay ?? DEFAULT_MAX_DELAY_MS;
    this.pingIntervalMs = options.pingInterval ?? DEFAULT_PING_INTERVAL_MS;
  }

  /**
   * Creates a client pre-configured for a remote relay connection.
   * Convenience factory for agent authors.
   *
   * @example
   * const anima = AnimaClient.relay('wss://relay.example.com', 'clover-abc123');
   * await anima.connect();
   * anima.send(createEvent(AgentState.Thinking, 'clover', 'session-1'));
   */
  static relay(relayUrl: string, room: string, options?: Partial<AnimaClientOptions>): AnimaClient {
    return new AnimaClient({ url: relayUrl, room, ...options });
  }

  /** The effective WebSocket URL including room path if set. */
  get effectiveUrl(): string {
    if (!this.room) return this.url;
    const base = this.url.endsWith('/') ? this.url.slice(0, -1) : this.url;
    return `${base}/room/${this.room}`;
  }

  /** Whether the client is currently connected. */
  isConnected(): boolean {
    return this._connected;
  }

  /** Number of events waiting in the queue. */
  queueSize(): number {
    return this.queue.length;
  }

  // ── Connection lifecycle ─────────────────────────────────────────

  /**
   * Opens a WebSocket connection to the event server.
   * Resolves when the connection is established.
   */
  connect(url?: string): Promise<void> {
    if (url) this.url = url;
    this.intentionalClose = false;
    this.reconnectAttempts = 0;

    return new Promise<void>((resolve, reject) => {
      this.createConnection(resolve, reject);
    });
  }

  /**
   * Gracefully closes the connection. Stops auto-reconnect.
   */
  disconnect(): void {
    this.intentionalClose = true;
    this.stopPing();
    this.clearReconnectTimer();

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this._connected = false;
  }

  /**
   * Sends an AnimaEvent to the server.
   * If disconnected, queues the event for delivery on reconnect.
   */
  send(event: AnimaEvent): void {
    const msg = JSON.stringify({ type: 'event', event });

    if (this._connected && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(msg);
    } else {
      this.queue.push(event);
    }
  }

  // ── Callback registration ────────────────────────────────────────

  /** Called when an event is received from the server. */
  onEvent(cb: EventCallback): void {
    this.eventCallbacks.push(cb);
  }

  /** Called when an evolution update is received. */
  onEvolution(cb: EvolutionCallback): void {
    this.evolutionCallbacks.push(cb);
  }

  /** Called when history replay is received on connect. */
  onHistory(cb: HistoryCallback): void {
    this.historyCallbacks.push(cb);
  }

  /** Called when the connection is established (including reconnects). */
  onConnect(cb: ConnectionCallback): void {
    this.connectCallbacks.push(cb);
  }

  /** Called when the connection is lost. */
  onDisconnect(cb: ConnectionCallback): void {
    this.disconnectCallbacks.push(cb);
  }

  /** Called on WebSocket errors. */
  onError(cb: ErrorCallback): void {
    this.errorCallbacks.push(cb);
  }

  // ── Internal ─────────────────────────────────────────────────────

  private createConnection(
    resolve?: (value: void) => void,
    reject?: (reason: unknown) => void,
  ): void {
    try {
      this.ws = new WebSocket(this.effectiveUrl);
    } catch (err) {
      reject?.(err);
      return;
    }

    this.ws.on('open', () => {
      this._connected = true;
      this.reconnectAttempts = 0;
      this.startPing();
      this.flushQueue();

      for (const cb of this.connectCallbacks) cb();
      resolve?.();
    });

    this.ws.on('message', (raw: Buffer | string) => {
      this.handleMessage(raw);
    });

    this.ws.on('close', () => {
      this._connected = false;
      this.stopPing();

      for (const cb of this.disconnectCallbacks) cb();

      if (!this.intentionalClose && this.autoReconnect) {
        this.scheduleReconnect();
      }
    });

    this.ws.on('error', (err: Error) => {
      for (const cb of this.errorCallbacks) cb(err);
      // If this was the initial connect, reject the promise
      if (resolve) {
        reject?.(err);
        resolve = undefined;
        reject = undefined;
      }
    });
  }

  private handleMessage(raw: Buffer | string): void {
    let parsed: any;
    try {
      parsed = JSON.parse(raw.toString());
    } catch {
      return;
    }

    switch (parsed.type) {
      case 'event':
        if (parsed.event) {
          for (const cb of this.eventCallbacks) cb(parsed.event);
        }
        break;
      case 'evolution':
        for (const cb of this.evolutionCallbacks) cb(parsed.data, parsed.delta);
        break;
      case 'history':
        if (Array.isArray(parsed.events)) {
          for (const cb of this.historyCallbacks) cb(parsed.events);
        }
        break;
      case 'pong':
        // Keepalive response — no action needed
        break;
    }
  }

  private flushQueue(): void {
    while (this.queue.length > 0 && this._connected && this.ws?.readyState === WebSocket.OPEN) {
      const event = this.queue.shift()!;
      this.ws.send(JSON.stringify({ type: 'event', event }));
    }
  }

  private startPing(): void {
    if (this.pingIntervalMs <= 0) return;

    this.pingTimer = setInterval(() => {
      if (this._connected && this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'ping' }));
      }
    }, this.pingIntervalMs);
  }

  private stopPing(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxRetries) return;

    const delay = Math.min(
      this.baseDelay * Math.pow(2, this.reconnectAttempts),
      this.maxDelay,
    );
    this.reconnectAttempts++;

    this.reconnectTimer = setTimeout(() => {
      this.createConnection();
    }, delay);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}
