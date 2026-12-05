import type { AnimalDefinition } from '../data/animals';

export const AIM_Y = 96;
export const AIM_TOP_CLEARANCE = 52;
export const AIM_MIN_Y = 28;
export const PREVIEW_TOWER_CLEARANCE = 14;

export interface RotatedBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

export function rotatedCollisionBounds(
  definition: AnimalDefinition,
  angleDeg: number,
): RotatedBounds {
  const radians = angleDeg * Math.PI / 180;
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);
  const originX = definition.display.width / 2;
  const originY = definition.display.height / 2;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const point of definition.collision.outline) {
    const relativeX = point.x - originX;
    const relativeY = point.y - originY;
    const rotatedX = relativeX * cosine - relativeY * sine;
    const rotatedY = relativeX * sine + relativeY * cosine;
    minX = Math.min(minX, rotatedX);
    maxX = Math.max(maxX, rotatedX);
    minY = Math.min(minY, rotatedY);
    maxY = Math.max(maxY, rotatedY);
  }

  return { minX, maxX, minY, maxY };
}

export function maximumVisibleRotationRadius(definition: AnimalDefinition): number {
  const originX = definition.display.width / 2;
  const originY = definition.display.height / 2;
  const { minX, minY, maxX, maxY } = definition.collision.alphaBounds;
  const corners = [
    { x: minX, y: minY },
    { x: maxX, y: minY },
    { x: maxX, y: maxY },
    { x: minX, y: maxY },
  ];
  return Math.max(...corners.map((point) => Math.hypot(
    point.x - originX,
    point.y - originY,
  )));
}

/**
 * Computes the preview center Y so the animal stays clear of the top HUD and
 * also clears the top of an already-tall tower before dropping.
 */
export function computePreviewAimY(
  definition: AnimalDefinition,
  angleDeg = 0,
  towerTopY: number | null = null,
): number {
  const defaultY = Math.max(AIM_Y, AIM_TOP_CLEARANCE + maximumVisibleRotationRadius(definition));
  if (towerTopY === null || !Number.isFinite(towerTopY)) {
    return defaultY;
  }

  const bounds = rotatedCollisionBounds(definition, angleDeg);
  const clearedY = towerTopY - PREVIEW_TOWER_CLEARANCE - bounds.maxY;
  return Math.max(AIM_MIN_Y, Math.min(defaultY, clearedY));
}
