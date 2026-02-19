import { describe, it, expect } from 'vitest';
import { ALL_STATES } from '@anima/protocol';
import { validateManifest } from '../src/sprite-sheet.js';
import type { SpriteManifest } from '../src/sprite-sheet.js';

describe('validateManifest', () => {
  it('returns empty array when all required states have animations', () => {
    const manifest: SpriteManifest = {
      frameWidth: 64,
      frameHeight: 64,
      animations: {
        idle: { row: 0, frameCount: 4, fps: 4, loop: true },
        thinking: { row: 1, frameCount: 6, fps: 8, loop: true },
      },
    };
    const missing = validateManifest(manifest, ['idle', 'thinking']);
    expect(missing).toEqual([]);
  });

  it('returns missing state names', () => {
    const manifest: SpriteManifest = {
      frameWidth: 64,
      frameHeight: 64,
      animations: {
        idle: { row: 0, frameCount: 4, fps: 4, loop: true },
      },
    };
    const missing = validateManifest(manifest, ['idle', 'coding', 'sleeping']);
    expect(missing).toEqual(['coding', 'sleeping']);
  });

  it('validates against all AgentState values', () => {
    // Build a complete manifest
    const animations: Record<string, any> = {};
    ALL_STATES.forEach((state, i) => {
      animations[state] = { row: i, frameCount: 4, fps: 4, loop: true };
    });
    const manifest: SpriteManifest = {
      frameWidth: 64,
      frameHeight: 64,
      animations,
    };
    const missing = validateManifest(manifest, ALL_STATES);
    expect(missing).toEqual([]);
  });
});
