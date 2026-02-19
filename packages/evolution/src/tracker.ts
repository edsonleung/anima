import type { AnimaEvent } from '@anima/protocol';
import {
  type EvolutionData,
  type DomainXP,
  Domain,
  EvolutionStage,
  EVOLUTION_THRESHOLDS,
  ACCESSORIES,
  STATE_DOMAIN_MAP,
  createDefaultEvolutionData,
} from './types.js';

// ---- XP Constants ----

/** XP awarded per event by category */
const XP_REWARDS = {
  /** XP for a tool-use event (PreToolUse) */
  toolUse: 2,
  /** XP for completing a tool (PostToolUse) */
  toolComplete: 3,
  /** XP for a failed tool (PostToolUseFailure) — still earns something */
  toolFailure: 1,
  /** XP for starting a session */
  sessionStart: 5,
  /** XP for completing a session (SessionEnd) */
  sessionEnd: 10,
  /** Bonus XP for user interaction (UserPromptSubmit) */
  userInteraction: 1,
} as const;

/** Max accessory slots per evolution stage */
const ACCESSORY_SLOTS: Record<EvolutionStage, number> = {
  [EvolutionStage.Hatchling]: 0,
  [EvolutionStage.Juvenile]: 1,
  [EvolutionStage.Adult]: 2,
  [EvolutionStage.Veteran]: 3,
  [EvolutionStage.Master]: 5,
};

export { ACCESSORY_SLOTS };

/**
 * Evolution tracker — processes AnimaEvents and updates the character's
 * XP, domain specialization, evolution stage, and unlocked accessories.
 *
 * This is a pure data transformer. It takes EvolutionData + AnimaEvent
 * and returns updated EvolutionData. No side effects, no persistence.
 */
export class EvolutionTracker {
  private data: EvolutionData;

  constructor(data?: EvolutionData) {
    this.data = data ? structuredClone(data) : createDefaultEvolutionData();
  }

  /** Get current evolution data (read-only snapshot) */
  getData(): Readonly<EvolutionData> {
    return this.data;
  }

  /** Replace evolution data (e.g., after loading from disk) */
  loadData(data: EvolutionData): void {
    this.data = structuredClone(data);
  }

  /**
   * Process an AnimaEvent and update XP, domain, stage, accessories.
   * Returns a summary of what changed for the UI to react to.
   */
  processEvent(event: AnimaEvent): EvolutionDelta {
    const before = {
      totalXP: this.data.totalXP,
      stage: this.data.stage,
      primaryDomain: this.data.primaryDomain,
      unlockedCount: this.data.unlockedAccessories.length,
    };

    // 1. Award XP
    const xpGained = this.awardXP(event);

    // 2. Update domain XP
    this.updateDomainXP(event, xpGained);

    // 3. Update stats
    this.updateStats(event);

    // 4. Recalculate derived state
    this.data.stage = this.calculateStage();
    this.data.primaryDomain = this.calculatePrimaryDomain();

    // 5. Check for new accessory unlocks
    const newUnlocks = this.checkAccessoryUnlocks();

    // 6. Validate equipped accessories (remove any over slot limit)
    this.validateEquipped();

    return {
      xpGained,
      totalXP: this.data.totalXP,
      stageChanged: this.data.stage !== before.stage,
      newStage: this.data.stage,
      domainChanged: this.data.primaryDomain !== before.primaryDomain,
      newDomain: this.data.primaryDomain,
      newUnlocks,
    };
  }

  /** Award XP based on hook event type */
  private awardXP(event: AnimaEvent): number {
    const hookEvent = event.metadata?.hookEvent as string | undefined;
    let xp = 0;

    switch (hookEvent) {
      case 'PreToolUse':
        xp = XP_REWARDS.toolUse;
        break;
      case 'PostToolUse':
        xp = XP_REWARDS.toolComplete;
        break;
      case 'PostToolUseFailure':
        xp = XP_REWARDS.toolFailure;
        break;
      case 'SessionStart':
        xp = XP_REWARDS.sessionStart;
        break;
      case 'SessionEnd':
        xp = XP_REWARDS.sessionEnd;
        break;
      case 'UserPromptSubmit':
        xp = XP_REWARDS.userInteraction;
        break;
      default:
        // Events without hookEvent (manual sends, etc.) get 1 XP
        xp = 1;
        break;
    }

    this.data.totalXP += xp;
    return xp;
  }

  /** Attribute XP to the relevant domain based on state */
  private updateDomainXP(event: AnimaEvent, xp: number): void {
    const domain = STATE_DOMAIN_MAP[event.state] ?? Domain.Generalist;
    this.data.domainXP[domain] += xp;
  }

  /** Update session/tool statistics */
  private updateStats(event: AnimaEvent): void {
    const now = event.timestamp || Date.now();
    if (this.data.stats.firstSeen === 0) {
      this.data.stats.firstSeen = now;
    }
    this.data.stats.lastSeen = now;

    // Track tool usage
    const tool = event.metadata?.tool as string | undefined;
    if (tool) {
      this.data.stats.toolUsage[tool] = (this.data.stats.toolUsage[tool] ?? 0) + 1;
    }

    // Track state transitions
    this.data.stats.stateTransitions[event.state] =
      (this.data.stats.stateTransitions[event.state] ?? 0) + 1;

    // Session tracking
    const hookEvent = event.metadata?.hookEvent as string | undefined;
    if (hookEvent === 'SessionStart') {
      this.data.stats.totalSessions += 1;
    }
  }

  /** Calculate evolution stage from total XP */
  private calculateStage(): EvolutionStage {
    let stage = EvolutionStage.Hatchling;
    for (const threshold of EVOLUTION_THRESHOLDS) {
      if (this.data.totalXP >= threshold.xpRequired) {
        stage = threshold.stage;
      }
    }
    return stage;
  }

  /** Determine primary domain from domain XP distribution */
  private calculatePrimaryDomain(): Domain {
    const { domainXP } = this.data;
    const specialized: [Domain, number][] = [
      [Domain.Coder, domainXP[Domain.Coder]],
      [Domain.Scholar, domainXP[Domain.Scholar]],
      [Domain.Guardian, domainXP[Domain.Guardian]],
      [Domain.Engineer, domainXP[Domain.Engineer]],
    ];

    // Sort by XP descending
    specialized.sort((a, b) => b[1] - a[1]);

    // Need at least 30% more than the second highest to be "specialized"
    const [first, second] = specialized;
    if (first[1] === 0) return Domain.Generalist;
    if (second[1] === 0) return first[0];

    const dominanceRatio = first[1] / second[1];
    return dominanceRatio >= 1.3 ? first[0] : Domain.Generalist;
  }

  /** Check which accessories should be unlocked based on current state */
  private checkAccessoryUnlocks(): string[] {
    const newUnlocks: string[] = [];

    for (const accessory of ACCESSORIES) {
      // Already unlocked?
      if (this.data.unlockedAccessories.includes(accessory.id)) continue;

      // Check stage requirement
      const stageIndex = EVOLUTION_THRESHOLDS.findIndex(t => t.stage === this.data.stage);
      const reqIndex = EVOLUTION_THRESHOLDS.findIndex(t => t.stage === accessory.minStage);
      if (stageIndex < reqIndex) continue;

      // Check domain requirement
      if (accessory.domain !== null) {
        const domainXP = this.data.domainXP[accessory.domain];
        if (domainXP < accessory.domainXpRequired) continue;
      }

      // Unlock it!
      this.data.unlockedAccessories.push(accessory.id);
      newUnlocks.push(accessory.id);
    }

    return newUnlocks;
  }

  /** Ensure equipped accessories don't exceed slot limit */
  private validateEquipped(): void {
    const maxSlots = ACCESSORY_SLOTS[this.data.stage];
    if (this.data.equippedAccessories.length > maxSlots) {
      this.data.equippedAccessories = this.data.equippedAccessories.slice(0, maxSlots);
    }
    // Remove any equipped accessories that aren't unlocked
    this.data.equippedAccessories = this.data.equippedAccessories.filter(
      id => this.data.unlockedAccessories.includes(id),
    );
  }

  // ---- Public API for accessory management ----

  /** Equip an accessory (must be unlocked). Returns false if can't equip. */
  equip(accessoryId: string): boolean {
    if (!this.data.unlockedAccessories.includes(accessoryId)) return false;
    if (this.data.equippedAccessories.includes(accessoryId)) return true; // already equipped

    const maxSlots = ACCESSORY_SLOTS[this.data.stage];
    if (this.data.equippedAccessories.length >= maxSlots) return false;

    this.data.equippedAccessories.push(accessoryId);
    return true;
  }

  /** Unequip an accessory. Returns false if wasn't equipped. */
  unequip(accessoryId: string): boolean {
    const idx = this.data.equippedAccessories.indexOf(accessoryId);
    if (idx === -1) return false;
    this.data.equippedAccessories.splice(idx, 1);
    return true;
  }

  /** Get max accessory slots for current stage */
  maxSlots(): number {
    return ACCESSORY_SLOTS[this.data.stage];
  }

  /** Get all unlocked accessories with their definitions */
  getUnlockedAccessories() {
    return ACCESSORIES.filter(a => this.data.unlockedAccessories.includes(a.id));
  }

  /** Get equipped accessory definitions */
  getEquippedAccessories() {
    return ACCESSORIES.filter(a => this.data.equippedAccessories.includes(a.id));
  }

  /** Get progress to next evolution stage (0-1) */
  getStageProgress(): { current: EvolutionStage; next: EvolutionStage | null; progress: number } {
    const thresholds = EVOLUTION_THRESHOLDS;
    const currentIdx = thresholds.findIndex(t => t.stage === this.data.stage);
    const nextIdx = currentIdx + 1;

    if (nextIdx >= thresholds.length) {
      return { current: this.data.stage, next: null, progress: 1 };
    }

    const currentThreshold = thresholds[currentIdx].xpRequired;
    const nextThreshold = thresholds[nextIdx].xpRequired;
    const progress = (this.data.totalXP - currentThreshold) / (nextThreshold - currentThreshold);

    return {
      current: this.data.stage,
      next: thresholds[nextIdx].stage,
      progress: Math.min(1, Math.max(0, progress)),
    };
  }

  /** Get domain XP distribution as percentages */
  getDomainDistribution(): Record<Domain, number> {
    const total = Object.values(this.data.domainXP).reduce((sum, xp) => sum + xp, 0);
    if (total === 0) {
      return {
        [Domain.Coder]: 0,
        [Domain.Scholar]: 0,
        [Domain.Guardian]: 0,
        [Domain.Engineer]: 0,
        [Domain.Generalist]: 0,
      };
    }
    return {
      [Domain.Coder]: this.data.domainXP[Domain.Coder] / total,
      [Domain.Scholar]: this.data.domainXP[Domain.Scholar] / total,
      [Domain.Guardian]: this.data.domainXP[Domain.Guardian] / total,
      [Domain.Engineer]: this.data.domainXP[Domain.Engineer] / total,
      [Domain.Generalist]: this.data.domainXP[Domain.Generalist] / total,
    };
  }
}

/** Summary of changes after processing an event */
export interface EvolutionDelta {
  xpGained: number;
  totalXP: number;
  stageChanged: boolean;
  newStage: EvolutionStage;
  domainChanged: boolean;
  newDomain: Domain;
  newUnlocks: string[];
}
