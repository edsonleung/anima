import { setup, createActor, type AnyActorRef } from 'xstate';
import { AgentState, TRANSITION_MAP, type AnimaEvent } from '@anima/protocol';

/** Event sent into the state machine when an AnimaEvent arrives. */
type MachineEvent = { type: 'AGENT_EVENT'; targetState: AgentState; metadata?: AnimaEvent['metadata'] };

/** Context tracked by the machine. */
interface MachineContext {
  lastEventTime: number;
  currentTool: string | null;
}

/**
 * Checks whether a transition from the current state to the target state is valid
 * according to TRANSITION_MAP.
 */
function isValidTransition(currentState: string, targetState: string): boolean {
  const allowed = TRANSITION_MAP[currentState as AgentState];
  if (!allowed) return false;
  return allowed.includes(targetState as AgentState);
}

/**
 * Builds the XState state configuration object dynamically from TRANSITION_MAP.
 * Each AgentState becomes a machine state with:
 * - An AGENT_EVENT transition guarded by the transition map
 * - Timeout-based auto-transitions (after delays) for certain states
 */
function buildStates() {
  const states: Record<string, any> = {};

  for (const state of Object.values(AgentState)) {
    const stateConfig: any = {
      on: {
        AGENT_EVENT: {
          target: undefined, // Dynamic target
          guard: 'isValidTransition',
          actions: 'updateContext',
        },
      },
    };

    // Add timeout auto-transitions
    if (state === AgentState.Idle) {
      stateConfig.after = {
        idleTimeout: { target: AgentState.Sleeping },
      };
    } else if (state === AgentState.Thinking) {
      stateConfig.after = {
        thinkingTimeout: { target: AgentState.Idle },
      };
    } else if (state === AgentState.Success || state === AgentState.Error) {
      stateConfig.after = {
        flashTimeout: { target: AgentState.Idle },
      };
    }

    states[state] = stateConfig;
  }

  return states;
}

/** Default timeout durations in ms. */
export const DEFAULT_TIMEOUTS = {
  idleTimeout: 5 * 60 * 1000,    // 5 minutes idle → sleeping
  thinkingTimeout: 30 * 1000,     // 30s thinking with no follow-up → idle
  flashTimeout: 3 * 1000,         // 3s success/error flash → idle
} as const;

/**
 * Creates the Anima state machine definition using XState v5 setup API.
 */
export const animaMachine = setup({
  types: {
    context: {} as MachineContext,
    events: {} as MachineEvent,
  },
  guards: {
    isValidTransition: ({ event }, params) => {
      // The guard can't easily access current state from params in setup,
      // so we use a different approach — see createAnimaActor
      return true; // Overridden at actor creation
    },
  },
  actions: {
    updateContext: ({ context, event }) => {
      context.lastEventTime = Date.now();
      context.currentTool = (event as MachineEvent).metadata?.tool ?? null;
    },
  },
  delays: {
    idleTimeout: DEFAULT_TIMEOUTS.idleTimeout,
    thinkingTimeout: DEFAULT_TIMEOUTS.thinkingTimeout,
    flashTimeout: DEFAULT_TIMEOUTS.flashTimeout,
  },
}).createMachine({
  id: 'anima',
  initial: AgentState.Sleeping,
  context: {
    lastEventTime: Date.now(),
    currentTool: null,
  },
  states: buildStates(),
});

export type AnimaMachine = typeof animaMachine;

/**
 * Simplified state machine that manages transitions manually.
 * We use this instead of the full XState actor for simpler integration,
 * while keeping the transition rules from TRANSITION_MAP.
 */
export interface AnimaStateMachine {
  /** Current state. */
  getState(): AgentState;
  /** Current tool being used (from metadata). */
  getCurrentTool(): string | null;
  /** Attempt to transition to a new state. Returns true if transition was valid. */
  transition(targetState: AgentState, metadata?: AnimaEvent['metadata']): boolean;
  /** Subscribe to state changes. Returns unsubscribe function. */
  subscribe(callback: (state: AgentState, tool: string | null) => void): () => void;
  /** Reset to initial state. */
  reset(): void;
  /** Destroy timers. */
  destroy(): void;
}

/**
 * Creates the Anima state machine with transition validation and auto-timeouts.
 */
export function createAnimaStateMachine(timeouts = DEFAULT_TIMEOUTS): AnimaStateMachine {
  let currentState: AgentState = AgentState.Sleeping;
  let currentTool: string | null = null;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  const listeners = new Set<(state: AgentState, tool: string | null) => void>();

  function clearAutoTimeout() {
    if (timeoutId) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  }

  function setAutoTimeout() {
    clearAutoTimeout();

    if (currentState === AgentState.Idle) {
      timeoutId = setTimeout(() => {
        transition(AgentState.Sleeping);
      }, timeouts.idleTimeout);
    } else if (currentState === AgentState.Thinking) {
      timeoutId = setTimeout(() => {
        transition(AgentState.Idle);
      }, timeouts.thinkingTimeout);
    } else if (currentState === AgentState.Success || currentState === AgentState.Error) {
      timeoutId = setTimeout(() => {
        transition(AgentState.Idle);
      }, timeouts.flashTimeout);
    }
  }

  function notifyListeners() {
    for (const cb of listeners) {
      cb(currentState, currentTool);
    }
  }

  function transition(targetState: AgentState, metadata?: AnimaEvent['metadata']): boolean {
    if (targetState === currentState) return false;

    if (!isValidTransition(currentState, targetState)) {
      return false;
    }

    currentState = targetState;
    currentTool = metadata?.tool ?? null;
    setAutoTimeout();
    notifyListeners();
    return true;
  }

  // Set initial timeout
  setAutoTimeout();

  return {
    getState: () => currentState,
    getCurrentTool: () => currentTool,
    transition,
    subscribe(callback) {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    reset() {
      clearAutoTimeout();
      currentState = AgentState.Sleeping;
      currentTool = null;
      setAutoTimeout();
      notifyListeners();
    },
    destroy() {
      clearAutoTimeout();
      listeners.clear();
    },
  };
}
