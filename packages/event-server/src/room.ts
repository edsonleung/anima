import { WebSocket } from 'ws';
import { EventStore } from './store.js';

/**
 * A Room is an isolated broadcast channel within a relay server.
 * Each room has its own EventStore (ring buffer) and set of connected clients.
 * Events sent to a room are only visible to clients in that room.
 */
export class Room {
  readonly id: string;
  readonly store: EventStore;
  readonly clients: Set<WebSocket> = new Set();

  constructor(id: string, bufferSize?: number) {
    this.id = id;
    this.store = new EventStore(bufferSize);
  }

  addClient(ws: WebSocket): void {
    this.clients.add(ws);
  }

  removeClient(ws: WebSocket): void {
    this.clients.delete(ws);
  }

  /** Broadcast a message string to all clients in this room, optionally excluding one. */
  broadcast(message: string, exclude?: WebSocket): void {
    for (const client of this.clients) {
      if (client !== exclude && client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    }
  }

  isEmpty(): boolean {
    return this.clients.size === 0;
  }

  clientCount(): number {
    return this.clients.size;
  }
}
