export {
  Domain,
  EvolutionStage,
  EVOLUTION_THRESHOLDS,
  ACCESSORIES,
  ACCESSORY_COUNT,
  STATE_DOMAIN_MAP,
  createDefaultEvolutionData,
} from './types.js';

export type {
  Accessory,
  DomainXP,
  SessionStats,
  EvolutionData,
} from './types.js';

export { EvolutionTracker, ACCESSORY_SLOTS } from './tracker.js';
export type { EvolutionDelta } from './tracker.js';

export {
  loadEvolutionData,
  saveEvolutionData,
  getDefaultEvolutionPath,
} from './persistence.js';
