import type { AgentState } from '@anima/protocol';

/**
 * Defines a single animation sequence in the sprite sheet.
 */
export interface AnimationDef {
  /** Which row in the sprite sheet this animation occupies. */
  row: number;
  /** Number of frames in this animation. */
  frameCount: number;
  /** Playback speed in frames per second. */
  fps: number;
  /** Whether the animation loops or plays once. */
  loop: boolean;
  /** For one-shot animations: which state to transition to after the last frame. */
  nextState?: string;
}

/**
 * Defines a tool sprite's position in the tool sprite sheet.
 */
export interface ToolSpriteDef {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The manifest file that accompanies a sprite sheet.
 * Describes frame dimensions, animation sequences, and tool sprites.
 */
export interface SpriteManifest {
  /** Width of a single frame in pixels. */
  frameWidth: number;
  /** Height of a single frame in pixels. */
  frameHeight: number;
  /** Map of state name → animation definition. */
  animations: Record<string, AnimationDef>;
  /** Optional: tool sprite definitions. */
  toolSprites?: Record<string, ToolSpriteDef>;
  /** Optional: separate sprite sheet file for tools. */
  toolSpriteSheet?: string;
  /** Where to anchor the tool sprite on the character (x, y from top-left of frame). */
  toolAnchor?: { x: number; y: number };
  /** Per-state anchor overrides for tool sprites. */
  toolAnchorOverrides?: Record<string, { x: number; y: number }>;
}

/**
 * Validates that a manifest has animations for all required states.
 * Returns missing state names, or empty array if valid.
 */
export function validateManifest(manifest: SpriteManifest, requiredStates: string[]): string[] {
  const missing: string[] = [];
  for (const state of requiredStates) {
    if (!manifest.animations[state]) {
      missing.push(state);
    }
  }
  return missing;
}
