import { describe, it, expect } from 'vitest';
import { AgentState, AGENT_STATE_COUNT, ALL_STATES, TRANSITION_MAP } from '../src/states.js';

describe('AgentState', () => {
  it('has exactly AGENT_STATE_COUNT states', () => {
    expect(ALL_STATES).toHaveLength(AGENT_STATE_COUNT);
    expect(AGENT_STATE_COUNT).toBe(13);
  });

  it('contains all expected states', () => {
    const expected = [
      'idle', 'thinking', 'coding', 'researching', 'auditing',
      'waiting', 'error', 'success', 'listening', 'speaking',
      'tool_use', 'deploying', 'sleeping',
    ];
    expect(ALL_STATES.sort()).toEqual(expected.sort());
  });

  it('ALL_STATES contains only valid AgentState values', () => {
    const enumValues = Object.values(AgentState);
    for (const state of ALL_STATES) {
      expect(enumValues).toContain(state);
    }
    expect(ALL_STATES).toHaveLength(enumValues.length);
  });
});

describe('TRANSITION_MAP', () => {
  it('has an entry for every AgentState', () => {
    for (const state of ALL_STATES) {
      expect(TRANSITION_MAP).toHaveProperty(state);
    }
    expect(Object.keys(TRANSITION_MAP)).toHaveLength(AGENT_STATE_COUNT);
  });

  it('every transition target is a valid AgentState', () => {
    for (const [from, targets] of Object.entries(TRANSITION_MAP)) {
      for (const target of targets) {
        expect(ALL_STATES).toContain(target);
      }
    }
  });

  it('no state transitions to itself', () => {
    for (const [from, targets] of Object.entries(TRANSITION_MAP)) {
      expect(targets).not.toContain(from);
    }
  });

  it('every state has at least one valid transition', () => {
    for (const [from, targets] of Object.entries(TRANSITION_MAP)) {
      expect(targets.length).toBeGreaterThan(0);
    }
  });

  it('sleeping can only go to idle or listening', () => {
    expect(TRANSITION_MAP[AgentState.Sleeping]).toEqual([
      AgentState.Idle,
      AgentState.Listening,
    ]);
  });
});
