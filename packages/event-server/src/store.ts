import type { AnimaEvent } from '@anima/protocol';

const DEFAULT_BUFFER_SIZE = 100;

/**
 * Ring buffer that stores the most recent N events.
 * Used to replay recent history to late-joining clients.
 */
export class EventStore {
  private buffer: AnimaEvent[] = [];
  private maxSize: number;

  constructor(maxSize = DEFAULT_BUFFER_SIZE) {
    this.maxSize = maxSize;
  }

  push(event: AnimaEvent): void {
    this.buffer.push(event);
    if (this.buffer.length > this.maxSize) {
      this.buffer.shift();
    }
  }

  getAll(): AnimaEvent[] {
    return [...this.buffer];
  }

  getLatest(): AnimaEvent | undefined {
    return this.buffer[this.buffer.length - 1];
  }

  size(): number {
    return this.buffer.length;
  }

  clear(): void {
    this.buffer = [];
  }
}
