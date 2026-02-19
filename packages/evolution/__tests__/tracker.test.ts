import { describe, it, expect } from 'vitest';
import { AgentState, createEvent } from '@anima/protocol';
import {
  EvolutionTracker,
  EvolutionStage,
  Domain,
  EVOLUTION_THRESHOLDS,
  ACCESSORIES,
  ACCESSORY_COUNT,
  ACCESSORY_SLOTS,
  STATE_DOMAIN_MAP,
  createDefaultEvolutionData,
} from '../src/index.js';

// ---- Helpers ----

function makeEvent(
  state: AgentState,
  hookEvent?: string,
  tool?: string,
): ReturnType<typeof createEvent> {
  return createEvent(state, 'claude-code', 'test-session', {
    hookEvent,
    tool,
  });
}

// ---- Registration & Count Tests ----

describe('Evolution — registration completeness', () => {
  it('has exactly 30 accessories defined (10 per theme)', () => {
    expect(ACCESSORIES).toHaveLength(ACCESSORY_COUNT);
    expect(ACCESSORY_COUNT).toBe(30);
  });

  it('every AgentState has a domain mapping', () => {
    const allStates = Object.values(AgentState);
    for (const state of allStates) {
      expect(STATE_DOMAIN_MAP[state]).toBeDefined();
    }
  });

  it('has exactly 5 evolution stages', () => {
    expect(EVOLUTION_THRESHOLDS).toHaveLength(5);
    expect(Object.values(EvolutionStage)).toHaveLength(5);
  });

  it('evolution thresholds are in ascending XP order', () => {
    for (let i = 1; i < EVOLUTION_THRESHOLDS.length; i++) {
      expect(EVOLUTION_THRESHOLDS[i].xpRequired).toBeGreaterThan(
        EVOLUTION_THRESHOLDS[i - 1].xpRequired,
      );
    }
  });

  it('has 10 accessories per theme', () => {
    const themes = ['claude-droid', 'pixel-pet', 'rpg-hero'];
    for (const theme of themes) {
      const count = ACCESSORIES.filter(a => a.theme === theme).length;
      expect(count).toBe(10);
    }
  });

  it('every accessory has a valid theme field', () => {
    const validThemes = new Set(['claude-droid', 'pixel-pet', 'rpg-hero']);
    for (const acc of ACCESSORIES) {
      expect(validThemes.has(acc.theme)).toBe(true);
    }
  });

  it('every accessory references a valid domain or null', () => {
    const validDomains = new Set([...Object.values(Domain), null]);
    for (const acc of ACCESSORIES) {
      expect(validDomains.has(acc.domain)).toBe(true);
    }
  });

  it('every accessory references a valid evolution stage', () => {
    const validStages = new Set(Object.values(EvolutionStage));
    for (const acc of ACCESSORIES) {
      expect(validStages.has(acc.minStage)).toBe(true);
    }
  });

  it('every evolution stage has an accessory slot count', () => {
    for (const stage of Object.values(EvolutionStage)) {
      expect(typeof ACCESSORY_SLOTS[stage]).toBe('number');
    }
  });
});

// ---- Default Data ----

describe('Evolution — default data', () => {
  it('creates valid default evolution data', () => {
    const data = createDefaultEvolutionData();
    expect(data.schemaVersion).toBe(1);
    expect(data.totalXP).toBe(0);
    expect(data.stage).toBe(EvolutionStage.Hatchling);
    expect(data.primaryDomain).toBe(Domain.Generalist);
    expect(data.unlockedAccessories).toEqual([]);
    expect(data.equippedAccessories).toEqual([]);
    expect(data.stats.totalSessions).toBe(0);
  });
});

// ---- XP Awards ----

describe('Evolution — XP tracking', () => {
  it('awards XP for PreToolUse events', () => {
    const tracker = new EvolutionTracker();
    const delta = tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
    expect(delta.xpGained).toBe(2);
    expect(delta.totalXP).toBe(2);
  });

  it('awards XP for PostToolUse events', () => {
    const tracker = new EvolutionTracker();
    const delta = tracker.processEvent(makeEvent(AgentState.Thinking, 'PostToolUse', 'Edit'));
    expect(delta.xpGained).toBe(3);
  });

  it('awards XP for PostToolUseFailure events', () => {
    const tracker = new EvolutionTracker();
    const delta = tracker.processEvent(makeEvent(AgentState.Error, 'PostToolUseFailure', 'Bash'));
    expect(delta.xpGained).toBe(1);
  });

  it('awards XP for SessionStart', () => {
    const tracker = new EvolutionTracker();
    const delta = tracker.processEvent(makeEvent(AgentState.Idle, 'SessionStart'));
    expect(delta.xpGained).toBe(5);
  });

  it('awards XP for SessionEnd', () => {
    const tracker = new EvolutionTracker();
    const delta = tracker.processEvent(makeEvent(AgentState.Sleeping, 'SessionEnd'));
    expect(delta.xpGained).toBe(10);
  });

  it('awards XP for UserPromptSubmit', () => {
    const tracker = new EvolutionTracker();
    const delta = tracker.processEvent(makeEvent(AgentState.Listening, 'UserPromptSubmit'));
    expect(delta.xpGained).toBe(1);
  });

  it('awards 1 XP for events without hookEvent', () => {
    const tracker = new EvolutionTracker();
    const delta = tracker.processEvent(makeEvent(AgentState.Coding));
    expect(delta.xpGained).toBe(1);
  });

  it('accumulates XP across multiple events', () => {
    const tracker = new EvolutionTracker();
    tracker.processEvent(makeEvent(AgentState.Idle, 'SessionStart'));      // 5
    tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit')); // 2
    tracker.processEvent(makeEvent(AgentState.Thinking, 'PostToolUse', 'Edit')); // 3
    const data = tracker.getData();
    expect(data.totalXP).toBe(10);
  });
});

// ---- Domain Specialization ----

describe('Evolution — domain specialization', () => {
  it('assigns coding XP to Coder domain', () => {
    const tracker = new EvolutionTracker();
    tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
    expect(tracker.getData().domainXP[Domain.Coder]).toBe(2);
  });

  it('assigns researching XP to Scholar domain', () => {
    const tracker = new EvolutionTracker();
    tracker.processEvent(makeEvent(AgentState.Researching, 'PreToolUse', 'Read'));
    expect(tracker.getData().domainXP[Domain.Scholar]).toBe(2);
  });

  it('assigns auditing XP to Guardian domain', () => {
    const tracker = new EvolutionTracker();
    tracker.processEvent(makeEvent(AgentState.Auditing, 'PreToolUse', 'Bash'));
    expect(tracker.getData().domainXP[Domain.Guardian]).toBe(2);
  });

  it('assigns deploying XP to Engineer domain', () => {
    const tracker = new EvolutionTracker();
    tracker.processEvent(makeEvent(AgentState.Deploying, 'PreToolUse', 'Bash'));
    expect(tracker.getData().domainXP[Domain.Engineer]).toBe(2);
  });

  it('assigns thinking XP to Generalist domain', () => {
    const tracker = new EvolutionTracker();
    tracker.processEvent(makeEvent(AgentState.Thinking, 'PostToolUse', 'Edit'));
    expect(tracker.getData().domainXP[Domain.Generalist]).toBe(3);
  });

  it('identifies primary domain when one is dominant', () => {
    const tracker = new EvolutionTracker();
    // Heavily code-focused: 20 coding events vs 5 research
    for (let i = 0; i < 20; i++) {
      tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
    }
    for (let i = 0; i < 5; i++) {
      tracker.processEvent(makeEvent(AgentState.Researching, 'PreToolUse', 'Read'));
    }
    expect(tracker.getData().primaryDomain).toBe(Domain.Coder);
  });

  it('stays Generalist when domains are balanced', () => {
    const tracker = new EvolutionTracker();
    // Equal coding and research
    for (let i = 0; i < 10; i++) {
      tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
      tracker.processEvent(makeEvent(AgentState.Researching, 'PreToolUse', 'Read'));
    }
    expect(tracker.getData().primaryDomain).toBe(Domain.Generalist);
  });

  it('returns domain distribution percentages', () => {
    const tracker = new EvolutionTracker();
    tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit')); // 2 xp → coder
    tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit')); // 2 xp → coder
    const dist = tracker.getDomainDistribution();
    expect(dist[Domain.Coder]).toBe(1); // 100% coder
    expect(dist[Domain.Scholar]).toBe(0);
  });

  it('returns zero distribution when no XP', () => {
    const tracker = new EvolutionTracker();
    const dist = tracker.getDomainDistribution();
    expect(dist[Domain.Coder]).toBe(0);
    expect(dist[Domain.Scholar]).toBe(0);
  });
});

// ---- Evolution Stages ----

describe('Evolution — stage progression', () => {
  it('starts at Hatchling', () => {
    const tracker = new EvolutionTracker();
    expect(tracker.getData().stage).toBe(EvolutionStage.Hatchling);
  });

  it('evolves to Juvenile at 100 XP', () => {
    const data = createDefaultEvolutionData();
    data.totalXP = 99;
    const tracker = new EvolutionTracker(data);

    // One more event should push past 100
    const delta = tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
    expect(tracker.getData().totalXP).toBe(101);
    expect(delta.stageChanged).toBe(true);
    expect(delta.newStage).toBe(EvolutionStage.Juvenile);
  });

  it('evolves to Adult at 500 XP', () => {
    const data = createDefaultEvolutionData();
    data.totalXP = 499;
    const tracker = new EvolutionTracker(data);
    tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
    expect(tracker.getData().stage).toBe(EvolutionStage.Adult);
  });

  it('evolves to Veteran at 1500 XP', () => {
    const data = createDefaultEvolutionData();
    data.totalXP = 1499;
    const tracker = new EvolutionTracker(data);
    tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
    expect(tracker.getData().stage).toBe(EvolutionStage.Veteran);
  });

  it('evolves to Master at 5000 XP', () => {
    const data = createDefaultEvolutionData();
    data.totalXP = 4999;
    const tracker = new EvolutionTracker(data);
    tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
    expect(tracker.getData().stage).toBe(EvolutionStage.Master);
  });

  it('reports stageChanged=false when stage does not change', () => {
    const tracker = new EvolutionTracker();
    const delta = tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
    expect(delta.stageChanged).toBe(false);
    expect(delta.newStage).toBe(EvolutionStage.Hatchling);
  });

  it('calculates stage progress correctly', () => {
    const data = createDefaultEvolutionData();
    data.totalXP = 50;
    const tracker = new EvolutionTracker(data);
    // Force recalculate by processing an event
    tracker.processEvent(makeEvent(AgentState.Idle));
    const progress = tracker.getStageProgress();
    expect(progress.current).toBe(EvolutionStage.Hatchling);
    expect(progress.next).toBe(EvolutionStage.Juvenile);
    // 51/100 = 0.51
    expect(progress.progress).toBeCloseTo(0.51, 1);
  });

  it('returns progress=1 and next=null at Master stage', () => {
    const data = createDefaultEvolutionData();
    data.totalXP = 10000;
    data.stage = EvolutionStage.Master;
    const tracker = new EvolutionTracker(data);
    const progress = tracker.getStageProgress();
    expect(progress.current).toBe(EvolutionStage.Master);
    expect(progress.next).toBeNull();
    expect(progress.progress).toBe(1);
  });
});

// ---- Accessory Unlocks ----

describe('Evolution — accessory system', () => {
  it('unlocks tiny-sparkle at Juvenile stage', () => {
    const data = createDefaultEvolutionData();
    data.totalXP = 99;
    const tracker = new EvolutionTracker(data);
    const delta = tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
    expect(delta.newUnlocks).toContain('tiny-sparkle');
    expect(tracker.getData().unlockedAccessories).toContain('tiny-sparkle');
  });

  it('unlocks glow-ring at Adult stage', () => {
    const data = createDefaultEvolutionData();
    data.totalXP = 499;
    const tracker = new EvolutionTracker(data);
    const delta = tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
    expect(delta.newUnlocks).toContain('glow-ring');
  });

  it('unlocks hacker-hood when Veteran + 500 coder XP', () => {
    const data = createDefaultEvolutionData();
    data.totalXP = 1499;
    data.domainXP[Domain.Coder] = 499;
    const tracker = new EvolutionTracker(data);
    const delta = tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
    // Now totalXP=1501, coderXP=501
    expect(delta.newUnlocks).toContain('hacker-hood');
  });

  it('does not unlock domain accessory for wrong domain', () => {
    const data = createDefaultEvolutionData();
    data.totalXP = 1499;
    data.domainXP[Domain.Scholar] = 499;
    // Scholar XP only, not Coder
    const tracker = new EvolutionTracker(data);
    const delta = tracker.processEvent(makeEvent(AgentState.Researching, 'PreToolUse', 'Read'));
    expect(delta.newUnlocks).not.toContain('hacker-hood');
    expect(delta.newUnlocks).toContain('scholar-glasses');
  });

  it('does not duplicate unlocks', () => {
    const data = createDefaultEvolutionData();
    data.totalXP = 200;
    data.unlockedAccessories = ['tiny-sparkle'];
    const tracker = new EvolutionTracker(data);
    const delta = tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
    expect(delta.newUnlocks).not.toContain('tiny-sparkle');
  });

  it('equips an unlocked accessory', () => {
    const data = createDefaultEvolutionData();
    data.totalXP = 200;
    data.stage = EvolutionStage.Juvenile;
    data.unlockedAccessories = ['tiny-sparkle'];
    const tracker = new EvolutionTracker(data);

    expect(tracker.equip('tiny-sparkle')).toBe(true);
    expect(tracker.getData().equippedAccessories).toContain('tiny-sparkle');
  });

  it('refuses to equip a locked accessory', () => {
    const tracker = new EvolutionTracker();
    expect(tracker.equip('hacker-hood')).toBe(false);
  });

  it('refuses to equip beyond slot limit', () => {
    const data = createDefaultEvolutionData();
    data.totalXP = 200;
    data.stage = EvolutionStage.Juvenile; // 1 slot
    data.unlockedAccessories = ['tiny-sparkle', 'glow-ring'];
    const tracker = new EvolutionTracker(data);

    expect(tracker.equip('tiny-sparkle')).toBe(true);
    expect(tracker.equip('glow-ring')).toBe(false); // slot full
  });

  it('unequips an accessory', () => {
    const data = createDefaultEvolutionData();
    data.totalXP = 200;
    data.stage = EvolutionStage.Juvenile;
    data.unlockedAccessories = ['tiny-sparkle'];
    data.equippedAccessories = ['tiny-sparkle'];
    const tracker = new EvolutionTracker(data);

    expect(tracker.unequip('tiny-sparkle')).toBe(true);
    expect(tracker.getData().equippedAccessories).not.toContain('tiny-sparkle');
  });

  it('unequip returns false for non-equipped accessory', () => {
    const tracker = new EvolutionTracker();
    expect(tracker.unequip('tiny-sparkle')).toBe(false);
  });

  it('returns correct max slots per stage', () => {
    expect(ACCESSORY_SLOTS[EvolutionStage.Hatchling]).toBe(0);
    expect(ACCESSORY_SLOTS[EvolutionStage.Juvenile]).toBe(1);
    expect(ACCESSORY_SLOTS[EvolutionStage.Adult]).toBe(2);
    expect(ACCESSORY_SLOTS[EvolutionStage.Veteran]).toBe(3);
    expect(ACCESSORY_SLOTS[EvolutionStage.Master]).toBe(5);
  });
});

// ---- Stats Tracking ----

describe('Evolution — stats tracking', () => {
  it('tracks total sessions', () => {
    const tracker = new EvolutionTracker();
    tracker.processEvent(makeEvent(AgentState.Idle, 'SessionStart'));
    tracker.processEvent(makeEvent(AgentState.Idle, 'SessionStart'));
    expect(tracker.getData().stats.totalSessions).toBe(2);
  });

  it('tracks tool usage counts', () => {
    const tracker = new EvolutionTracker();
    tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
    tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
    tracker.processEvent(makeEvent(AgentState.Researching, 'PreToolUse', 'Read'));
    expect(tracker.getData().stats.toolUsage['Edit']).toBe(2);
    expect(tracker.getData().stats.toolUsage['Read']).toBe(1);
  });

  it('tracks state transition counts', () => {
    const tracker = new EvolutionTracker();
    tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
    tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Write'));
    expect(tracker.getData().stats.stateTransitions['coding']).toBe(2);
  });

  it('records first and last seen timestamps', () => {
    const tracker = new EvolutionTracker();
    const event1 = makeEvent(AgentState.Idle, 'SessionStart');
    tracker.processEvent(event1);
    const data = tracker.getData();
    expect(data.stats.firstSeen).toBe(event1.timestamp);
    expect(data.stats.lastSeen).toBe(event1.timestamp);
  });
});

// ---- Data loading ----

describe('Evolution — data loading', () => {
  it('loads data from constructor', () => {
    const data = createDefaultEvolutionData();
    data.totalXP = 42;
    const tracker = new EvolutionTracker(data);
    expect(tracker.getData().totalXP).toBe(42);
  });

  it('does not mutate original data passed to constructor', () => {
    const data = createDefaultEvolutionData();
    data.totalXP = 100;
    const tracker = new EvolutionTracker(data);
    tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));
    expect(data.totalXP).toBe(100); // original unchanged
  });

  it('loads new data via loadData()', () => {
    const tracker = new EvolutionTracker();
    tracker.processEvent(makeEvent(AgentState.Coding, 'PreToolUse', 'Edit'));

    const freshData = createDefaultEvolutionData();
    freshData.totalXP = 999;
    tracker.loadData(freshData);

    expect(tracker.getData().totalXP).toBe(999);
  });
});
