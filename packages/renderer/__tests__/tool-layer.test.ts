import { describe, it, expect } from 'vitest';
import { resolveToolSprite } from '../src/tool-layer.js';
import type { SpriteManifest } from '../src/sprite-sheet.js';

const manifest: SpriteManifest = {
  frameWidth: 64,
  frameHeight: 64,
  animations: {
    idle: { row: 0, frameCount: 4, fps: 4, loop: true },
    coding: { row: 1, frameCount: 8, fps: 12, loop: true },
  },
  toolSprites: {
    Edit: { x: 0, y: 0, width: 24, height: 24 },
    Bash: { x: 24, y: 0, width: 24, height: 24 },
  },
  toolSpriteSheet: 'tools.png',
  toolAnchor: { x: 40, y: 32 },
  toolAnchorOverrides: {
    coding: { x: 44, y: 28 },
  },
};

describe('resolveToolSprite', () => {
  it('returns sprite and default anchor for known tool', () => {
    const result = resolveToolSprite(manifest, 'Edit', 'idle');
    expect(result).not.toBeNull();
    expect(result!.sprite).toEqual({ x: 0, y: 0, width: 24, height: 24 });
    expect(result!.anchorX).toBe(40);
    expect(result!.anchorY).toBe(32);
  });

  it('uses per-state anchor override when available', () => {
    const result = resolveToolSprite(manifest, 'Edit', 'coding');
    expect(result).not.toBeNull();
    expect(result!.anchorX).toBe(44);
    expect(result!.anchorY).toBe(28);
  });

  it('returns null for unknown tool', () => {
    const result = resolveToolSprite(manifest, 'UnknownTool', 'idle');
    expect(result).toBeNull();
  });

  it('returns null when manifest has no toolSprites', () => {
    const bare: SpriteManifest = {
      frameWidth: 64,
      frameHeight: 64,
      animations: { idle: { row: 0, frameCount: 4, fps: 4, loop: true } },
    };
    const result = resolveToolSprite(bare, 'Edit', 'idle');
    expect(result).toBeNull();
  });

  it('returns null when manifest has no toolAnchor', () => {
    const noAnchor: SpriteManifest = {
      frameWidth: 64,
      frameHeight: 64,
      animations: { idle: { row: 0, frameCount: 4, fps: 4, loop: true } },
      toolSprites: { Edit: { x: 0, y: 0, width: 24, height: 24 } },
    };
    const result = resolveToolSprite(noAnchor, 'Edit', 'idle');
    expect(result).toBeNull();
  });
});
