import type { AgentState } from '@anima/protocol';

// ---- Domain Specialization ----

/**
 * Domains the agent can specialize in, derived from which states
 * the agent spends the most time in.
 */
export enum Domain {
  /** Heavy Edit/Write/Bash usage → hacker/cyberpunk aesthetic */
  Coder = 'coder',
  /** Heavy Read/Grep/Glob/WebSearch/WebFetch usage → scholar/wizard aesthetic */
  Scholar = 'scholar',
  /** Heavy Bash(test/lint) usage → guardian/knight aesthetic */
  Guardian = 'guardian',
  /** Heavy deploy/push usage → astronaut/engineer aesthetic */
  Engineer = 'engineer',
  /** Balanced usage → no dominant specialization */
  Generalist = 'generalist',
}

/** Maps AgentState → Domain for XP attribution */
export const STATE_DOMAIN_MAP: Record<string, Domain> = {
  coding: Domain.Coder,
  researching: Domain.Scholar,
  auditing: Domain.Guardian,
  deploying: Domain.Engineer,
  thinking: Domain.Generalist,
  tool_use: Domain.Generalist,
  idle: Domain.Generalist,
  sleeping: Domain.Generalist,
  listening: Domain.Generalist,
  speaking: Domain.Generalist,
  waiting: Domain.Generalist,
  error: Domain.Generalist,
  success: Domain.Generalist,
};

// ---- Evolution Stages ----

/**
 * Visual evolution stages. The character's form changes as it gains XP.
 * Each stage unlocks new visual features.
 */
export enum EvolutionStage {
  /** XP 0-99: Basic blob, no accessories */
  Hatchling = 'hatchling',
  /** XP 100-499: Slightly bigger, first accessory slot */
  Juvenile = 'juvenile',
  /** XP 500-1499: Full size, two accessory slots, glow effects */
  Adult = 'adult',
  /** XP 1500-4999: Enhanced body, domain-themed visual changes */
  Veteran = 'veteran',
  /** XP 5000+: Full evolution, all visual features, unique effects */
  Master = 'master',
}

export const EVOLUTION_THRESHOLDS: { stage: EvolutionStage; xpRequired: number }[] = [
  { stage: EvolutionStage.Hatchling, xpRequired: 0 },
  { stage: EvolutionStage.Juvenile, xpRequired: 100 },
  { stage: EvolutionStage.Adult, xpRequired: 500 },
  { stage: EvolutionStage.Veteran, xpRequired: 1500 },
  { stage: EvolutionStage.Master, xpRequired: 5000 },
];

// ---- Visual Accessories ----

/**
 * Accessories that can be unlocked and worn by the character.
 * Each has an unlock condition (XP threshold or domain specialization).
 */
export interface Accessory {
  id: string;
  name: string;
  /** Which layer this goes on (hat, aura, held, effect) */
  layer: 'hat' | 'aura' | 'held' | 'effect' | 'body';
  /** Minimum evolution stage to unlock */
  minStage: EvolutionStage;
  /** Domain required (null = any domain) */
  domain: Domain | null;
  /** Minimum domain XP to unlock (if domain is set) */
  domainXpRequired: number;
  /** Which theme this accessory belongs to (for filtering in tray/overlay) */
  theme: string;
}

/**
 * Predefined accessories that unlock based on evolution + domain specialization.
 */
export const ACCESSORIES: Accessory[] = [
  // ── Claude Droid theme (10) ──────────────────────────────────
  // Juvenile unlocks (XP 100+)
  { id: 'tiny-sparkle', name: 'Tiny Sparkle', layer: 'effect', minStage: EvolutionStage.Juvenile, domain: null, domainXpRequired: 0, theme: 'claude-droid' },

  // Adult unlocks (XP 500+) — domain-neutral
  { id: 'glow-ring', name: 'Glow Ring', layer: 'aura', minStage: EvolutionStage.Adult, domain: null, domainXpRequired: 0, theme: 'claude-droid' },

  // Veteran unlocks (XP 1500+) — domain-specific
  { id: 'hacker-hood', name: 'Hacker Hood', layer: 'hat', minStage: EvolutionStage.Veteran, domain: Domain.Coder, domainXpRequired: 500, theme: 'claude-droid' },
  { id: 'scholar-glasses', name: 'Scholar Glasses', layer: 'hat', minStage: EvolutionStage.Veteran, domain: Domain.Scholar, domainXpRequired: 500, theme: 'claude-droid' },
  { id: 'guardian-shield', name: 'Guardian Shield', layer: 'held', minStage: EvolutionStage.Veteran, domain: Domain.Guardian, domainXpRequired: 500, theme: 'claude-droid' },
  { id: 'rocket-boots', name: 'Rocket Boots', layer: 'body', minStage: EvolutionStage.Veteran, domain: Domain.Engineer, domainXpRequired: 500, theme: 'claude-droid' },

  // Master unlocks (XP 5000+) — domain-specific auras
  { id: 'cyber-aura', name: 'Cyber Aura', layer: 'aura', minStage: EvolutionStage.Master, domain: Domain.Coder, domainXpRequired: 2000, theme: 'claude-droid' },
  { id: 'wisdom-aura', name: 'Wisdom Aura', layer: 'aura', minStage: EvolutionStage.Master, domain: Domain.Scholar, domainXpRequired: 2000, theme: 'claude-droid' },
  { id: 'flame-aura', name: 'Flame Aura', layer: 'aura', minStage: EvolutionStage.Master, domain: Domain.Guardian, domainXpRequired: 2000, theme: 'claude-droid' },
  { id: 'lightning-aura', name: 'Lightning Aura', layer: 'aura', minStage: EvolutionStage.Master, domain: Domain.Engineer, domainXpRequired: 2000, theme: 'claude-droid' },

  // ── Pixel Pet theme (10) ─────────────────────────────────────
  // Juvenile unlocks
  { id: 'pet-tiny-bow', name: 'Tiny Bow', layer: 'hat', minStage: EvolutionStage.Juvenile, domain: null, domainXpRequired: 0, theme: 'pixel-pet' },

  // Adult unlocks
  { id: 'pet-flower-crown', name: 'Flower Crown', layer: 'hat', minStage: EvolutionStage.Adult, domain: null, domainXpRequired: 0, theme: 'pixel-pet' },

  // Veteran unlocks — domain-specific
  { id: 'pet-pixel-headphones', name: 'Pixel Headphones', layer: 'hat', minStage: EvolutionStage.Veteran, domain: Domain.Coder, domainXpRequired: 500, theme: 'pixel-pet' },
  { id: 'pet-wizard-hat', name: 'Wizard Hat', layer: 'hat', minStage: EvolutionStage.Veteran, domain: Domain.Scholar, domainXpRequired: 500, theme: 'pixel-pet' },
  { id: 'pet-pixel-helmet', name: 'Pixel Helmet', layer: 'hat', minStage: EvolutionStage.Veteran, domain: Domain.Guardian, domainXpRequired: 500, theme: 'pixel-pet' },
  { id: 'pet-propeller-cap', name: 'Propeller Cap', layer: 'hat', minStage: EvolutionStage.Veteran, domain: Domain.Engineer, domainXpRequired: 500, theme: 'pixel-pet' },

  // Master unlocks — domain-specific auras
  { id: 'pet-cyber-glow', name: 'Cyber Glow', layer: 'aura', minStage: EvolutionStage.Master, domain: Domain.Coder, domainXpRequired: 2000, theme: 'pixel-pet' },
  { id: 'pet-wisdom-glow', name: 'Wisdom Glow', layer: 'aura', minStage: EvolutionStage.Master, domain: Domain.Scholar, domainXpRequired: 2000, theme: 'pixel-pet' },
  { id: 'pet-flame-glow', name: 'Flame Glow', layer: 'aura', minStage: EvolutionStage.Master, domain: Domain.Guardian, domainXpRequired: 2000, theme: 'pixel-pet' },
  { id: 'pet-lightning-glow', name: 'Lightning Glow', layer: 'aura', minStage: EvolutionStage.Master, domain: Domain.Engineer, domainXpRequired: 2000, theme: 'pixel-pet' },

  // ── RPG Hero theme (10) ──────────────────────────────────────
  // Juvenile unlocks
  { id: 'rpg-wooden-shield', name: 'Wooden Shield', layer: 'held', minStage: EvolutionStage.Juvenile, domain: null, domainXpRequired: 0, theme: 'rpg-hero' },

  // Adult unlocks
  { id: 'rpg-iron-helm', name: 'Iron Helm', layer: 'hat', minStage: EvolutionStage.Adult, domain: null, domainXpRequired: 0, theme: 'rpg-hero' },

  // Veteran unlocks — domain-specific
  { id: 'rpg-cyber-visor', name: 'Cyber Visor', layer: 'hat', minStage: EvolutionStage.Veteran, domain: Domain.Coder, domainXpRequired: 500, theme: 'rpg-hero' },
  { id: 'rpg-enchanted-tome', name: 'Enchanted Tome', layer: 'held', minStage: EvolutionStage.Veteran, domain: Domain.Scholar, domainXpRequired: 500, theme: 'rpg-hero' },
  { id: 'rpg-golden-shield', name: 'Golden Shield', layer: 'held', minStage: EvolutionStage.Veteran, domain: Domain.Guardian, domainXpRequired: 500, theme: 'rpg-hero' },
  { id: 'rpg-clockwork-wings', name: 'Clockwork Wings', layer: 'body', minStage: EvolutionStage.Veteran, domain: Domain.Engineer, domainXpRequired: 500, theme: 'rpg-hero' },

  // Master unlocks — domain-specific auras
  { id: 'rpg-cyber-aura', name: 'Techno Aura', layer: 'aura', minStage: EvolutionStage.Master, domain: Domain.Coder, domainXpRequired: 2000, theme: 'rpg-hero' },
  { id: 'rpg-arcane-aura', name: 'Arcane Aura', layer: 'aura', minStage: EvolutionStage.Master, domain: Domain.Scholar, domainXpRequired: 2000, theme: 'rpg-hero' },
  { id: 'rpg-holy-aura', name: 'Holy Aura', layer: 'aura', minStage: EvolutionStage.Master, domain: Domain.Guardian, domainXpRequired: 2000, theme: 'rpg-hero' },
  { id: 'rpg-steam-aura', name: 'Steam Aura', layer: 'aura', minStage: EvolutionStage.Master, domain: Domain.Engineer, domainXpRequired: 2000, theme: 'rpg-hero' },
];

export const ACCESSORY_COUNT = ACCESSORIES.length;

// ---- Persistence Data Shapes ----

/** Per-domain XP tracking */
export interface DomainXP {
  [Domain.Coder]: number;
  [Domain.Scholar]: number;
  [Domain.Guardian]: number;
  [Domain.Engineer]: number;
  [Domain.Generalist]: number;
}

/** Session statistics */
export interface SessionStats {
  /** Total number of sessions */
  totalSessions: number;
  /** Total time spent in active states (ms) */
  totalActiveTimeMs: number;
  /** Tool usage counts */
  toolUsage: Record<string, number>;
  /** State transition counts */
  stateTransitions: Record<string, number>;
  /** Timestamps */
  firstSeen: number;
  lastSeen: number;
}

/**
 * The complete evolution data persisted to disk.
 * This is the "save file" for the character's growth.
 */
export interface EvolutionData {
  /** Schema version for migration */
  schemaVersion: number;
  /** Total XP accumulated */
  totalXP: number;
  /** XP broken down by domain */
  domainXP: DomainXP;
  /** Current evolution stage (derived from totalXP, but cached) */
  stage: EvolutionStage;
  /** Primary domain specialization (derived from domainXP, but cached) */
  primaryDomain: Domain;
  /** Unlocked accessory IDs */
  unlockedAccessories: string[];
  /** Currently equipped accessory IDs (max depends on stage) */
  equippedAccessories: string[];
  /** Session stats */
  stats: SessionStats;
}

/** Initial/blank evolution data for a new character */
export function createDefaultEvolutionData(): EvolutionData {
  return {
    schemaVersion: 1,
    totalXP: 0,
    domainXP: {
      [Domain.Coder]: 0,
      [Domain.Scholar]: 0,
      [Domain.Guardian]: 0,
      [Domain.Engineer]: 0,
      [Domain.Generalist]: 0,
    },
    stage: EvolutionStage.Hatchling,
    primaryDomain: Domain.Generalist,
    unlockedAccessories: [],
    equippedAccessories: [],
    stats: {
      totalSessions: 0,
      totalActiveTimeMs: 0,
      toolUsage: {},
      stateTransitions: {},
      firstSeen: 0,
      lastSeen: 0,
    },
  };
}
