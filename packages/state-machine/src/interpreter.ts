import { AgentState } from '@anima/protocol';

/**
 * Maps Claude Code tool names to animation states.
 */
const TOOL_STATE_MAP: Record<string, AgentState> = {
  Edit: AgentState.Coding,
  Write: AgentState.Coding,
  Read: AgentState.Researching,
  Glob: AgentState.Researching,
  Grep: AgentState.Researching,
  WebFetch: AgentState.Researching,
  WebSearch: AgentState.Researching,
  Task: AgentState.Thinking,
  NotebookEdit: AgentState.Coding,
  TodoWrite: AgentState.Thinking,
};

/** Bash commands that indicate auditing/testing. */
const AUDIT_PATTERNS = ['test', 'lint', 'check', 'vitest', 'jest', 'eslint', 'tsc --noEmit', 'pytest'];

/** Bash commands that indicate deploying. */
const DEPLOY_PATTERNS = ['deploy', 'push', 'publish', 'release'];

/**
 * Classifies a tool usage event into an AgentState.
 * Uses the tool name and optionally the tool input to determine the best state.
 */
export function classifyToolEvent(toolName: string, toolInput?: string): AgentState {
  // Special handling for Bash — inspect the command
  if (toolName === 'Bash' && toolInput) {
    const cmd = toolInput.toLowerCase();
    if (DEPLOY_PATTERNS.some((p) => cmd.includes(p))) {
      return AgentState.Deploying;
    }
    if (AUDIT_PATTERNS.some((p) => cmd.includes(p))) {
      return AgentState.Auditing;
    }
    return AgentState.Coding;
  }

  if (toolName === 'Bash') {
    return AgentState.Coding;
  }

  return TOOL_STATE_MAP[toolName] ?? AgentState.ToolUse;
}

/**
 * Maps a high-level hook event type to an AgentState.
 */
export function classifyHookEvent(hookType: string): AgentState {
  switch (hookType) {
    case 'SessionStart':
      return AgentState.Idle;
    case 'SessionEnd':
      return AgentState.Sleeping;
    case 'Stop':
      return AgentState.Idle;
    case 'UserPromptSubmit':
      return AgentState.Listening;
    case 'PostToolUse':
      return AgentState.Thinking;
    case 'PostToolUseFailure':
      return AgentState.Error;
    default:
      return AgentState.Thinking;
  }
}
