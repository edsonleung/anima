import { describe, it, expect } from 'vitest';
import { AgentState } from '@anima/protocol';
import { classifyToolEvent, classifyHookEvent } from '../src/interpreter.js';

describe('classifyToolEvent', () => {
  it('classifies Edit as coding', () => {
    expect(classifyToolEvent('Edit')).toBe(AgentState.Coding);
  });

  it('classifies Write as coding', () => {
    expect(classifyToolEvent('Write')).toBe(AgentState.Coding);
  });

  it('classifies Read as researching', () => {
    expect(classifyToolEvent('Read')).toBe(AgentState.Researching);
  });

  it('classifies Glob as researching', () => {
    expect(classifyToolEvent('Glob')).toBe(AgentState.Researching);
  });

  it('classifies Grep as researching', () => {
    expect(classifyToolEvent('Grep')).toBe(AgentState.Researching);
  });

  it('classifies WebSearch as researching', () => {
    expect(classifyToolEvent('WebSearch')).toBe(AgentState.Researching);
  });

  it('classifies WebFetch as researching', () => {
    expect(classifyToolEvent('WebFetch')).toBe(AgentState.Researching);
  });

  it('classifies Task as thinking', () => {
    expect(classifyToolEvent('Task')).toBe(AgentState.Thinking);
  });

  it('classifies unknown tools as tool_use', () => {
    expect(classifyToolEvent('SomeNewTool')).toBe(AgentState.ToolUse);
  });

  describe('Bash command classification', () => {
    it('classifies test commands as auditing', () => {
      expect(classifyToolEvent('Bash', 'npm test')).toBe(AgentState.Auditing);
      expect(classifyToolEvent('Bash', 'vitest run')).toBe(AgentState.Auditing);
      expect(classifyToolEvent('Bash', 'pnpm lint')).toBe(AgentState.Auditing);
    });

    it('classifies deploy commands as deploying', () => {
      expect(classifyToolEvent('Bash', 'git push origin main')).toBe(AgentState.Deploying);
      expect(classifyToolEvent('Bash', 'npm publish')).toBe(AgentState.Deploying);
      expect(classifyToolEvent('Bash', 'vercel deploy')).toBe(AgentState.Deploying);
    });

    it('classifies other Bash commands as coding', () => {
      expect(classifyToolEvent('Bash', 'mkdir -p src')).toBe(AgentState.Coding);
      expect(classifyToolEvent('Bash', 'npm install express')).toBe(AgentState.Coding);
    });

    it('classifies Bash without input as coding', () => {
      expect(classifyToolEvent('Bash')).toBe(AgentState.Coding);
    });
  });
});

describe('classifyHookEvent', () => {
  it('classifies SessionStart as idle', () => {
    expect(classifyHookEvent('SessionStart')).toBe(AgentState.Idle);
  });

  it('classifies SessionEnd as sleeping', () => {
    expect(classifyHookEvent('SessionEnd')).toBe(AgentState.Sleeping);
  });

  it('classifies Stop as idle', () => {
    expect(classifyHookEvent('Stop')).toBe(AgentState.Idle);
  });

  it('classifies UserPromptSubmit as listening', () => {
    expect(classifyHookEvent('UserPromptSubmit')).toBe(AgentState.Listening);
  });

  it('classifies PostToolUse as thinking', () => {
    expect(classifyHookEvent('PostToolUse')).toBe(AgentState.Thinking);
  });

  it('classifies PostToolUseFailure as error', () => {
    expect(classifyHookEvent('PostToolUseFailure')).toBe(AgentState.Error);
  });

  it('classifies unknown hook types as thinking', () => {
    expect(classifyHookEvent('UnknownEvent')).toBe(AgentState.Thinking);
  });
});
