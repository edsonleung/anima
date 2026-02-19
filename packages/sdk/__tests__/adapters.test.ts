import { describe, it, expect } from 'vitest';
import { AgentState, PROTOCOL_VERSION, validateEvent } from '@anima/protocol';
import {
  ADAPTER_COUNT,
  ADAPTER_REGISTRY,
  createAdapter,
  getRegisteredAdapters,
  ClaudeCodeAdapter,
  GenericAdapter,
  type ClaudeCodeInput,
} from '../src/adapters/index.js';
import { BaseAdapter } from '../src/adapters/base.js';

// ── Registry completeness ─────────────────────────────────────────

describe('Adapter Registry', () => {
  it(`has exactly ${ADAPTER_COUNT} registered adapters`, () => {
    expect(Object.keys(ADAPTER_REGISTRY)).toHaveLength(ADAPTER_COUNT);
  });

  it('ADAPTER_COUNT matches registry size', () => {
    expect(ADAPTER_COUNT).toBe(Object.keys(ADAPTER_REGISTRY).length);
  });

  it('all registered adapters are constructable', () => {
    for (const name of Object.keys(ADAPTER_REGISTRY)) {
      const adapter = createAdapter(name);
      expect(adapter).not.toBeNull();
      expect(adapter).toBeInstanceOf(BaseAdapter);
    }
  });

  it('getRegisteredAdapters returns all names', () => {
    const names = getRegisteredAdapters();
    expect(names).toContain('claude-code');
    expect(names).toContain('generic');
    expect(names).toHaveLength(ADAPTER_COUNT);
  });

  it('createAdapter returns null for unknown adapter', () => {
    const adapter = createAdapter('nonexistent');
    expect(adapter).toBeNull();
  });

  it('createAdapter("claude-code") returns ClaudeCodeAdapter', () => {
    const adapter = createAdapter('claude-code');
    expect(adapter).toBeInstanceOf(ClaudeCodeAdapter);
    expect(adapter!.name).toBe('claude-code');
  });

  it('createAdapter("generic") returns GenericAdapter', () => {
    const adapter = createAdapter('generic');
    expect(adapter).toBeInstanceOf(GenericAdapter);
    expect(adapter!.name).toBe('generic');
  });

  it('createAdapter("generic", { name: "clover" }) sets custom name', () => {
    const adapter = createAdapter('generic', { name: 'clover' });
    expect(adapter).toBeInstanceOf(GenericAdapter);
    expect(adapter!.name).toBe('clover');
  });
});

// ── ClaudeCodeAdapter ─────────────────────────────────────────────

describe('ClaudeCodeAdapter', () => {
  const adapter = new ClaudeCodeAdapter();

  it('has name "claude-code"', () => {
    expect(adapter.name).toBe('claude-code');
  });

  it('is an instance of BaseAdapter', () => {
    expect(adapter).toBeInstanceOf(BaseAdapter);
  });

  // Tool classification (via PreToolUse)
  describe('PreToolUse classification', () => {
    it('Edit → coding', () => {
      const result = adapter.classify({ hookEvent: 'PreToolUse', toolName: 'Edit' });
      expect(result.state).toBe(AgentState.Coding);
    });

    it('Write → coding', () => {
      const result = adapter.classify({ hookEvent: 'PreToolUse', toolName: 'Write' });
      expect(result.state).toBe(AgentState.Coding);
    });

    it('Read → researching', () => {
      const result = adapter.classify({ hookEvent: 'PreToolUse', toolName: 'Read' });
      expect(result.state).toBe(AgentState.Researching);
    });

    it('Glob → researching', () => {
      const result = adapter.classify({ hookEvent: 'PreToolUse', toolName: 'Glob' });
      expect(result.state).toBe(AgentState.Researching);
    });

    it('Grep → researching', () => {
      const result = adapter.classify({ hookEvent: 'PreToolUse', toolName: 'Grep' });
      expect(result.state).toBe(AgentState.Researching);
    });

    it('WebSearch → researching', () => {
      const result = adapter.classify({ hookEvent: 'PreToolUse', toolName: 'WebSearch' });
      expect(result.state).toBe(AgentState.Researching);
    });

    it('WebFetch → researching', () => {
      const result = adapter.classify({ hookEvent: 'PreToolUse', toolName: 'WebFetch' });
      expect(result.state).toBe(AgentState.Researching);
    });

    it('Task → thinking', () => {
      const result = adapter.classify({ hookEvent: 'PreToolUse', toolName: 'Task' });
      expect(result.state).toBe(AgentState.Thinking);
    });

    it('Bash (generic) → coding', () => {
      const result = adapter.classify({
        hookEvent: 'PreToolUse',
        toolName: 'Bash',
        toolInput: { command: 'npm install' },
      });
      expect(result.state).toBe(AgentState.Coding);
    });

    it('Bash (test) → auditing', () => {
      const result = adapter.classify({
        hookEvent: 'PreToolUse',
        toolName: 'Bash',
        toolInput: { command: 'vitest run' },
      });
      expect(result.state).toBe(AgentState.Auditing);
    });

    it('Bash (deploy) → deploying', () => {
      const result = adapter.classify({
        hookEvent: 'PreToolUse',
        toolName: 'Bash',
        toolInput: { command: 'git push origin main' },
      });
      expect(result.state).toBe(AgentState.Deploying);
    });

    it('Unknown tool → tool_use', () => {
      const result = adapter.classify({ hookEvent: 'PreToolUse', toolName: 'CustomTool' });
      expect(result.state).toBe(AgentState.ToolUse);
    });
  });

  // Hook event classification
  describe('hook event classification', () => {
    it('SessionStart → idle', () => {
      const result = adapter.classify({ hookEvent: 'SessionStart' });
      expect(result.state).toBe(AgentState.Idle);
    });

    it('SessionEnd → sleeping', () => {
      const result = adapter.classify({ hookEvent: 'SessionEnd' });
      expect(result.state).toBe(AgentState.Sleeping);
    });

    it('Stop → idle', () => {
      const result = adapter.classify({ hookEvent: 'Stop' });
      expect(result.state).toBe(AgentState.Idle);
    });

    it('UserPromptSubmit → listening', () => {
      const result = adapter.classify({ hookEvent: 'UserPromptSubmit' });
      expect(result.state).toBe(AgentState.Listening);
    });

    it('PostToolUse → thinking', () => {
      const result = adapter.classify({ hookEvent: 'PostToolUse', toolName: 'Edit' });
      expect(result.state).toBe(AgentState.Thinking);
    });

    it('PostToolUseFailure → error', () => {
      const result = adapter.classify({ hookEvent: 'PostToolUseFailure', toolName: 'Bash' });
      expect(result.state).toBe(AgentState.Error);
    });
  });

  // Metadata building
  describe('metadata', () => {
    it('includes tool name in metadata', () => {
      const result = adapter.classify({ hookEvent: 'PreToolUse', toolName: 'Edit' });
      expect(result.metadata?.tool).toBe('Edit');
    });

    it('includes hookEvent in metadata', () => {
      const result = adapter.classify({ hookEvent: 'PreToolUse', toolName: 'Edit' });
      expect(result.metadata?.hookEvent).toBe('PreToolUse');
    });

    it('extracts command from object toolInput', () => {
      const result = adapter.classify({
        hookEvent: 'PreToolUse',
        toolName: 'Bash',
        toolInput: { command: 'npm test' },
      });
      expect(result.metadata?.toolInput).toBe('npm test');
    });

    it('extracts file_path from object toolInput', () => {
      const result = adapter.classify({
        hookEvent: 'PreToolUse',
        toolName: 'Edit',
        toolInput: { file_path: '/src/app.ts' },
      });
      expect(result.metadata?.toolInput).toBe('/src/app.ts');
    });

    it('uses string toolInput directly', () => {
      const result = adapter.classify({
        hookEvent: 'PreToolUse',
        toolName: 'Read',
        toolInput: '/src/index.ts',
      });
      expect(result.metadata?.toolInput).toBe('/src/index.ts');
    });

    it('omits metadata when no tool or hook info', () => {
      // This is an edge case — hookEvent is always present in practice
      const result = adapter.classify({ hookEvent: '' } as ClaudeCodeInput);
      // hookEvent '' is falsy, so metadata should be undefined
      expect(result.metadata).toBeUndefined();
    });
  });

  // toEvent integration
  describe('toEvent', () => {
    it('produces a valid AnimaEvent', () => {
      const event = adapter.toEvent(
        { hookEvent: 'PreToolUse', toolName: 'Edit', toolInput: { file_path: 'app.ts' } },
        'session-123',
      );

      expect(event.version).toBe(PROTOCOL_VERSION);
      expect(event.source).toBe('claude-code');
      expect(event.sessionId).toBe('session-123');
      expect(event.state).toBe(AgentState.Coding);
      expect(event.metadata?.tool).toBe('Edit');
      expect(typeof event.timestamp).toBe('number');
    });

    it('produces events that pass validation', () => {
      const event = adapter.toEvent(
        { hookEvent: 'SessionStart' },
        'session-abc',
      );
      const error = validateEvent(event);
      expect(error).toBeNull();
    });
  });
});

// ── GenericAdapter ────────────────────────────────────────────────

describe('GenericAdapter', () => {
  it('defaults to name "generic"', () => {
    const adapter = new GenericAdapter();
    expect(adapter.name).toBe('generic');
  });

  it('accepts custom name', () => {
    const adapter = new GenericAdapter('clover');
    expect(adapter.name).toBe('clover');
  });

  it('is an instance of BaseAdapter', () => {
    const adapter = new GenericAdapter();
    expect(adapter).toBeInstanceOf(BaseAdapter);
  });

  it('passes through state directly', () => {
    const adapter = new GenericAdapter();
    const result = adapter.classify({ state: AgentState.Coding });
    expect(result.state).toBe(AgentState.Coding);
  });

  it('passes through metadata', () => {
    const adapter = new GenericAdapter();
    const result = adapter.classify({
      state: AgentState.Researching,
      metadata: { tool: 'CustomSearch', message: 'Looking up docs' },
    });
    expect(result.state).toBe(AgentState.Researching);
    expect(result.metadata?.tool).toBe('CustomSearch');
    expect(result.metadata?.message).toBe('Looking up docs');
  });

  it('handles missing metadata', () => {
    const adapter = new GenericAdapter();
    const result = adapter.classify({ state: AgentState.Idle });
    expect(result.state).toBe(AgentState.Idle);
    expect(result.metadata).toBeUndefined();
  });

  describe('toEvent', () => {
    it('uses custom name as source', () => {
      const adapter = new GenericAdapter('openclaw');
      const event = adapter.toEvent(
        { state: AgentState.Thinking, metadata: { message: 'Processing query' } },
        'session-oc-1',
      );

      expect(event.source).toBe('openclaw');
      expect(event.state).toBe(AgentState.Thinking);
      expect(event.sessionId).toBe('session-oc-1');
      expect(event.metadata?.message).toBe('Processing query');
    });

    it('produces events that pass validation', () => {
      const adapter = new GenericAdapter('test-agent');
      const event = adapter.toEvent(
        { state: AgentState.Success },
        'session-test',
      );
      const error = validateEvent(event);
      expect(error).toBeNull();
    });
  });
});
