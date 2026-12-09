import { describe, expect, it } from 'vitest';
import type { Segment } from '@mepapp/core';
import { anchorAtPoint, anchorRefusalText, decideAnchorEnd, FITTING_ON_RING_PT, fittingOnRing, visibleRiserAnchors, type RiserAnchor } from './riserAnchors.js';

function segment(id: string, networkTypeId: string): Segment {
  return { id, pageIndex: 0, networkTypeId } as Segment;
}

const supply: RiserAnchor = { riserId: 'r1', label: 'Supply air riser 1', networkTypeId: 'supply', networkTypeName: 'Supply air', anchorPt: { x: 100, y: 100 } };
const extract: RiserAnchor = { riserId: 'r2', label: 'Extract air riser 1', networkTypeId: 'extract', networkTypeName: 'Extract air', anchorPt: { x: 300, y: 100 } };

describe('riser anchors', () => {
  it('hides the ring when no segment has the anchor type', () => {
    expect(visibleRiserAnchors([supply], [])).toEqual([]);
  });

  it('shows the ring when one segment has the anchor type', () => {
    expect(visibleRiserAnchors([supply], [segment('s1', 'supply')])).toEqual([supply]);
  });

  it('hides the ring when only another type exists', () => {
    expect(visibleRiserAnchors([supply], [segment('s1', 'extract')])).toEqual([]);
  });

  it('keeps the order of the anchors', () => {
    const result = visibleRiserAnchors([extract, supply], [segment('s1', 'supply'), segment('s2', 'extract')]);
    expect(result).toEqual([extract, supply]);
  });

  it('shows the ring of alsoType when no segment has the type', () => {
    expect(visibleRiserAnchors([supply], [], 'supply')).toEqual([supply]);
  });

  it('hides the ring when no segment has the type and alsoType is another type', () => {
    expect(visibleRiserAnchors([supply], [], 'extract')).toEqual([]);
  });

  it('ignores alsoType when it is null', () => {
    expect(visibleRiserAnchors([supply], [], null)).toEqual([]);
  });

  it('keeps the order when one anchor is shown by a segment and another by alsoType', () => {
    const result = visibleRiserAnchors([extract, supply], [segment('s1', 'supply')], 'extract');
    expect(result).toEqual([extract, supply]);
  });

  it('returns the nearest anchor of two', () => {
    expect(anchorAtPoint({ x: 120, y: 100 }, [supply, extract], 50)).toBe(supply);
    expect(anchorAtPoint({ x: 280, y: 100 }, [supply, extract], 50)).toBe(extract);
  });

  it('accepts a point exactly on the radius edge', () => {
    expect(anchorAtPoint({ x: 150, y: 100 }, [supply], 50)).toBe(supply);
  });

  it('returns null outside the radius', () => {
    expect(anchorAtPoint({ x: 151, y: 100 }, [supply], 50)).toBeNull();
  });

  it('joins when the segment type equals the anchor type', () => {
    expect(decideAnchorEnd(supply, 'supply', 'Supply air')).toEqual({ kind: 'join', anchor: supply });
  });

  it('blocks with the refusal text when the segment type differs', () => {
    expect(decideAnchorEnd(supply, 'extract', 'Extract air')).toEqual({
      kind: 'blocked',
      anchor: supply,
      text: 'Supply air riser 1 takes only Supply air. This segment is Extract air.',
    });
  });

  it('builds the exact refusal text', () => {
    expect(anchorRefusalText(supply, 'Extract air')).toBe('Supply air riser 1 takes only Supply air. This segment is Extract air.');
  });

  it('returns the nearest fitting of two on the ring', () => {
    const near = { id: 'fitting-1', position: { x: 100.2, y: 100 } };
    const nearest = { id: 'fitting-2', position: { x: 100, y: 100.1 } };
    expect(fittingOnRing(supply, [near, nearest])).toBe(nearest);
  });

  it('counts a fitting exactly 0.5 pt from the ring centre', () => {
    const fitting = { id: 'fitting-1', position: { x: 100.5, y: 100 } };
    expect(fittingOnRing(supply, [fitting])).toBe(fitting);
  });

  it('does not count a fitting 0.51 pt from the ring centre', () => {
    const fitting = { id: 'fitting-1', position: { x: 100.51, y: 100 } };
    expect(fittingOnRing(supply, [fitting])).toBeNull();
  });

  it('returns null for an empty fitting list', () => {
    expect(fittingOnRing(supply, [])).toBeNull();
  });

  it('keeps the 0.5 pt tolerance constant', () => {
    expect(FITTING_ON_RING_PT).toBe(0.5);
  });
});
