import type { AgentState, AnimaEventMetadata } from '@anima/protocol';
import { BaseAdapter, type ClassificationResult } from './base.js';

/**
 * Input format for the generic adapter.
 * The caller specifies the state directly — no classification logic needed.
 */
export interface GenericInput {
  /** The target animation state. */
  state: AgentState;
  /** Optional metadata to attach to the event. */
  metadata?: AnimaEventMetadata;
}

/**
 * Generic adapter for custom agents (Clover, OpenClaw, etc.).
 *
 * This is a passthrough adapter — the caller provides the AgentState
 * directly. Useful for agents that already know their own state
 * and don't need classification logic.
 *
 * The adapter name can be customized via the constructor to identify
 * different agents (e.g., 'clover', 'openclaw').
 */
export class GenericAdapter extends BaseAdapter {
  readonly name: string;

  constructor(name = 'generic') {
    super();
    this.name = name;
  }

  classify(input: unknown): ClassificationResult {
    const data = input as GenericInput;
    return {
      state: data.state,
      metadata: data.metadata,
    };
  }
}
