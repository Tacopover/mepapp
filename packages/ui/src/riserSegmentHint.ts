import type { BuildingFile, Riser } from '@mepapp/core';
import type { RiserAnchor } from '@mepapp/render';

/** The risers that have a member on sheetId whose fittingId is in fittingIds. File order, each riser once. */
export function risersOfNetwork(file: BuildingFile, sheetId: string, fittingIds: readonly string[]): Riser[] {
  return file.risers.filter((riser) => riser.members.some((member) => member.sheetId === sheetId && fittingIds.includes(member.fittingId)));
}

/** null for no name. One name: `This segment is on the network of riser R1. Select the riser fitting to see the connected total.` Several: `This segment is on the network of risers R1, R2. Select a riser fitting to see the connected total.` */
export function segmentRiserHint(names: readonly string[]): string | null {
  if (names.length === 0) return null;
  if (names.length === 1) return `This segment is on the network of riser ${names[0]}. Select the riser fitting to see the connected total.`;
  return `This segment is on the network of risers ${names.join(', ')}. Select a riser fitting to see the connected total.`;
}

/** A free ring counts for a network when a fitting of the network is at most this far (page pt) from the ring. One value, not zoom dependent. */
export const NEAR_RING_PT = 60;

/** Same tolerance as the scene (riserAnchorFittingId) and the Segment tool: a fitting this close to a ring counts as on the ring. */
export const ON_RING_PT = 0.5;

/** The nearest free ring (riser name = anchor.label) of the network type with a fitting of the network within NEAR_RING_PT, and its distance. Distance is Math.hypot of anchorPt and the fitting position, inclusive (<= NEAR_RING_PT). Ties: the first ring in list order. null when no ring counts. */
export function nearestFreeRing(
  rings: readonly Pick<RiserAnchor, 'label' | 'networkTypeId' | 'anchorPt'>[],
  networkTypeId: string,
  fittingPositions: readonly { x: number; y: number }[],
): { name: string; distance: number } | null {
  let best: { name: string; distance: number } | null = null;
  for (const ring of rings) {
    if (ring.networkTypeId !== networkTypeId) continue;
    for (const position of fittingPositions) {
      const distance = Math.hypot(ring.anchorPt.x - position.x, ring.anchorPt.y - position.y);
      if (distance > NEAR_RING_PT) continue;
      if (best === null || distance < best.distance) best = { name: ring.label, distance };
    }
  }
  return best;
}

/** The name of the nearest free ring that counts. null when no ring counts. */
export function nearestFreeRingName(
  rings: readonly Pick<RiserAnchor, 'label' | 'networkTypeId' | 'anchorPt'>[],
  networkTypeId: string,
  fittingPositions: readonly { x: number; y: number }[],
): string | null {
  return nearestFreeRing(rings, networkTypeId, fittingPositions)?.name ?? null;
}

/** `This network is not joined to riser ${name}. Use the Segment tool. Click the end of this network next to the dashed ring. Then click the ring.` */
export function notJoinedHint(name: string): string {
  return `This network is not joined to riser ${name}. Use the Segment tool. Click the end of this network next to the dashed ring. Then click the ring.`;
}

/** `This network is not joined to riser ${name}. The end of this network lies on the ring. Drag this end a short way away from the ring. The hint then shows how to join it.` */
export function notJoinedOnRingHint(name: string): string {
  return `This network is not joined to riser ${name}. The end of this network lies on the ring. Drag this end a short way away from the ring. The hint then shows how to join it.`;
}

/** The hint text for the nearest counting ring: the on-ring text when its distance is at most ON_RING_PT, else the first text. null when no ring counts. */
export function notJoinedHintFor(
  rings: readonly Pick<RiserAnchor, 'label' | 'networkTypeId' | 'anchorPt'>[],
  networkTypeId: string,
  fittingPositions: readonly { x: number; y: number }[],
): string | null {
  const nearest = nearestFreeRing(rings, networkTypeId, fittingPositions);
  if (nearest === null) return null;
  return nearest.distance <= ON_RING_PT ? notJoinedOnRingHint(nearest.name) : notJoinedHint(nearest.name);
}
