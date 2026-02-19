import type { AnimationDef } from './sprite-sheet.js';

/**
 * Controls frame timing and playback for a single animation.
 */
export interface AnimationController {
  /** Get the current frame index (0-based). */
  getCurrentFrame(): number;
  /** Advance the animation based on elapsed time. Returns true if frame changed. */
  update(timestamp: number): boolean;
  /** Switch to a new animation definition. Resets frame to 0. */
  setAnimation(anim: AnimationDef): void;
  /** Whether the current animation has finished (only relevant for non-looping). */
  isFinished(): boolean;
  /** Get the next state to transition to (for one-shot animations). */
  getNextState(): string | undefined;
  /** Reset to frame 0. */
  reset(): void;
}

export function createAnimationController(initialAnim: AnimationDef): AnimationController {
  let currentAnim = initialAnim;
  let currentFrame = 0;
  let lastFrameTime = 0;
  let initialized = false;
  let finished = false;

  return {
    getCurrentFrame() {
      return currentFrame;
    },

    update(timestamp: number) {
      if (finished) return false;

      const frameDuration = 1000 / currentAnim.fps;

      if (!initialized) {
        lastFrameTime = timestamp;
        initialized = true;
        return false;
      }

      if (timestamp - lastFrameTime < frameDuration) {
        return false;
      }

      lastFrameTime = timestamp;
      currentFrame++;

      if (currentFrame >= currentAnim.frameCount) {
        if (currentAnim.loop) {
          currentFrame = 0;
        } else {
          currentFrame = currentAnim.frameCount - 1;
          finished = true;
        }
      }

      return true;
    },

    setAnimation(anim: AnimationDef) {
      currentAnim = anim;
      currentFrame = 0;
      lastFrameTime = 0;
      initialized = false;
      finished = false;
    },

    isFinished() {
      return finished;
    },

    getNextState() {
      return currentAnim.nextState;
    },

    reset() {
      currentFrame = 0;
      lastFrameTime = 0;
      initialized = false;
      finished = false;
    },
  };
}
