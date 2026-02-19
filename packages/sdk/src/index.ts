// ── Client ──────────────────────────────────────────────────────────
export { AnimaClient, type AnimaClientOptions } from './client.js';

// ── Invite codes ────────────────────────────────────────────────────
export { encodeInvite, decodeInvite, type InviteTarget } from './invite.js';

// ── Adapters ────────────────────────────────────────────────────────
export {
  BaseAdapter,
  type ClassificationResult,
  ClaudeCodeAdapter,
  type ClaudeCodeInput,
  GenericAdapter,
  type GenericInput,
  ADAPTER_COUNT,
  ADAPTER_REGISTRY,
  createAdapter,
  getRegisteredAdapters,
} from './adapters/index.js';

// ── Re-exports from @anima/protocol ─────────────────────────────────
export {
  AgentState,
  AGENT_STATE_COUNT,
  ALL_STATES,
  TRANSITION_MAP,
  PROTOCOL_VERSION,
  createEvent,
  validateEvent,
  type AnimaEvent,
  type AnimaEventMetadata,
  type AnimaMessage,
} from '@anima/protocol';

// ── Re-exports from @anima/state-machine ────────────────────────────
export { classifyToolEvent, classifyHookEvent } from '@anima/state-machine';
