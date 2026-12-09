import type { BuildingFile, NetworkType, Riser, RiserMember } from '@mepapp/core';
import { describe, expect, it } from 'vitest';
import { nearestFreeRing, nearestFreeRingName, notJoinedHint, notJoinedHintFor, notJoinedOnRingHint, risersOfNetwork, segmentRiserHint } from './riserSegmentHint.js';

const vent: NetworkType = {
  id: 'vent',
  name: 'Supply air',
  discipline: 'ventilation',
  units: 'm³/h',
  defaultCapacity: 100,
  color: '#2196f3',
  lineWidthPt: 1,
  linePattern: 'solid',
  flowUnit: 'm³/h',
};

function fileWith(risers: Riser[]): BuildingFile {
  return { schemaVersion: 1, id: 'b1', name: 'Building', levels: [], sheets: [], risers };
}

function memberOf(sheetId: string, fittingId: string): RiserMember {
  return { levelId: 'l0', sheetId, pageIndex: 0, fittingId };
}

function riserOf(name: string, members: RiserMember[]): Riser {
  return {
    id: name,
    name,
    networkTypeId: vent.id,
    networkType: vent,
    anchorMm: { xMm: 0, yMm: 0 },
    flow: 'unknown',
    topEnd: 'member',
    bottomEnd: 'member',
    endAllowanceMm: 0,
    members,
    pending: [],
  };
}

describe('risersOfNetwork', () => {
  it('returns the one riser with a member on the sheet and a fitting of the network', () => {
    const r1 = riserOf('R1', [memberOf('s0', 'a')]);
    const r2 = riserOf('R2', [memberOf('s0', 'b')]);
    expect(risersOfNetwork(fileWith([r1, r2]), 's0', ['a'])).toEqual([r1]);
  });

  it('returns two risers in file order', () => {
    const r1 = riserOf('R1', [memberOf('s0', 'a')]);
    const r2 = riserOf('R2', [memberOf('s0', 'b')]);
    expect(risersOfNetwork(fileWith([r1, r2]), 's0', ['b', 'a'])).toEqual([r1, r2]);
  });

  it('returns each riser once when two of its members match', () => {
    const r1 = riserOf('R1', [memberOf('s0', 'a'), memberOf('s0', 'b')]);
    expect(risersOfNetwork(fileWith([r1]), 's0', ['a', 'b'])).toEqual([r1]);
  });

  it('does not match a member on another sheet', () => {
    const r1 = riserOf('R1', [memberOf('s1', 'a')]);
    expect(risersOfNetwork(fileWith([r1]), 's0', ['a'])).toEqual([]);
  });

  it('does not match a fitting id that is not in the list', () => {
    const r1 = riserOf('R1', [memberOf('s0', 'a')]);
    expect(risersOfNetwork(fileWith([r1]), 's0', ['z'])).toEqual([]);
  });

  it('returns [] when the file has no risers', () => {
    expect(risersOfNetwork(fileWith([]), 's0', ['a'])).toEqual([]);
  });
});

describe('segmentRiserHint', () => {
  it('returns null for no name', () => {
    expect(segmentRiserHint([])).toBeNull();
  });

  it('names the one riser', () => {
    expect(segmentRiserHint(['R1'])).toBe('This segment is on the network of riser R1. Select the riser fitting to see the connected total.');
  });

  it('names the several risers', () => {
    expect(segmentRiserHint(['R1', 'R2'])).toBe('This segment is on the network of risers R1, R2. Select a riser fitting to see the connected total.');
  });
});

function ringAt(label: string, x: number, y: number, networkTypeId = vent.id) {
  return { label, networkTypeId, anchorPt: { x, y } };
}

describe('nearestFreeRingName', () => {
  const at = (x: number, y: number) => [{ x, y }];

  it('counts a fitting at distance 59 and 60 and not 61', () => {
    const ring = [ringAt('R1', 0, 0)];
    expect(nearestFreeRingName(ring, vent.id, at(59, 0))).toBe('R1');
    expect(nearestFreeRingName(ring, vent.id, at(60, 0))).toBe('R1');
    expect(nearestFreeRingName(ring, vent.id, at(61, 0))).toBeNull();
  });

  it('ignores a ring of another network type', () => {
    expect(nearestFreeRingName([ringAt('R1', 0, 0, 'return')], vent.id, at(10, 0))).toBeNull();
  });

  it('names the nearest of two rings', () => {
    const rings = [ringAt('R1', 0, 0), ringAt('R2', 40, 0)];
    expect(nearestFreeRingName(rings, vent.id, at(35, 0))).toBe('R2');
  });

  it('names the first ring in list order on a tie', () => {
    const rings = [ringAt('R1', 0, 0), ringAt('R2', 20, 0)];
    expect(nearestFreeRingName(rings, vent.id, at(10, 0))).toBe('R1');
  });

  it('returns null when the network has no fittings', () => {
    expect(nearestFreeRingName([ringAt('R1', 0, 0)], vent.id, [])).toBeNull();
  });

  it('returns null when there are no rings', () => {
    expect(nearestFreeRingName([], vent.id, at(0, 0))).toBeNull();
  });

  it('uses the fitting closest to a ring when there are several fittings', () => {
    const fittings = [
      { x: 500, y: 500 },
      { x: 30, y: 0 },
    ];
    expect(nearestFreeRingName([ringAt('R1', 0, 0)], vent.id, fittings)).toBe('R1');
  });
});

describe('notJoinedHint', () => {
  it('returns the exact text for the riser name', () => {
    expect(notJoinedHint('Supply Air riser 1')).toBe(
      'This network is not joined to riser Supply Air riser 1. Use the Segment tool. Click the end of this network next to the dashed ring. Then click the ring.',
    );
  });
});

describe('nearestFreeRing', () => {
  it('returns the name and the distance of the nearest ring', () => {
    const rings = [ringAt('R1', 0, 0), ringAt('R2', 40, 0)];
    expect(nearestFreeRing(rings, vent.id, [{ x: 35, y: 0 }])).toEqual({ name: 'R2', distance: 5 });
  });

  it('returns null when no ring counts', () => {
    expect(nearestFreeRing([ringAt('R1', 0, 0)], vent.id, [{ x: 61, y: 0 }])).toBeNull();
  });
});

describe('notJoinedHintFor', () => {
  const at = (x: number, y: number) => [{ x, y }];

  it('gives the on-ring text at distance 0, 0.4 and 0.5', () => {
    for (const d of [0, 0.4, 0.5]) {
      expect(notJoinedHintFor([ringAt('R1', 0, 0)], vent.id, at(d, 0))).toBe(notJoinedOnRingHint('R1'));
    }
  });

  it('gives the first text at distance 0.6, 10 and 60', () => {
    for (const d of [0.6, 10, 60]) {
      expect(notJoinedHintFor([ringAt('R1', 0, 0)], vent.id, at(d, 0))).toBe(notJoinedHint('R1'));
    }
  });

  it('gives null at distance 61', () => {
    expect(notJoinedHintFor([ringAt('R1', 0, 0)], vent.id, at(61, 0))).toBeNull();
  });

  it('lets the nearest ring decide the text when two rings are near', () => {
    const rings = [ringAt('R1', 0, 0), ringAt('R2', 30, 0)];
    expect(notJoinedHintFor(rings, vent.id, at(0, 0))).toBe(notJoinedOnRingHint('R1'));
  });

  it('gives the exact on-ring text for the name Supply Air riser 1', () => {
    expect(notJoinedOnRingHint('Supply Air riser 1')).toBe(
      'This network is not joined to riser Supply Air riser 1. The end of this network lies on the ring. Drag this end a short way away from the ring. The hint then shows how to join it.',
    );
  });
});
