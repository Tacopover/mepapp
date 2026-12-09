import type { LinePattern, RiserArrowPair, Segment, Vec2 } from '@mepapp/core';

/** One free riser anchor on the shown page. The UI builds it. */
export interface RiserAnchor {
  riserId: string;
  label: string;
  networkTypeId: string;
  networkTypeName: string;
  anchorPt: Vec2;
  /** The arrows drawn at the ring. Absent: no arrows (the ring is drawn alone). */
  arrows?: RiserArrowPair;
  /** Hex color of the network type of the riser, as NetworkType.color ('#2196f3'). The arrows draw only when this is set. */
  arrowColor?: string;
  /** Line pattern of the network type of the riser. Absent: solid. */
  arrowPattern?: LinePattern;
}

export type AnchorEndDecision =
  | { kind: 'join'; anchor: RiserAnchor }
  | { kind: 'blocked'; anchor: RiserAnchor; text: string };

/**
 * Anchors whose network type has at least one of the given segments (the caller passes the segments of the shown page). Keeps the order.
 * `alsoType` is the active network type while the Segment tool is active (D-B-159): a ring of that type shows on a page with no segment of the type yet.
 */
export function visibleRiserAnchors(anchors: readonly RiserAnchor[], segments: readonly Segment[], alsoType?: string | null): RiserAnchor[] {
  const typeIds = new Set(segments.map((s) => s.networkTypeId));
  if (typeof alsoType === 'string') typeIds.add(alsoType);
  return anchors.filter((a) => typeIds.has(a.networkTypeId));
}

/** The nearest anchor within `radius` (inclusive, pt) of `point`, or null. */
export function anchorAtPoint(point: Vec2, anchors: readonly RiserAnchor[], radius: number): RiserAnchor | null {
  let best: RiserAnchor | null = null;
  let bestDistance = Infinity;
  for (const anchor of anchors) {
    const distance = Math.hypot(anchor.anchorPt.x - point.x, anchor.anchorPt.y - point.y);
    if (distance <= radius && distance < bestDistance) {
      best = anchor;
      bestDistance = distance;
    }
  }
  return best;
}

/** A fitting this close (pt) to a ring centre counts as on the ring. Same tolerance as SketchScene.riserAnchorFittingId. */
export const FITTING_ON_RING_PT = 0.5;

/** The fitting of `fittings` nearest to the ring centre, when it lies within FITTING_ON_RING_PT (inclusive). Null otherwise. */
export function fittingOnRing<T extends { position: Vec2 }>(anchor: RiserAnchor, fittings: readonly T[]): T | null {
  let best: T | null = null;
  let bestDistance = Infinity;
  for (const fitting of fittings) {
    const distance = Math.hypot(fitting.position.x - anchor.anchorPt.x, fitting.position.y - anchor.anchorPt.y);
    if (distance <= FITTING_ON_RING_PT && distance < bestDistance) {
      best = fitting;
      bestDistance = distance;
    }
  }
  return best;
}

/** 'join' when segmentTypeId equals the anchor's networkTypeId, else 'blocked' with text from anchorRefusalText. */
export function decideAnchorEnd(anchor: RiserAnchor, segmentTypeId: string, segmentTypeName: string): AnchorEndDecision {
  if (segmentTypeId === anchor.networkTypeId) return { kind: 'join', anchor };
  return { kind: 'blocked', anchor, text: anchorRefusalText(anchor, segmentTypeName) };
}

/** Exactly: `${anchor.label} takes only ${anchor.networkTypeName}. This segment is ${segmentTypeName}.` */
export function anchorRefusalText(anchor: RiserAnchor, segmentTypeName: string): string {
  return `${anchor.label} takes only ${anchor.networkTypeName}. This segment is ${segmentTypeName}.`;
}
