import type { SpriteManifest, ToolSpriteDef } from './sprite-sheet.js';

/**
 * Resolves the tool sprite and anchor position for a given tool and animation state.
 * Returns null if no tool sprite exists for the given tool.
 */
export function resolveToolSprite(
  manifest: SpriteManifest,
  toolName: string,
  currentState: string,
): { sprite: ToolSpriteDef; anchorX: number; anchorY: number } | null {
  if (!manifest.toolSprites || !manifest.toolAnchor) {
    return null;
  }

  const sprite = manifest.toolSprites[toolName];
  if (!sprite) return null;

  // Check for per-state anchor override
  const override = manifest.toolAnchorOverrides?.[currentState];
  const anchorX = override?.x ?? manifest.toolAnchor.x;
  const anchorY = override?.y ?? manifest.toolAnchor.y;

  return { sprite, anchorX, anchorY };
}
