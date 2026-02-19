import { describe, it, expect } from 'vitest';
import { AgentState } from '../src/states.js';
import { createEvent, validateEvent, PROTOCOL_VERSION } from '../src/events.js';

describe('createEvent', () => {
  it('creates a valid event with required fields', () => {
    const event = createEvent(AgentState.Coding, 'claude-code', 'session-1');

    expect(event.version).toBe(PROTOCOL_VERSION);
    expect(event.state).toBe(AgentState.Coding);
    expect(event.source).toBe('claude-code');
    expect(event.sessionId).toBe('session-1');
    expect(typeof event.timestamp).toBe('number');
    expect(event.timestamp).toBeGreaterThan(0);
    expect(event.metadata).toBeUndefined();
  });

  it('includes metadata when provided', () => {
    const event = createEvent(AgentState.Coding, 'claude-code', 'session-1', {
      tool: 'Edit',
      toolInput: 'app.ts',
      message: 'Editing application file',
    });

    expect(event.metadata?.tool).toBe('Edit');
    expect(event.metadata?.toolInput).toBe('app.ts');
    expect(event.metadata?.message).toBe('Editing application file');
  });

  it('supports custom metadata fields', () => {
    const event = createEvent(AgentState.Thinking, 'clover', 'session-2', {
      customField: 42,
      nested: { deep: true },
    });

    expect(event.metadata?.customField).toBe(42);
    expect(event.metadata?.nested).toEqual({ deep: true });
  });
});

describe('validateEvent', () => {
  const validEvent = {
    version: '0.1.0',
    timestamp: Date.now(),
    source: 'test',
    sessionId: 'session-1',
    state: 'coding',
  };

  it('returns null for a valid event', () => {
    expect(validateEvent(validEvent)).toBeNull();
  });

  it('rejects null', () => {
    expect(validateEvent(null)).toBe('Event must be a non-null object');
  });

  it('rejects non-objects', () => {
    expect(validateEvent('string')).toBe('Event must be a non-null object');
    expect(validateEvent(42)).toBe('Event must be a non-null object');
  });

  it('rejects missing version', () => {
    const { version, ...rest } = validEvent;
    expect(validateEvent(rest)).toBe('Event.version must be a string');
  });

  it('rejects non-finite timestamp', () => {
    expect(validateEvent({ ...validEvent, timestamp: NaN })).toBe(
      'Event.timestamp must be a finite number',
    );
    expect(validateEvent({ ...validEvent, timestamp: Infinity })).toBe(
      'Event.timestamp must be a finite number',
    );
  });

  it('rejects empty source', () => {
    expect(validateEvent({ ...validEvent, source: '' })).toBe(
      'Event.source must be a non-empty string',
    );
  });

  it('rejects empty sessionId', () => {
    expect(validateEvent({ ...validEvent, sessionId: '' })).toBe(
      'Event.sessionId must be a non-empty string',
    );
  });

  it('rejects invalid state values', () => {
    const result = validateEvent({ ...validEvent, state: 'invalid_state' });
    expect(result).toBe('Event.state "invalid_state" is not a valid AgentState');
  });

  it('accepts all valid AgentState values', () => {
    for (const state of Object.values(AgentState)) {
      expect(validateEvent({ ...validEvent, state })).toBeNull();
    }
  });
});

describe('PROTOCOL_VERSION', () => {
  it('is a semver string', () => {
    expect(PROTOCOL_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
