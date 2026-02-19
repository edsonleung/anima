import type { BaseAdapter } from './base.js';
import { ClaudeCodeAdapter } from './claude-code.js';
import { GenericAdapter } from './generic.js';

export { BaseAdapter, type ClassificationResult } from './base.js';
export { ClaudeCodeAdapter, type ClaudeCodeInput } from './claude-code.js';
export { GenericAdapter, type GenericInput } from './generic.js';

/**
 * Expected adapter count — used in registration tests.
 * Bump this when adding a new adapter.
 */
export const ADAPTER_COUNT = 2;

/**
 * Registry of all built-in adapter constructors.
 * Maps adapter name → factory function.
 */
export const ADAPTER_REGISTRY: Record<string, (options?: any) => BaseAdapter> = {
  'claude-code': () => new ClaudeCodeAdapter(),
  generic: (options?: { name?: string }) => new GenericAdapter(options?.name),
};

/**
 * Factory function — creates an adapter by name.
 * Returns null if the adapter name is not registered.
 */
export function createAdapter(name: string, options?: any): BaseAdapter | null {
  const factory = ADAPTER_REGISTRY[name];
  if (!factory) return null;
  return factory(options);
}

/**
 * Returns the names of all registered adapters.
 */
export function getRegisteredAdapters(): string[] {
  return Object.keys(ADAPTER_REGISTRY);
}
