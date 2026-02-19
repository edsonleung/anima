import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AgentState, TRANSITION_MAP, AGENT_STATE_COUNT } from '@anima/protocol';
import { createAnimaStateMachine, type AnimaStateMachine } from '../src/machine.js';

describe('AnimaStateMachine', () => {
  let machine: AnimaStateMachine;

  beforeEach(() => {
    vi.useFakeTimers();
    machine = createAnimaStateMachine();
  });

  afterEach(() => {
    machine.destroy();
    vi.useRealTimers();
  });

  it('starts in sleeping state', () => {
    expect(machine.getState()).toBe(AgentState.Sleeping);
  });

  it('transitions to valid target states', () => {
    // sleeping -> idle is valid
    expect(machine.transition(AgentState.Idle)).toBe(true);
    expect(machine.getState()).toBe(AgentState.Idle);

    // idle -> thinking is valid
    expect(machine.transition(AgentState.Thinking)).toBe(true);
    expect(machine.getState()).toBe(AgentState.Thinking);

    // thinking -> coding is valid
    expect(machine.transition(AgentState.Coding)).toBe(true);
    expect(machine.getState()).toBe(AgentState.Coding);
  });

  it('rejects invalid transitions', () => {
    // sleeping -> coding is NOT valid (must go through idle first)
    expect(machine.transition(AgentState.Coding)).toBe(false);
    expect(machine.getState()).toBe(AgentState.Sleeping);
  });

  it('rejects transition to same state', () => {
    expect(machine.transition(AgentState.Sleeping)).toBe(false);
  });

  it('tracks current tool from metadata', () => {
    machine.transition(AgentState.Idle);
    machine.transition(AgentState.Thinking);
    machine.transition(AgentState.Coding, { tool: 'Edit', toolInput: 'app.ts' });
    expect(machine.getCurrentTool()).toBe('Edit');
  });

  it('clears tool when transitioning without metadata', () => {
    machine.transition(AgentState.Idle);
    machine.transition(AgentState.Thinking);
    machine.transition(AgentState.Coding, { tool: 'Edit' });
    expect(machine.getCurrentTool()).toBe('Edit');

    machine.transition(AgentState.Thinking);
    expect(machine.getCurrentTool()).toBeNull();
  });

  it('notifies subscribers on state change', () => {
    const states: AgentState[] = [];
    machine.subscribe((state) => states.push(state));

    machine.transition(AgentState.Idle);
    machine.transition(AgentState.Thinking);
    machine.transition(AgentState.Coding);

    expect(states).toEqual([AgentState.Idle, AgentState.Thinking, AgentState.Coding]);
  });

  it('unsubscribe stops notifications', () => {
    const states: AgentState[] = [];
    const unsub = machine.subscribe((state) => states.push(state));

    machine.transition(AgentState.Idle);
    unsub();
    machine.transition(AgentState.Thinking);

    expect(states).toEqual([AgentState.Idle]);
  });

  it('reset returns to sleeping', () => {
    machine.transition(AgentState.Idle);
    machine.transition(AgentState.Thinking);
    machine.reset();
    expect(machine.getState()).toBe(AgentState.Sleeping);
    expect(machine.getCurrentTool()).toBeNull();
  });
});

describe('Auto-timeouts', () => {
  let machine: AnimaStateMachine;

  beforeEach(() => {
    vi.useFakeTimers();
    machine = createAnimaStateMachine({
      idleTimeout: 1000,
      thinkingTimeout: 500,
      flashTimeout: 200,
    });
  });

  afterEach(() => {
    machine.destroy();
    vi.useRealTimers();
  });

  it('idle auto-transitions to sleeping after timeout', () => {
    machine.transition(AgentState.Idle);
    expect(machine.getState()).toBe(AgentState.Idle);

    vi.advanceTimersByTime(1000);
    expect(machine.getState()).toBe(AgentState.Sleeping);
  });

  it('thinking auto-transitions to idle after timeout', () => {
    machine.transition(AgentState.Idle);
    machine.transition(AgentState.Thinking);
    expect(machine.getState()).toBe(AgentState.Thinking);

    vi.advanceTimersByTime(500);
    expect(machine.getState()).toBe(AgentState.Idle);
  });

  it('success auto-transitions to idle after flash timeout', () => {
    machine.transition(AgentState.Idle);
    machine.transition(AgentState.Thinking);
    machine.transition(AgentState.Coding);
    machine.transition(AgentState.Success);

    vi.advanceTimersByTime(200);
    expect(machine.getState()).toBe(AgentState.Idle);
  });

  it('error auto-transitions to idle after flash timeout', () => {
    machine.transition(AgentState.Idle);
    machine.transition(AgentState.Thinking);
    machine.transition(AgentState.Error);

    vi.advanceTimersByTime(200);
    expect(machine.getState()).toBe(AgentState.Idle);
  });

  it('new transition cancels pending timeout', () => {
    machine.transition(AgentState.Idle);
    machine.transition(AgentState.Thinking);

    // Advance partway through thinking timeout
    vi.advanceTimersByTime(250);
    expect(machine.getState()).toBe(AgentState.Thinking);

    // Transition to coding, which cancels the thinking timeout
    machine.transition(AgentState.Coding);
    vi.advanceTimersByTime(500);
    // Should still be coding (no auto-timeout for coding)
    expect(machine.getState()).toBe(AgentState.Coding);
  });
});

describe('TRANSITION_MAP completeness', () => {
  it('every state in TRANSITION_MAP is reachable from sleeping', () => {
    // BFS from sleeping to verify all states are reachable
    const visited = new Set<AgentState>();
    const queue: AgentState[] = [AgentState.Sleeping];
    visited.add(AgentState.Sleeping);

    while (queue.length > 0) {
      const current = queue.shift()!;
      const targets = TRANSITION_MAP[current] ?? [];
      for (const target of targets) {
        if (!visited.has(target)) {
          visited.add(target);
          queue.push(target);
        }
      }
    }

    expect(visited.size).toBe(AGENT_STATE_COUNT);
  });
});
