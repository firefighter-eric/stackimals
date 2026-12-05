import { describe, expect, it } from 'vitest';

import {
  analyzeStack,
  chooseAIPlacement,
  rotatedDisplaySize,
  shouldSwapAIAnimal,
  type AIPlacementDecision,
} from '../game/ai/placementAI';
import { ANIMAL_IDS, type StackBodySnapshot } from '../game/core/types';
import { getAnimalDefinition, getPhysicsCollision } from '../game/data/animals';

const bodies: readonly StackBodySnapshot[] = [
  {
    id: 'base-bear',
    animalId: 'bear',
    owner: 'player',
    aabb: { minX: 130, maxX: 230, minY: 280, maxY: 360 },
    position: { x: 180, y: 320 },
    angle: 0,
  },
  {
    id: 'top-cat',
    animalId: 'cat',
    owner: 'ai',
    aabb: { minX: 155, maxX: 225, minY: 215, maxY: 285 },
    position: { x: 190, y: 250 },
    angle: 0,
  },
];

describe('stack analysis', () => {
  it('derives a tower center and top support region from AABBs', () => {
    const analysis = analyzeStack(bodies, { minX: 100, maxX: 300 });

    expect(analysis.towerBounds).toEqual({ minX: 130, maxX: 230, minY: 215, maxY: 360 });
    expect(analysis.supportBodyIds).toEqual(['top-cat']);
    expect(analysis.supportSpans).toEqual([{ minX: 155, maxX: 225 }]);
    expect(analysis.towerCenterX).toBeGreaterThanOrEqual(180);
    expect(analysis.towerCenterX).toBeLessThanOrEqual(190);
  });

  it('uses the platform as support when the tower is empty', () => {
    const analysis = analyzeStack([], { minX: 90, maxX: 310 });
    expect(analysis.supportSpans).toEqual([{ minX: 90, maxX: 310 }]);
    expect(analysis.towerCenterX).toBe(200);
  });
});

describe('chooseAIPlacement', () => {
  it('is reproducible, legal, and selects an allowed angle', () => {
    const context = {
      animalId: 'rabbit' as const,
      bodies,
      platform: { minX: 100, maxX: 300 },
      playfield: { minX: 20, maxX: 380 },
    };
    const first = chooseAIPlacement(context, 'ai-turn-7');
    const second = chooseAIPlacement(context, 'ai-turn-7');
    const size = rotatedDisplaySize(context.animalId, first.angle);

    expect(first).toEqual(second);
    expect(getAnimalDefinition(context.animalId).allowedAngles).toContain(first.angle);
    expect(first.x - size.width / 2).toBeGreaterThanOrEqual(context.playfield.minX - 1e-6);
    expect(first.x + size.width / 2).toBeLessThanOrEqual(context.playfield.maxX + 1e-6);
    expect(first.supportRatio).toBeGreaterThan(0);
    expect(first.usedFallback).toBe(false);
  });

  it('has a deterministic narrow-playfield fallback', () => {
    const decision = chooseAIPlacement({
      animalId: 'bear',
      bodies: [],
      platform: { minX: 0, maxX: 20 },
      playfield: { minX: 0, maxX: 20 },
    }, 17);

    expect(decision.usedFallback).toBe(true);
    expect(decision.x).toBe(10);
    expect(getAnimalDefinition('bear').allowedAngles).toContain(decision.angle);
  });

  it('uses every animal in a posture that matches its play style', () => {
    for (const animalId of ANIMAL_IDS) {
      const animal = getAnimalDefinition(animalId);
      const decision = chooseAIPlacement({
        animalId,
        bodies: [],
        platform: { minX: 48, maxX: 342 },
        playfield: { minX: 34, maxX: 356 },
      }, `featured-${animalId}`);

      expect(animal.gameplay.preferredAngles).toContain(decision.angle);
      expect(decision.usedFallback).toBe(false);
    }
  });

  it('keeps actual physics outlines inside the field even when support is at either edge', () => {
    for (const animalId of ANIMAL_IDS) {
      const animal = getAnimalDefinition(animalId);
      for (const edge of [34, 356]) {
        for (let seed = 0; seed < 8; seed++) {
          const decision = chooseAIPlacement({
            animalId,
            bodies: [{ ...bodies[0]!, aabb: { minX: edge - 10, maxX: edge + 10, minY: 300, maxY: 350 } }],
            platform: { minX: 48, maxX: 342 },
            playfield: { minX: 34, maxX: 356 },
          }, seed);
          const radians = decision.angle * Math.PI / 180;
          // Decisions are texture-center coordinates, including for asymmetric
          // physics origins and the stable proxy outlines used at runtime.
          const xs = getPhysicsCollision(animal).outline.map((point) => decision.x
            + (point.x - animal.display.width / 2) * Math.cos(radians)
            - (point.y - animal.display.height / 2) * Math.sin(radians));
          expect(Math.min(...xs), `${animalId} / ${decision.angle} / left`).toBeGreaterThanOrEqual(34 - 1e-6);
          expect(Math.max(...xs), `${animalId} / ${decision.angle} / right`).toBeLessThanOrEqual(356 + 1e-6);
        }
      }
    }
  });

  it('aligns asymmetric animal physical centroids over a narrow centered support', () => {
    const cat = getAnimalDefinition('cat');
    const shape = getPhysicsCollision(cat);
    const supportCenter = 195;
    const decision = chooseAIPlacement({
      animalId: 'cat',
      bodies: [{
        id: 'narrow-post',
        animalId: 'turtle',
        owner: 'player',
        aabb: { minX: supportCenter - 22, maxX: supportCenter + 22, minY: 400, maxY: 450 },
        position: { x: supportCenter, y: 425 },
        angle: 0,
      }],
      platform: { minX: 48, maxX: 342 },
      playfield: { minX: 34, maxX: 356 },
    }, 'asymmetric-cat');

    const radians = decision.angle * Math.PI / 180;
    const centroidRelX = shape.textureOrigin.x * cat.display.width - cat.display.width / 2;
    const centroidRelY = shape.textureOrigin.y * cat.display.height - cat.display.height / 2;
    const placedCentroidX = decision.x + centroidRelX * Math.cos(radians) - centroidRelY * Math.sin(radians);
    expect(Math.abs(placedCentroidX - supportCenter)).toBeLessThan(8);
  });
});

describe('AI animal swapping', () => {
  const decision = (overrides: Partial<AIPlacementDecision>): AIPlacementDecision => ({
    x: 195,
    angle: 0,
    score: 8,
    supportRatio: 0.6,
    towerCenterX: 195,
    supportSpans: [{ minX: 100, maxX: 290 }],
    usedFallback: false,
    ...overrides,
  });

  it('uses a swap for a materially safer queued animal', () => {
    expect(shouldSwapAIAnimal(
      decision({ score: 7.2, supportRatio: 0.52 }),
      decision({ score: 8.1, supportRatio: 0.72 }),
    )).toBe(true);
  });

  it('keeps the current animal when the alternative is not meaningfully better', () => {
    expect(shouldSwapAIAnimal(
      decision({ score: 8, supportRatio: 0.76 }),
      decision({ score: 8.2, supportRatio: 0.78 }),
    )).toBe(false);
    expect(shouldSwapAIAnimal(
      decision({ usedFallback: false }),
      decision({ usedFallback: true }),
    )).toBe(false);
  });
});
