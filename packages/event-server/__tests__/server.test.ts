import { describe, it, expect, afterEach } from 'vitest';
import WebSocket from 'ws';
import { AgentState, createEvent } from '@anima/protocol';
import { startServer, type AnimaServer } from '../src/server.js';
import { EventStore } from '../src/store.js';

let port = 14444;
function getPort() {
  return port++;
}

/**
 * Creates a connected client with a message queue.
 * Messages that arrive before nextMessage() is called get buffered.
 */
function createClient(urlOrPort: string | number): Promise<{
  ws: WebSocket;
  nextMessage: () => Promise<any>;
  close: () => void;
}> {
  const url = typeof urlOrPort === 'number' ? `ws://localhost:${urlOrPort}` : urlOrPort;

  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const messageQueue: any[] = [];
    let waitingResolve: ((msg: any) => void) | null = null;

    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (waitingResolve) {
        const r = waitingResolve;
        waitingResolve = null;
        r(msg);
      } else {
        messageQueue.push(msg);
      }
    });

    ws.on('open', () => {
      resolve({
        ws,
        nextMessage() {
          if (messageQueue.length > 0) {
            return Promise.resolve(messageQueue.shift()!);
          }
          return new Promise((res) => {
            waitingResolve = res;
          });
        },
        close() {
          ws.close();
        },
      });
    });

    ws.on('error', reject);
  });
}

describe('EventStore', () => {
  it('stores and retrieves events', () => {
    const store = new EventStore(5);
    const event = createEvent(AgentState.Coding, 'test', 'session-1');
    store.push(event);
    expect(store.size()).toBe(1);
    expect(store.getLatest()).toEqual(event);
  });

  it('respects max buffer size', () => {
    const store = new EventStore(3);
    for (let i = 0; i < 5; i++) {
      store.push(createEvent(AgentState.Coding, 'test', `s-${i}`));
    }
    expect(store.size()).toBe(3);
    expect(store.getAll().map((e) => e.sessionId)).toEqual(['s-2', 's-3', 's-4']);
  });

  it('clear empties the buffer', () => {
    const store = new EventStore();
    store.push(createEvent(AgentState.Idle, 'test', 's-1'));
    store.clear();
    expect(store.size()).toBe(0);
    expect(store.getLatest()).toBeUndefined();
  });
});

describe('AnimaServer (flat mode)', () => {
  let server: AnimaServer;

  afterEach(async () => {
    if (server) {
      await server.close();
    }
  });

  it('starts and accepts connections', async () => {
    const p = getPort();
    server = await startServer({ port: p });
    const client = await createClient(p);
    expect(server.clientCount()).toBe(1);
    client.close();
  });

  it('sends history to new clients', async () => {
    const p = getPort();
    server = await startServer({ port: p });

    const event = createEvent(AgentState.Coding, 'test', 'session-1');
    server.store.push(event);

    const client = await createClient(p);
    const msg = await client.nextMessage();

    expect(msg.type).toBe('history');
    expect(msg.events).toHaveLength(1);
    expect(msg.events[0].state).toBe(AgentState.Coding);
    client.close();
  });

  it('validates and rejects invalid events', async () => {
    const p = getPort();
    server = await startServer({ port: p });
    const client = await createClient(p);

    await client.nextMessage(); // history

    client.ws.send(JSON.stringify({ type: 'event', event: { state: 'fake_state' } }));
    const errorMsg = await client.nextMessage();
    expect(errorMsg.type).toBe('error');

    client.close();
  });

  it('broadcasts valid events to other clients', async () => {
    const p = getPort();
    server = await startServer({ port: p });

    const producer = await createClient(p);
    const consumer = await createClient(p);

    await producer.nextMessage(); // history
    await consumer.nextMessage(); // history

    const event = createEvent(AgentState.Researching, 'claude-code', 'session-1', {
      tool: 'WebSearch',
    });
    producer.ws.send(JSON.stringify({ type: 'event', event }));

    const received = await consumer.nextMessage();
    expect(received.type).toBe('event');
    expect(received.event.state).toBe(AgentState.Researching);
    expect(received.event.metadata?.tool).toBe('WebSearch');

    expect(server.store.size()).toBe(1);

    producer.close();
    consumer.close();
  });

  it('responds to ping with pong', async () => {
    const p = getPort();
    server = await startServer({ port: p });
    const client = await createClient(p);
    await client.nextMessage(); // history

    client.ws.send(JSON.stringify({ type: 'ping' }));
    const response = await client.nextMessage();
    expect(response.type).toBe('pong');

    client.close();
  });

  it('does not echo event back to sender', async () => {
    const p = getPort();
    server = await startServer({ port: p });
    const client = await createClient(p);
    await client.nextMessage(); // history

    const event = createEvent(AgentState.Coding, 'test', 'session-1');
    client.ws.send(JSON.stringify({ type: 'event', event }));

    // Wait briefly — no message should come back
    const didReceive = await Promise.race([
      client.nextMessage().then(() => true),
      new Promise<false>((resolve) => setTimeout(() => resolve(false), 200)),
    ]);
    expect(didReceive).toBe(false);

    client.close();
  });

  it('reports zero rooms in flat mode', async () => {
    const p = getPort();
    server = await startServer({ port: p });
    expect(server.roomCount()).toBe(0);
    expect(server.getRoom('any')).toBeUndefined();
  });
});

describe('AnimaServer (relay/room mode)', () => {
  let server: AnimaServer;

  afterEach(async () => {
    if (server) {
      await server.close();
    }
  });

  it('starts in relay mode and accepts room connections', async () => {
    const p = getPort();
    server = await startServer({ port: p, rooms: true });

    const client = await createClient(`ws://localhost:${p}/room/alpha`);
    const history = await client.nextMessage();
    expect(history.type).toBe('history');
    expect(history.events).toHaveLength(0);

    expect(server.clientCount()).toBe(1);
    expect(server.roomCount()).toBe(1);
    expect(server.getRoom('alpha')).toBeDefined();

    client.close();
  });

  it('isolates events between rooms', async () => {
    const p = getPort();
    server = await startServer({ port: p, rooms: true });

    // Two clients in room alpha
    const alpha1 = await createClient(`ws://localhost:${p}/room/alpha`);
    const alpha2 = await createClient(`ws://localhost:${p}/room/alpha`);
    // One client in room beta
    const beta1 = await createClient(`ws://localhost:${p}/room/beta`);

    await alpha1.nextMessage(); // history
    await alpha2.nextMessage(); // history
    await beta1.nextMessage();  // history

    // Send event from alpha1 — alpha2 should get it, beta1 should NOT
    const event = createEvent(AgentState.Coding, 'clover', 'session-1');
    alpha1.ws.send(JSON.stringify({ type: 'event', event }));

    const received = await alpha2.nextMessage();
    expect(received.type).toBe('event');
    expect(received.event.state).toBe(AgentState.Coding);

    // Beta should NOT receive anything
    const betaGotMsg = await Promise.race([
      beta1.nextMessage().then(() => true),
      new Promise<false>((r) => setTimeout(() => r(false), 300)),
    ]);
    expect(betaGotMsg).toBe(false);

    expect(server.roomCount()).toBe(2);
    expect(server.clientCount()).toBe(3);

    alpha1.close();
    alpha2.close();
    beta1.close();
  });

  it('sends room-specific history', async () => {
    const p = getPort();
    server = await startServer({ port: p, rooms: true });

    // Push event via alpha
    const alpha1 = await createClient(`ws://localhost:${p}/room/alpha`);
    await alpha1.nextMessage(); // empty history
    const event = createEvent(AgentState.Thinking, 'test', 'session-1');
    alpha1.ws.send(JSON.stringify({ type: 'event', event }));

    // Wait for event to be stored
    await new Promise((r) => setTimeout(r, 100));

    // New client joining alpha should see the event in history
    const alpha2 = await createClient(`ws://localhost:${p}/room/alpha`);
    const alphaHistory = await alpha2.nextMessage();
    expect(alphaHistory.type).toBe('history');
    expect(alphaHistory.events).toHaveLength(1);
    expect(alphaHistory.events[0].state).toBe(AgentState.Thinking);

    // New client joining beta should have empty history
    const beta1 = await createClient(`ws://localhost:${p}/room/beta`);
    const betaHistory = await beta1.nextMessage();
    expect(betaHistory.type).toBe('history');
    expect(betaHistory.events).toHaveLength(0);

    alpha1.close();
    alpha2.close();
    beta1.close();
  });

  it('cleans up empty rooms', async () => {
    const p = getPort();
    server = await startServer({ port: p, rooms: true });

    const client = await createClient(`ws://localhost:${p}/room/temporary`);
    await client.nextMessage(); // history
    expect(server.roomCount()).toBe(1);

    client.close();
    // Wait for close to propagate
    await new Promise((r) => setTimeout(r, 200));
    expect(server.roomCount()).toBe(0);
    expect(server.getRoom('temporary')).toBeUndefined();
  });

  it('rejects connections when maxRooms is exceeded', async () => {
    const p = getPort();
    server = await startServer({ port: p, rooms: true, maxRooms: 2 });

    const c1 = await createClient(`ws://localhost:${p}/room/room1`);
    const c2 = await createClient(`ws://localhost:${p}/room/room2`);
    await c1.nextMessage(); // history
    await c2.nextMessage(); // history

    expect(server.roomCount()).toBe(2);

    // Third room should be rejected
    const rejected = await new Promise<boolean>((resolve) => {
      const ws = new WebSocket(`ws://localhost:${p}/room/room3`);
      ws.on('error', () => resolve(true));
      ws.on('open', () => {
        ws.close();
        resolve(false);
      });
      setTimeout(() => resolve(true), 1000);
    });
    expect(rejected).toBe(true);

    c1.close();
    c2.close();
  });

  it('health endpoint returns room stats', async () => {
    const p = getPort();
    server = await startServer({ port: p, rooms: true });

    // Connect a client
    const client = await createClient(`ws://localhost:${p}/room/alpha`);
    await client.nextMessage(); // history

    // Fetch health endpoint
    const res = await fetch(`http://localhost:${p}/health`);
    expect(res.status).toBe(200);
    const body = await res.json() as { status: string; rooms: number; clients: number };
    expect(body.status).toBe('ok');
    expect(body.rooms).toBe(1);
    expect(body.clients).toBe(1);

    client.close();
  });

  it('supports default room for bare path connections', async () => {
    const p = getPort();
    server = await startServer({ port: p, rooms: true });

    const client = await createClient(`ws://localhost:${p}`);
    const history = await client.nextMessage();
    expect(history.type).toBe('history');
    expect(server.roomCount()).toBe(1);
    expect(server.getRoom('__default__')).toBeDefined();

    client.close();
  });

  it('handles ping/pong within rooms', async () => {
    const p = getPort();
    server = await startServer({ port: p, rooms: true });

    const client = await createClient(`ws://localhost:${p}/room/alpha`);
    await client.nextMessage(); // history

    client.ws.send(JSON.stringify({ type: 'ping' }));
    const response = await client.nextMessage();
    expect(response.type).toBe('pong');

    client.close();
  });

  it('accepts HTTP POST events and broadcasts to WS clients', async () => {
    const p = getPort();
    server = await startServer({ port: p, rooms: true });

    // Connect a WS client to a room
    const client = await createClient(`ws://localhost:${p}/room/http-test`);
    await client.nextMessage(); // history

    // POST an event via HTTP
    const res = await fetch(`http://localhost:${p}/room/http-test/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        state: AgentState.Coding,
        agentId: 'clover',
        metadata: { tool: 'write_file' },
      }),
    });
    expect(res.status).toBe(200);
    const body = await res.json() as { ok: boolean };
    expect(body.ok).toBe(true);

    // WS client should receive the event
    const msg = await client.nextMessage();
    expect(msg.type).toBe('event');
    expect(msg.event.state).toBe(AgentState.Coding);
    expect(msg.event.source).toBe('clover');
    expect(msg.event.metadata?.tool).toBe('write_file');

    client.close();
  });

  it('rejects invalid HTTP POST events', async () => {
    const p = getPort();
    server = await startServer({ port: p, rooms: true });

    const res = await fetch(`http://localhost:${p}/room/bad-test/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state: 'fake_state' }),
    });
    expect(res.status).toBe(400);
  });

  it('HTTP POST creates room and stores event in history', async () => {
    const p = getPort();
    server = await startServer({ port: p, rooms: true });

    // POST event to a room (no WS clients yet)
    const res = await fetch(`http://localhost:${p}/room/post-first/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state: AgentState.Thinking, agentId: 'test' }),
    });
    expect(res.status).toBe(200);

    // Verify the room was created and has the event
    expect(server.roomCount()).toBe(1);
    expect(server.getRoom('post-first')?.store.size()).toBe(1);

    // Now connect a WS client — should get the event in history
    const client = await createClient(`ws://localhost:${p}/room/post-first`);
    const history = await client.nextMessage();
    expect(history.type).toBe('history');
    expect(history.events).toHaveLength(1);
    expect(history.events[0].state).toBe(AgentState.Thinking);

    client.close();
  });
});
