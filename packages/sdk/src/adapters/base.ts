import { type AgentState, type AnimaEvent, type AnimaEventMetadata, createEvent } from '@anima/protocol';

/**
 * Classification result returned by an adapter's classify() method.
 */
export interface ClassificationResult {
  /** The target animation state. */
  state: AgentState;
  /** Optional metadata about the event context. */
  metadata?: AnimaEventMetadata;
}

/**
 * Abstract base class for Anima adapters.
 *
 * Each adapter implements `classify()` to convert agent-specific input
 * into an AgentState + metadata. The base class provides `toEvent()`
 * which wraps the classification into a valid AnimaEvent.
 */
export abstract class BaseAdapter {
  /** Unique adapter identifier (e.g., 'claude-code', 'generic'). */
  abstract readonly name: string;

  /**
   * Classifies agent-specific input into an AgentState and metadata.
   * Each adapter implements this differently based on its agent's event format.
   */
  abstract classify(input: unknown): ClassificationResult;

  /**
   * Converts agent input into a fully-formed AnimaEvent.
   * Calls classify() then wraps the result with createEvent().
   */
  toEvent(input: unknown, sessionId: string): AnimaEvent {
    const { state, metadata } = this.classify(input);
    return createEvent(state, this.name, sessionId, metadata);
  }
}
