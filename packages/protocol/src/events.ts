import { AgentState } from './states.js';

export const PROTOCOL_VERSION = '0.1.0';

/**
 * Metadata attached to an AnimaEvent. Contains tool info, messages, and extensible fields.
 */
export interface AnimaEventMetadata {
  /** The tool being used (e.g., "Bash", "Edit", "WebSearch"). */
  tool?: string;
  /** Summarized tool input (e.g., "npm test", "app.ts"). */
  toolInput?: string;
  /** Human-readable context message. */
  message?: string;
  /** How confident the adapter is about this state classification (0-1). */
  confidence?: number;
  /** Extensible — adapters can add custom fields. */
  [key: string]: unknown;
}

/**
 * The wire format for events flowing through the Anima system.
 * Produced by adapters, relayed by the event server, consumed by the overlay.
 */
export interface AnimaEvent {
  /** Protocol version for compatibility checks. */
  version: string;
  /** Unix timestamp in milliseconds. */
  timestamp: number;
  /** Agent identifier (e.g., "claude-code", "clover", "openclaw"). */
  source: string;
  /** Links events to a session for grouping. */
  sessionId: string;
  /** The target animation state. */
  state: AgentState;
  /** Optional metadata about the event context. */
  metadata?: AnimaEventMetadata;
}

/**
 * Wire message types sent over WebSocket.
 */
export type AnimaMessage =
  | { type: 'event'; event: AnimaEvent }
  | { type: 'history'; events: AnimaEvent[] }
  | { type: 'ping' }
  | { type: 'pong' };

/**
 * Creates a properly formatted AnimaEvent.
 */
export function createEvent(
  state: AgentState,
  source: string,
  sessionId: string,
  metadata?: AnimaEventMetadata,
): AnimaEvent {
  return {
    version: PROTOCOL_VERSION,
    timestamp: Date.now(),
    source,
    sessionId,
    state,
    metadata,
  };
}

/**
 * Validates that an object is a well-formed AnimaEvent.
 * Returns null if valid, or an error message if invalid.
 */
export function validateEvent(obj: unknown): string | null {
  if (typeof obj !== 'object' || obj === null) {
    return 'Event must be a non-null object';
  }

  const event = obj as Record<string, unknown>;

  if (typeof event.version !== 'string') {
    return 'Event.version must be a string';
  }
  if (typeof event.timestamp !== 'number' || !Number.isFinite(event.timestamp)) {
    return 'Event.timestamp must be a finite number';
  }
  if (typeof event.source !== 'string' || event.source.length === 0) {
    return 'Event.source must be a non-empty string';
  }
  if (typeof event.sessionId !== 'string' || event.sessionId.length === 0) {
    return 'Event.sessionId must be a non-empty string';
  }
  if (typeof event.state !== 'string') {
    return 'Event.state must be a string';
  }

  const validStates = Object.values(AgentState) as string[];
  if (!validStates.includes(event.state)) {
    return `Event.state "${event.state}" is not a valid AgentState`;
  }

  return null;
}
