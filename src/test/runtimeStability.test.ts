import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameAudio } from '../game/audio/GameAudio';
import {
  AIM_MIN_Y,
  PREVIEW_TOWER_CLEARANCE,
  computePreviewAimY,
  rotatedCollisionBounds,
} from '../game/core/previewLayout';
import { ANIMALS, getAnimalDefinition } from '../game/data/animals';

describe('preview tower clearance', () => {
  it('raises tall animals above a safe high tower so they do not spawn overlapping it', () => {
    const giraffe = getAnimalDefinition('giraffe');
    const towerTopY = 160;
    const centerY = computePreviewAimY(giraffe, 0, towerTopY);
    const bounds = rotatedCollisionBounds(giraffe, 0);

    expect(centerY).toBeGreaterThanOrEqual(AIM_MIN_Y);
    expect(centerY + bounds.maxY).toBeLessThanOrEqual(towerTopY - PREVIEW_TOWER_CLEARANCE + 1e-6);
  });

  it('keeps default aim height when there is no tower or plenty of space', () => {
    for (const animal of ANIMALS) {
      expect(computePreviewAimY(animal, 0, null)).toBe(computePreviewAimY(animal, 0, 540));
    }
  });
});

describe('GameAudio resilience', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does not throw when AudioContext is unavailable or fails to construct', () => {
    vi.stubGlobal('AudioContext', undefined);
    const audio = new GameAudio();
    expect(() => audio.unlock()).not.toThrow();
    expect(() => audio.play('drop')).not.toThrow();
    expect(() => audio.destroy()).not.toThrow();

    vi.stubGlobal('AudioContext', class {
      constructor() {
        throw new Error('Blocked by browser policy');
      }
    });
    const blockedAudio = new GameAudio();
    expect(() => blockedAudio.play('settle')).not.toThrow();
  });

  it('skips creating an AudioContext or playing tones while muted', () => {
    const construct = vi.fn();
    vi.stubGlobal('AudioContext', class {
      constructor() {
        construct();
      }
    });
    const audio = new GameAudio();
    audio.setMuted(true);
    expect(audio.isMuted()).toBe(true);
    audio.play('drop');
    expect(construct).not.toHaveBeenCalled();
  });
});
