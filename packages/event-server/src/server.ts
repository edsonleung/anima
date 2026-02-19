import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { validateEvent, type AnimaEvent, type AnimaMessage } from '@anima/protocol';
import { EventStore } from './store.js';
import { Room } from './room.js';

export interface AnimaServerOptions {
  port?: number;
  bufferSize?: number;
  /** Enable room-based routing for relay mode. Default: false (flat broadcast). */
  rooms?: boolean;
  /** Maximum number of rooms allowed (relay mode only). Default: 100. */
  maxRooms?: number;
}

export interface AnimaServer {
  /** The underlying WebSocket server. */
  wss: WebSocketServer;
  /** The event store (ring buffer) — default room in relay mode. */
  store: EventStore;
  /** Gracefully shut down the server. */
  close(): Promise<void>;
  /** Number of currently connected clients (across all rooms). */
  clientCount(): number;
  /** Number of active rooms (relay mode only). */
  roomCount(): number;
  /** Get a room by ID (relay mode only). Returns undefined in flat mode. */
  getRoom(id: string): Room | undefined;
  /** The underlying HTTP server (relay mode only, null in flat mode). */
  httpServer: http.Server | null;
}

const DEFAULT_PORT = 4444;

/**
 * Handles a single WebSocket connection within a room context.
 * Shared between flat mode (single implicit room) and relay mode (named rooms).
 */
function handleConnection(
  ws: WebSocket,
  store: EventStore,
  clients: Set<WebSocket>,
): void {
  // Send buffered history to new client
  const historyMsg: AnimaMessage = { type: 'history', events: store.getAll() };
  ws.send(JSON.stringify(historyMsg));

  ws.on('message', (raw: Buffer | string) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw.toString());
    } catch {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid JSON' }));
      return;
    }

    // Handle ping/pong
    if (typeof parsed === 'object' && parsed !== null && (parsed as Record<string, unknown>).type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong' }));
      return;
    }

    // Expect { type: 'event', event: AnimaEvent }
    const msg = parsed as Record<string, unknown>;
    if (msg.type !== 'event' || !msg.event) {
      ws.send(JSON.stringify({ type: 'error', message: 'Expected { type: "event", event: AnimaEvent }' }));
      return;
    }

    const validationError = validateEvent(msg.event);
    if (validationError) {
      ws.send(JSON.stringify({ type: 'error', message: validationError }));
      return;
    }

    const event = msg.event as AnimaEvent;
    store.push(event);

    // Broadcast to all OTHER connected clients in the same room
    const outMsg = JSON.stringify({ type: 'event', event } satisfies AnimaMessage);
    for (const client of clients) {
      if (client !== ws && client.readyState === WebSocket.OPEN) {
        client.send(outMsg);
      }
    }
  });
}

/**
 * Starts a flat (non-room) server — backward compatible with the original behavior.
 * All clients share a single broadcast channel.
 */
function startFlatServer(port: number, bufferSize?: number): Promise<AnimaServer> {
  const store = new EventStore(bufferSize);

  return new Promise((resolve, reject) => {
    const wss = new WebSocketServer({ port }, () => {
      resolve(server);
    });

    wss.on('error', reject);

    wss.on('connection', (ws: WebSocket) => {
      handleConnection(ws, store, wss.clients);
    });

    const server: AnimaServer = {
      wss,
      store,
      httpServer: null,
      close() {
        return new Promise<void>((res) => {
          for (const client of wss.clients) {
            client.close();
          }
          wss.close(() => res());
        });
      },
      clientCount() {
        return wss.clients.size;
      },
      roomCount() {
        return 0;
      },
      getRoom() {
        return undefined;
      },
    };
  });
}

/**
 * Starts a room-based relay server.
 * Clients connect to /room/<id> to join a specific room.
 * Rooms are created on first connection and cleaned up when empty.
 */
function startRelayServer(port: number, bufferSize?: number, maxRooms = 100): Promise<AnimaServer> {
  const rooms = new Map<string, Room>();
  const defaultStore = new EventStore(bufferSize); // For the default room
  const wss = new WebSocketServer({ noServer: true });

  function getOrCreateRoom(id: string): Room | null {
    let room = rooms.get(id);
    if (room) return room;

    // Check room cap
    if (rooms.size >= maxRooms) return null;

    room = new Room(id, bufferSize);
    rooms.set(id, room);
    return room;
  }

  function cleanupRoom(id: string) {
    const room = rooms.get(id);
    if (room && room.isEmpty()) {
      rooms.delete(id);
    }
  }

  const httpServer = http.createServer((req, res) => {
    // CORS headers for cross-origin HTTP event posting
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    // Health check endpoint
    if (req.method === 'GET' && (req.url === '/' || req.url === '/health')) {
      let totalClients = 0;
      for (const room of rooms.values()) {
        totalClients += room.clientCount();
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'ok',
        rooms: rooms.size,
        clients: totalClients,
      }));
      return;
    }

    // HTTP event endpoint: POST /room/<id>/event
    // Body: { state, agentId?, sessionId?, metadata? }
    // This lets any agent emit events with a simple HTTP POST — no WebSocket needed.
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathParts = url.pathname.split('/').filter(Boolean);

    if (req.method === 'POST' && pathParts.length >= 3 && pathParts[0] === 'room' && pathParts[2] === 'event') {
      const roomId = pathParts[1];

      let body = '';
      req.on('data', (chunk: Buffer) => { body += chunk.toString(); });
      req.on('end', () => {
        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(body);
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid JSON' }));
          return;
        }

        // Build a full AnimaEvent from the shorthand body.
        // Accepts either full protocol fields (version, source, sessionId)
        // or friendly shorthand (agentId → source, state is required).
        const event: Record<string, unknown> = {
          state: parsed.state,
          source: (parsed.source || parsed.agentId || 'remote') as string,
          sessionId: (parsed.sessionId || 'http') as string,
          timestamp: (parsed.timestamp || Date.now()) as number,
          version: (parsed.version || '1') as string,
        };
        if (parsed.metadata) {
          event.metadata = parsed.metadata;
        }

        const validationError = validateEvent(event);
        if (validationError) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: validationError }));
          return;
        }

        // Get or create the room and broadcast
        const room = getOrCreateRoom(roomId);
        if (!room) {
          res.writeHead(429, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Too many rooms' }));
          return;
        }

        room.store.push(event as unknown as import('@anima/protocol').AnimaEvent);
        const outMsg = JSON.stringify({ type: 'event', event });
        room.broadcast(outMsg);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      });
      return;
    }

    res.writeHead(404);
    res.end();
  });

  httpServer.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    const pathParts = url.pathname.split('/').filter(Boolean);

    let roomId: string;
    if (pathParts.length >= 2 && pathParts[0] === 'room') {
      roomId = pathParts[1];
    } else {
      // Default room for connections to /
      roomId = '__default__';
    }

    const room = getOrCreateRoom(roomId);
    if (!room) {
      // Too many rooms — reject connection
      socket.write('HTTP/1.1 429 Too Many Rooms\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      room.addClient(ws);
      handleConnection(ws, room.store, room.clients);

      ws.on('close', () => {
        room.removeClient(ws);
        cleanupRoom(roomId);
      });
    });
  });

  return new Promise((resolve, reject) => {
    httpServer.on('error', reject);

    httpServer.listen(port, () => {
      resolve(server);
    });

    const server: AnimaServer = {
      wss,
      store: defaultStore,
      httpServer,
      close() {
        return new Promise<void>((res) => {
          // Close all room clients
          for (const room of rooms.values()) {
            for (const client of room.clients) {
              client.close();
            }
          }
          wss.close();
          httpServer.close(() => res());
        });
      },
      clientCount() {
        let total = 0;
        for (const room of rooms.values()) {
          total += room.clientCount();
        }
        return total;
      },
      roomCount() {
        return rooms.size;
      },
      getRoom(id: string) {
        return rooms.get(id);
      },
    };
  });
}

/**
 * Creates and starts the Anima event relay server.
 *
 * In flat mode (default): accepts AnimaEvents from adapters, validates them,
 * and broadcasts to all other clients (overlays). Backward compatible.
 *
 * In relay mode (rooms: true): routes connections to named rooms via URL paths.
 * e.g., ws://host:port/room/clover-abc123
 */
export function startServer(options: AnimaServerOptions = {}): Promise<AnimaServer> {
  const port = options.port ?? DEFAULT_PORT;

  if (options.rooms) {
    return startRelayServer(port, options.bufferSize, options.maxRooms);
  }
  return startFlatServer(port, options.bufferSize);
}
