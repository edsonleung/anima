/**
 * All possible animation states for the Anima character.
 * Each state maps to a row in the sprite sheet.
 */
export enum AgentState {
  Idle = 'idle',
  Thinking = 'thinking',
  Coding = 'coding',
  Researching = 'researching',
  Auditing = 'auditing',
  Waiting = 'waiting',
  Error = 'error',
  Success = 'success',
  Listening = 'listening',
  Speaking = 'speaking',
  ToolUse = 'tool_use',
  Deploying = 'deploying',
  Sleeping = 'sleeping',
}

/** Total number of states — used in registration tests. */
export const AGENT_STATE_COUNT = 13;

/** All state values as an array for iteration. */
export const ALL_STATES: AgentState[] = Object.values(AgentState);

/**
 * Valid state transitions. Each key maps to the states it can transition to.
 * The state machine enforces these — invalid transitions are rejected.
 */
export const TRANSITION_MAP: Record<AgentState, AgentState[]> = {
  [AgentState.Sleeping]: [AgentState.Idle, AgentState.Listening],
  [AgentState.Idle]: [AgentState.Thinking, AgentState.Listening, AgentState.Sleeping],
  [AgentState.Listening]: [AgentState.Thinking, AgentState.Idle],
  [AgentState.Thinking]: [
    AgentState.Coding,
    AgentState.Researching,
    AgentState.ToolUse,
    AgentState.Auditing,
    AgentState.Speaking,
    AgentState.Deploying,
    AgentState.Waiting,
    AgentState.Error,
    AgentState.Idle,
  ],
  [AgentState.Coding]: [AgentState.Thinking, AgentState.Success, AgentState.Error, AgentState.Idle],
  [AgentState.Researching]: [AgentState.Thinking, AgentState.Coding, AgentState.Success, AgentState.Error, AgentState.Idle],
  [AgentState.Auditing]: [AgentState.Thinking, AgentState.Success, AgentState.Error, AgentState.Idle],
  [AgentState.ToolUse]: [AgentState.Thinking, AgentState.Success, AgentState.Error, AgentState.Coding, AgentState.Idle],
  [AgentState.Speaking]: [AgentState.Idle, AgentState.Thinking, AgentState.Listening],
  [AgentState.Deploying]: [AgentState.Success, AgentState.Error, AgentState.Idle],
  [AgentState.Waiting]: [AgentState.Thinking, AgentState.Idle, AgentState.Error],
  [AgentState.Success]: [AgentState.Idle, AgentState.Thinking, AgentState.Sleeping],
  [AgentState.Error]: [AgentState.Idle, AgentState.Thinking, AgentState.Sleeping],
};
