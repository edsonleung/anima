import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { AgentState, createEvent } from '@anima/protocol';
import { startServer, type AnimaServer } from '@anima/event-server';
import { AnimaClient } from '../src/client.js';
import { encodeInvite, decodeInvite } from '../src/invite.js';

let port = 24444;
function getPort() {
  return port++;
}

describe('AnimaClient', () => {
  let server: AnimaServer;
  let client: AnimaClient;

  afterEach(async () => {
    if (client) {
      client.disconnect();
    }
    if (server) {
      await server.close();
    }
  });

  // ── Connection lifecycle ───────────────────────────────────────

  describe('connection', () => {
    it('connects to the event server', async () => {
      const p = getPort();
      server = await startServer({ port: p });
      client = new AnimaClient({ url: `ws://localhost:${p}`, pingInterval: 0 });

      await client.connect();
      expect(client.isConnected()).toBe(true);
    });

    it('disconnects cleanly', async () => {
      const p = getPort();
      server = await startServer({ port: p });
      client = new AnimaClient({ url: `ws://localhost:${p}`, pingInterval: 0 });

      await client.connect();
      client.disconnect();
      expect(client.isConnected()).toBe(false);
    });

    it('fires onConnect callback', async () => {
      const p = getPort();
      server = await startServer({ port: p });
      client = new AnimaClient({ url: `ws://localhost:${p}`, pingInterval: 0 });

      let connected = false;
      client.onConnect(() => { connected = true; });

      await client.connect();
      expect(connected).toBe(true);
    });

    it('fires onDisconnect callback when server closes', async () => {
      const p = getPort();
      server = await startServer({ port: p });
      client = new AnimaClient({ url: `ws://localhost:${p}`, autoReconnect: false, pingInterval: 0 });

      let disconnected = false;
      client.onDisconnect(() => { disconnected = true; });

      await client.connect();
      await server.close();

      // Wait for disconnect to propagate
      await new Promise((r) => setTimeout(r, 100));
      expect(disconnected).toBe(true);
    });

    it('rejects connect if server is not running', async () => {
      const p = getPort();
      client = new AnimaClient({ url: `ws://localhost:${p}`, autoReconnect: false, pingInterval: 0 });

      await expect(client.connect()).rejects.toThrow();
      expect(client.isConnected()).toBe(false);
    });
  });

  // ── Sending events ────────────────────────────────────────────

  describe('sending', () => {
    it('sends events to the server', async () => {
      const p = getPort();
      server = await startServer({ port: p });
      client = new AnimaClient({ url: `ws://localhost:${p}`, pingInterval: 0 });

      await client.connect();

      const event = createEvent(AgentState.Coding, 'test-sdk', 'session-1', { tool: 'Edit' });
      client.send(event);

      // Allow propagation
      await new Promise((r) => setTimeout(r, 100));
      expect(server.store.size()).toBe(1);
      expect(server.store.getLatest()?.state).toBe(AgentState.Coding);
    });

    it('queues events when disconnected', () => {
      client = new AnimaClient({ pingInterval: 0 });

      const event = createEvent(AgentState.Thinking, 'test-sdk', 'session-1');
      client.send(event);

      expect(client.queueSize()).toBe(1);
      expect(client.isConnected()).toBe(false);
    });

    it('flushes queued events on reconnect', async () => {
      const p = getPort();
      server = await startServer({ port: p });
      client = new AnimaClient({ url: `ws://localhost:${p}`, pingInterval: 0 });

      // Queue events while disconnected
      const event1 = createEvent(AgentState.Coding, 'test-sdk', 'session-1');
      const event2 = createEvent(AgentState.Researching, 'test-sdk', 'session-1');
      client.send(event1);
      client.send(event2);
      expect(client.queueSize()).toBe(2);

      // Connect — should flush
      await client.connect();
      await new Promise((r) => setTimeout(r, 100));

      expect(client.queueSize()).toBe(0);
      expect(server.store.size()).toBe(2);
    });
  });

  // ── Receiving messages ────────────────────────────────────────

  describe('receiving', () => {
    it('receives history on connect', async () => {
      const p = getPort();
      server = await startServer({ port: p });

      // Pre-populate server store
      server.store.push(createEvent(AgentState.Coding, 'test', 'session-1'));
      server.store.push(createEvent(AgentState.Researching, 'test', 'session-1'));

      client = new AnimaClient({ url: `ws://localhost:${p}`, pingInterval: 0 });

      const historyPromise = new Promise<any[]>((resolve) => {
        client.onHistory(resolve);
      });

      await client.connect();
      const history = await historyPromise;

      expect(history).toHaveLength(2);
      expect(history[0].state).toBe(AgentState.Coding);
      expect(history[1].state).toBe(AgentState.Researching);
    });

    it('receives events broadcast by the server', async () => {
      const p = getPort();
      server = await startServer({ port: p });

      // Set up SDK client as consumer
      client = new AnimaClient({ url: `ws://localhost:${p}`, pingInterval: 0 });

      const received: any[] = [];
      client.onEvent((event) => {
        received.push(event);
      });

      await client.connect();

      // Send an event directly to the server store and broadcast manually
      // Instead of using a producer, use the server's own broadcast
      const event = createEvent(AgentState.Deploying, 'adapter', 'session-1');
      server.store.push(event);

      // Broadcast to all clients via the WebSocket server
      const msg = JSON.stringify({ type: 'event', event });
      for (const ws of server.wss.clients) {
        if (ws.readyState === 1) {
          ws.send(msg);
        }
      }

      // Wait for message to arrive
      await new Promise((r) => setTimeout(r, 200));

      expect(received).toHaveLength(1);
      expect(received[0].state).toBe(AgentState.Deploying);
      expect(received[0].source).toBe('adapter');
    });

    it('receives evolution updates from the server', async () => {
      const p = getPort();
      server = await startServer({ port: p });

      client = new AnimaClient({ url: `ws://localhost:${p}`, pingInterval: 0 });

      const received: any[] = [];
      client.onEvolution((data, delta) => {
        received.push({ data, delta });
      });

      await client.connect();

      // Simulate an evolution update from the server
      const evoMsg = JSON.stringify({
        type: 'evolution',
        data: { totalXP: 150, stage: 'juvenile', primaryDomain: 'coder' },
        delta: { xpGained: 3, stageChanged: false },
      });
      for (const ws of server.wss.clients) {
        if (ws.readyState === 1) {
          ws.send(evoMsg);
        }
      }

      await new Promise((r) => setTimeout(r, 200));

      expect(received).toHaveLength(1);
      expect(received[0].data.totalXP).toBe(150);
      expect(received[0].data.stage).toBe('juvenile');
      expect(received[0].delta.xpGained).toBe(3);
    });

    it('fires onError callback on WebSocket errors', async () => {
      const p = getPort();
      client = new AnimaClient({ url: `ws://localhost:${p}`, autoReconnect: false, pingInterval: 0 });

      let errorFired = false;
      client.onError(() => { errorFired = true; });

      try { await client.connect(); } catch { /* expected */ }
      expect(errorFired).toBe(true);
    });
  });

  // ── Auto-reconnect ────────────────────────────────────────────

  describe('auto-reconnect', () => {
    it('reconnects after server closes', async () => {
      const p = getPort();
      server = await startServer({ port: p });
      client = new AnimaClient({
        url: `ws://localhost:${p}`,
        autoReconnect: true,
        baseDelay: 50,
        maxDelay: 100,
        pingInterval: 0,
      });

      await client.connect();
      expect(client.isConnected()).toBe(true);

      // Close and immediately restart server on same port
      await server.close();
      await new Promise((r) => setTimeout(r, 50));
      expect(client.isConnected()).toBe(false);

      server = await startServer({ port: p });
      // Wait for reconnect (50ms base delay + connection time)
      await new Promise((r) => setTimeout(r, 300));
      expect(client.isConnected()).toBe(true);
    });

    it('respects maxRetries', async () => {
      const p = getPort();
      server = await startServer({ port: p });
      client = new AnimaClient({
        url: `ws://localhost:${p}`,
        autoReconnect: true,
        maxRetries: 1,
        baseDelay: 50,
        pingInterval: 0,
      });

      await client.connect();
      await server.close();
      // Don't restart server — reconnect should fail and stop after maxRetries

      await new Promise((r) => setTimeout(r, 500));
      expect(client.isConnected()).toBe(false);
    });

    it('does not reconnect after intentional disconnect', async () => {
      const p = getPort();
      server = await startServer({ port: p });
      client = new AnimaClient({
        url: `ws://localhost:${p}`,
        autoReconnect: true,
        baseDelay: 50,
        pingInterval: 0,
      });

      await client.connect();
      client.disconnect();

      // Wait to confirm no reconnect attempt
      await new Promise((r) => setTimeout(r, 200));
      expect(client.isConnected()).toBe(false);
    });
  });

  // ── Ping/pong ─────────────────────────────────────────────────

  describe('ping/pong', () => {
    it('sends pings to keep connection alive', async () => {
      const p = getPort();
      server = await startServer({ port: p });
      client = new AnimaClient({
        url: `ws://localhost:${p}`,
        pingInterval: 50, // Very short for testing
      });

      await client.connect();
      // Wait long enough for at least one ping
      await new Promise((r) => setTimeout(r, 150));
      // If we're still connected, ping/pong is working
      expect(client.isConnected()).toBe(true);
    });
  });

  // ── Multiple clients ──────────────────────────────────────────

  describe('multiple clients', () => {
    it('multiple clients work independently', async () => {
      const p = getPort();
      server = await startServer({ port: p });

      const client1 = new AnimaClient({ url: `ws://localhost:${p}`, pingInterval: 0 });
      const client2 = new AnimaClient({ url: `ws://localhost:${p}`, pingInterval: 0 });

      await client1.connect();
      await client2.connect();

      expect(client1.isConnected()).toBe(true);
      expect(client2.isConnected()).toBe(true);
      expect(server.clientCount()).toBe(2);

      client1.disconnect();
      expect(client1.isConnected()).toBe(false);
      expect(client2.isConnected()).toBe(true);

      client2.disconnect();
    });
  });

  // ── Edge cases ────────────────────────────────────────────────

  describe('edge cases', () => {
    it('isConnected returns false before connect', () => {
      client = new AnimaClient({ pingInterval: 0 });
      expect(client.isConnected()).toBe(false);
    });

    it('queueSize returns 0 initially', () => {
      client = new AnimaClient({ pingInterval: 0 });
      expect(client.queueSize()).toBe(0);
    });

    it('can override url in connect()', async () => {
      const p = getPort();
      server = await startServer({ port: p });
      client = new AnimaClient({ url: 'ws://localhost:1', autoReconnect: false, pingInterval: 0 });

      // Should connect to the overridden URL, not the original
      await client.connect(`ws://localhost:${p}`);
      expect(client.isConnected()).toBe(true);
    });

    it('disconnect is idempotent', () => {
      client = new AnimaClient({ pingInterval: 0 });
      // Should not throw
      client.disconnect();
      client.disconnect();
      expect(client.isConnected()).toBe(false);
    });
  });

  // ── Room support ─────────────────────────────────────────────────

  describe('room support', () => {
    it('effectiveUrl appends room path when room is set', () => {
      client = new AnimaClient({ url: 'ws://relay.example.com', room: 'clover-abc', pingInterval: 0 });
      expect(client.effectiveUrl).toBe('ws://relay.example.com/room/clover-abc');
    });

    it('effectiveUrl returns bare URL when no room', () => {
      client = new AnimaClient({ url: 'ws://localhost:4444', pingInterval: 0 });
      expect(client.effectiveUrl).toBe('ws://localhost:4444');
    });

    it('effectiveUrl strips trailing slash before appending room', () => {
      client = new AnimaClient({ url: 'ws://relay.example.com/', room: 'test', pingInterval: 0 });
      expect(client.effectiveUrl).toBe('ws://relay.example.com/room/test');
    });

    it('relay() factory creates a room-configured client', () => {
      client = AnimaClient.relay('wss://relay.app', 'clover-123');
      expect(client.effectiveUrl).toBe('wss://relay.app/room/clover-123');
    });

    it('connects to a relay room and receives events', async () => {
      const p = getPort();
      server = await startServer({ port: p, rooms: true });

      // Two clients in the same room
      const producer = new AnimaClient({ url: `ws://localhost:${p}`, room: 'test-room', pingInterval: 0 });
      client = new AnimaClient({ url: `ws://localhost:${p}`, room: 'test-room', pingInterval: 0 });

      await producer.connect();
      await client.connect();

      const received = new Promise<any>((resolve) => {
        client.onEvent(resolve);
      });

      const event = createEvent(AgentState.Coding, 'clover', 'session-1');
      producer.send(event);

      const evt = await received;
      expect(evt.state).toBe(AgentState.Coding);
      expect(evt.source).toBe('clover');

      producer.disconnect();
    });

    it('room isolation: events in room A do not reach room B', async () => {
      const p = getPort();
      server = await startServer({ port: p, rooms: true });

      const clientA = new AnimaClient({ url: `ws://localhost:${p}`, room: 'roomA', pingInterval: 0 });
      client = new AnimaClient({ url: `ws://localhost:${p}`, room: 'roomB', pingInterval: 0 });

      await clientA.connect();
      await client.connect();

      let receivedInB = false;
      client.onEvent(() => { receivedInB = true; });

      const event = createEvent(AgentState.Thinking, 'test', 'session-1');
      clientA.send(event);

      await new Promise((r) => setTimeout(r, 300));
      expect(receivedInB).toBe(false);

      clientA.disconnect();
    });
  });
});

// ── Invite codes ──────────────────────────────────────────────────

describe('Invite codes', () => {
  it('encodes and decodes a full invite', () => {
    const code = encodeInvite('wss://relay.example.com', 'clover-abc123');
    const result = decodeInvite(code);
    expect(result.url).toBe('wss://relay.example.com');
    expect(result.room).toBe('clover-abc123');
  });

  it('round-trips various URLs', () => {
    const cases = [
      { url: 'ws://localhost:8080', room: 'test' },
      { url: 'wss://anima-relay.up.railway.app', room: 'my-agent' },
      { url: 'wss://relay.example.com', room: 'room-with-dashes-123' },
    ];
    for (const { url, room } of cases) {
      const code = encodeInvite(url, room);
      const result = decodeInvite(code);
      expect(result.url).toBe(url);
      expect(result.room).toBe(room);
    }
  });

  it('decodes a plain room name with default relay', () => {
    const result = decodeInvite('clover-abc123', 'wss://relay.example.com');
    expect(result.url).toBe('wss://relay.example.com');
    expect(result.room).toBe('clover-abc123');
  });

  it('throws for plain room name without default relay', () => {
    expect(() => decodeInvite('clover-abc123')).toThrow('no default relay URL');
  });

  it('invite code is URL-safe (no +, /, =)', () => {
    const code = encodeInvite('wss://relay.example.com', 'room-with-special-chars');
    expect(code).not.toMatch(/[+/=]/);
  });

  it('handles codes that look like base64 but are not valid invites', () => {
    // "aGVsbG8" is base64 for "hello" — no '#', no ws:// prefix
    const result = decodeInvite('aGVsbG8', 'wss://default.relay');
    // Should fall through to short code handling
    expect(result.url).toBe('wss://default.relay');
    expect(result.room).toBe('aGVsbG8');
  });
});
