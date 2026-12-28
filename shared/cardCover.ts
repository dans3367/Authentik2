// Positions are measured from the center of the 360 × 180 email cover.
// Use the same units regardless of the preview width or output resolution.
export const CARD_COVER_WIDTH = 360;
export const CARD_COVER_HEIGHT = CARD_COVER_WIDTH / 2;
export const MAX_COVER_SCALE = 3;

export type Point = { x: number; y: number };
export type CoverPlacement = { position: Point; scale: number };
export const defaultPlacement: CoverPlacement = { position: { x: 0, y: 0 }, scale: 1 };

function finite(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function readPlacement(position?: Partial<Point>, scale?: number): CoverPlacement {
  return {
    position: { x: finite(position?.x, 0), y: finite(position?.y, 0) },
    scale: Math.min(MAX_COVER_SCALE, Math.max(0.001, finite(scale, 1))),
  };
}

export function isAdjusted({ position, scale }: CoverPlacement) {
  return scale !== 1 || position.x !== 0 || position.y !== 0;
}

export function coverLayout(source: { width: number; height: number }, placement: CoverPlacement) {
  const horizontal = CARD_COVER_WIDTH / source.width;
  const vertical = CARD_COVER_HEIGHT / source.height;
  const fill = Math.max(horizontal, vertical);
  const fit = Math.min(horizontal, vertical) / fill;
  // Allow fitting the whole photo as well as the old 80% zoom setting.
  const min = Math.min(0.8, fit);
  const scale = Math.min(MAX_COVER_SCALE, Math.max(min, placement.scale));
  const width = source.width * fill * scale;
  const height = source.height * fill * scale;
  // Keep a larger image covering the frame, and a smaller one inside it.
  const constrain = (offset: number, space: number) => {
    const limit = Math.abs(space) / 2;
    return Math.max(-limit, Math.min(limit, offset));
  };
  const x = constrain(placement.position.x, CARD_COVER_WIDTH - width);
  const y = constrain(placement.position.y, CARD_COVER_HEIGHT - height);
  return {
    width, height, fit, min, scale, position: { x, y },
    left: (CARD_COVER_WIDTH - width) / 2 + x,
    top: (CARD_COVER_HEIGHT - height) / 2 + y,
  };
}
