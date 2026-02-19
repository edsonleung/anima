import type { SpriteManifest } from './sprite-sheet.js';
import { createAnimationController, type AnimationController } from './animation-controller.js';
import { resolveToolSprite } from './tool-layer.js';

export interface Renderer {
  /** Switch to a new animation state. Optionally set the active tool. */
  setState(state: string, tool?: string | null): void;
  /** Get the current state name. */
  getState(): string;
  /** Start the render loop. */
  start(): void;
  /** Stop the render loop. */
  stop(): void;
  /** Clean up resources. */
  destroy(): void;
  /** Callback when a one-shot animation finishes and wants to transition. */
  onAnimationComplete(callback: (nextState: string) => void): void;
}

export interface RendererOptions {
  canvas: HTMLCanvasElement;
  spriteSheet: HTMLImageElement;
  manifest: SpriteManifest;
  toolSpriteSheet?: HTMLImageElement;
  /** Scale factor for rendering (default: 1). */
  scale?: number;
}

export function createRenderer(options: RendererOptions): Renderer {
  const { canvas, spriteSheet, manifest, toolSpriteSheet, scale = 1 } = options;
  const ctx = canvas.getContext('2d')!;

  // Set canvas size
  canvas.width = manifest.frameWidth * scale;
  canvas.height = manifest.frameHeight * scale;

  // Pixel art rendering — no smoothing
  ctx.imageSmoothingEnabled = false;

  let currentState = 'idle';
  let currentTool: string | null = null;
  let animFrameId: number | null = null;
  let completeCallback: ((nextState: string) => void) | null = null;

  // Get initial animation (fallback to first available)
  const initialAnimName = manifest.animations[currentState] ? currentState : Object.keys(manifest.animations)[0];
  const controller: AnimationController = createAnimationController(
    manifest.animations[initialAnimName],
  );

  function render(timestamp: number) {
    const frameChanged = controller.update(timestamp);

    // Check for one-shot completion
    if (controller.isFinished()) {
      const nextState = controller.getNextState();
      if (nextState && completeCallback) {
        completeCallback(nextState);
        return; // The callback will trigger setState which restarts the loop
      }
    }

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw base character frame
    const frame = controller.getCurrentFrame();
    const anim = manifest.animations[currentState];
    if (anim) {
      ctx.drawImage(
        spriteSheet,
        frame * manifest.frameWidth,         // source x
        anim.row * manifest.frameHeight,     // source y
        manifest.frameWidth,                  // source width
        manifest.frameHeight,                 // source height
        0, 0,                                // dest x, y
        canvas.width, canvas.height,         // dest width, height
      );
    }

    // Draw tool sprite overlay
    if (currentTool && toolSpriteSheet) {
      const toolInfo = resolveToolSprite(manifest, currentTool, currentState);
      if (toolInfo) {
        ctx.drawImage(
          toolSpriteSheet,
          toolInfo.sprite.x,
          toolInfo.sprite.y,
          toolInfo.sprite.width,
          toolInfo.sprite.height,
          toolInfo.anchorX * scale,
          toolInfo.anchorY * scale,
          toolInfo.sprite.width * scale,
          toolInfo.sprite.height * scale,
        );
      }
    }

    animFrameId = requestAnimationFrame(render);
  }

  return {
    setState(state: string, tool?: string | null) {
      if (state === currentState && tool === currentTool) return;

      const anim = manifest.animations[state];
      if (!anim) return; // Invalid state, ignore

      currentState = state;
      currentTool = tool ?? null;
      controller.setAnimation(anim);
    },

    getState() {
      return currentState;
    },

    start() {
      if (animFrameId !== null) return;
      animFrameId = requestAnimationFrame(render);
    },

    stop() {
      if (animFrameId !== null) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
    },

    destroy() {
      this.stop();
      completeCallback = null;
    },

    onAnimationComplete(callback) {
      completeCallback = callback;
    },
  };
}
