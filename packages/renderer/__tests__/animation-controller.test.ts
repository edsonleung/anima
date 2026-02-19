import { describe, it, expect } from 'vitest';
import { createAnimationController } from '../src/animation-controller.js';
import type { AnimationDef } from '../src/sprite-sheet.js';

const loopingAnim: AnimationDef = {
  row: 0,
  frameCount: 4,
  fps: 10,
  loop: true,
};

const oneShotAnim: AnimationDef = {
  row: 1,
  frameCount: 3,
  fps: 10,
  loop: false,
  nextState: 'idle',
};

describe('AnimationController', () => {
  it('starts at frame 0', () => {
    const ctrl = createAnimationController(loopingAnim);
    expect(ctrl.getCurrentFrame()).toBe(0);
  });

  it('advances frames based on fps timing', () => {
    const ctrl = createAnimationController(loopingAnim);
    // fps=10 → 100ms per frame

    ctrl.update(0);        // init
    ctrl.update(100);      // frame 1
    expect(ctrl.getCurrentFrame()).toBe(1);

    ctrl.update(200);      // frame 2
    expect(ctrl.getCurrentFrame()).toBe(2);
  });

  it('does not advance before frame duration', () => {
    const ctrl = createAnimationController(loopingAnim);
    ctrl.update(0);
    ctrl.update(50);       // only 50ms, need 100ms
    expect(ctrl.getCurrentFrame()).toBe(0);
  });

  it('loops back to frame 0 for looping animations', () => {
    const ctrl = createAnimationController(loopingAnim);
    ctrl.update(0);
    ctrl.update(100);  // frame 1
    ctrl.update(200);  // frame 2
    ctrl.update(300);  // frame 3
    ctrl.update(400);  // frame 4 → wraps to 0
    expect(ctrl.getCurrentFrame()).toBe(0);
    expect(ctrl.isFinished()).toBe(false);
  });

  it('stops at last frame for one-shot animations', () => {
    const ctrl = createAnimationController(oneShotAnim);
    ctrl.update(0);
    ctrl.update(100);  // frame 1
    ctrl.update(200);  // frame 2 (last)
    ctrl.update(300);  // stays at 2
    expect(ctrl.getCurrentFrame()).toBe(2);
    expect(ctrl.isFinished()).toBe(true);
  });

  it('reports nextState for one-shot animations', () => {
    const ctrl = createAnimationController(oneShotAnim);
    expect(ctrl.getNextState()).toBe('idle');
  });

  it('reports no nextState for looping animations', () => {
    const ctrl = createAnimationController(loopingAnim);
    expect(ctrl.getNextState()).toBeUndefined();
  });

  it('setAnimation resets to frame 0', () => {
    const ctrl = createAnimationController(loopingAnim);
    ctrl.update(0);
    ctrl.update(100);  // frame 1
    ctrl.update(200);  // frame 2

    ctrl.setAnimation(oneShotAnim);
    expect(ctrl.getCurrentFrame()).toBe(0);
    expect(ctrl.isFinished()).toBe(false);
  });

  it('reset resets to frame 0 without changing animation', () => {
    const ctrl = createAnimationController(loopingAnim);
    ctrl.update(0);
    ctrl.update(100);
    ctrl.update(200);

    ctrl.reset();
    expect(ctrl.getCurrentFrame()).toBe(0);
  });
});
