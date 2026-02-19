import { classifyToolEvent, classifyHookEvent } from '@anima/state-machine';
import type { AnimaEventMetadata } from '@anima/protocol';
import { BaseAdapter, type ClassificationResult } from './base.js';

/**
 * Input format for the Claude Code adapter.
 * Matches the structure of Claude Code hook events (stdin JSON).
 */
export interface ClaudeCodeInput {
  /** The hook event type: PreToolUse, PostToolUse, PostToolUseFailure, SessionStart, etc. */
  hookEvent: string;
  /** Tool name (e.g., 'Edit', 'Bash', 'Read'). Only present for tool-related hooks. */
  toolName?: string;
  /** Tool input. String for simple tools, object for complex ones (e.g., Bash { command: '...' }). */
  toolInput?: string | Record<string, unknown>;
}

/**
 * Adapter for Claude Code agent.
 *
 * Wraps the canonical classification logic from @anima/state-machine
 * (classifyToolEvent + classifyHookEvent) — no duplicated logic.
 *
 * Builds metadata from tool name/input mirroring the standalone
 * anima-hook.mjs behavior.
 */
export class ClaudeCodeAdapter extends BaseAdapter {
  readonly name = 'claude-code';

  classify(input: unknown): ClassificationResult {
    const data = input as ClaudeCodeInput;
    const { hookEvent, toolName, toolInput } = data;

    // Determine state
    let state;
    if (hookEvent === 'PreToolUse' && toolName) {
      // For PreToolUse, classify by tool name + input
      const inputStr = typeof toolInput === 'object'
        ? (toolInput as Record<string, unknown>)?.command as string | undefined
        : toolInput;
      state = classifyToolEvent(toolName, inputStr);
    } else {
      // For all other hooks, classify by hook event type
      state = classifyHookEvent(hookEvent);
    }

    // Build metadata (mirrors anima-hook.mjs lines 142-148)
    const metadata: AnimaEventMetadata = {};
    if (toolName) metadata.tool = toolName;
    if (hookEvent) metadata.hookEvent = hookEvent;

    if (typeof toolInput === 'object' && toolInput !== null) {
      const obj = toolInput as Record<string, unknown>;
      if (obj.command) metadata.toolInput = String(obj.command);
      else if (obj.file_path) metadata.toolInput = String(obj.file_path);
      else if (obj.pattern) metadata.toolInput = String(obj.pattern);
      else if (obj.query) metadata.toolInput = String(obj.query);
      else if (obj.url) metadata.toolInput = String(obj.url);
    } else if (typeof toolInput === 'string') {
      metadata.toolInput = toolInput;
    }

    return {
      state,
      metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
    };
  }
}
