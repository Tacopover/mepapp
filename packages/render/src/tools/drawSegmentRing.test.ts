import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandManager, type PlacedStamp, type Segment, type Vec2 } from '@mepapp/core';
import type { DrawingState } from '../document.js';
import { anchorAtPoint, type RiserAnchor } from '../riserAnchors.js';
import { DrawSegmentTool } from './drawSegmentTool.js';
import { resolveSnappedPoint } from './dragSnap.js';
import type { ToolContext } from './types.js';

vi.mock('./alignmentGuides.js', () => ({
  resolveAlignmentSnap: (_ctx: unknown, _state: unknown, point: Vec2) => ({ point, guides: [] }),
  resolveRayAlignmentSnap: (_ctx: unknown, _state: unknown, _anchor: unknown, point: Vec2) => ({ point, guides: [] }),
  computeStampBoundsWorld: () => ({ minX: 0, minY: 0, maxX: 0, maxY: 0 }),
}));

const supply: RiserAnchor = { riserId: 'r1', label: 'Supply air riser 1', networkTypeId: 'supply', networkTypeName: 'Supply air', anchorPt: { x: 100, y: 100 } };
const supplyTwo: RiserAnchor = { riserId: 'r2', label: 'Supply air riser 2', networkTypeId: 'supply', networkTypeName: 'Supply air', anchorPt: { x: 400, y: 100 } };

let history: CommandManager<DrawingState>;
let doc: {
  drawingHistory: CommandManager<DrawingState>;
  networkTypes: Array<{ id: string; name: string }>;
  nextSegmentSeq: number;
  nextFittingSeq: number;
  selectedIds: Set<string>;
};
let anchors: RiserAnchor[];
let activeType: string;
let refusalText: string | null;
const emit = vi.fn();
const setRiserAnchorRefusal = vi.fn();
let ctx: ToolContext;
let tool: DrawSegmentTool;

function state(): DrawingState {
  return history.getState();
}

function click(x: number, y: number): void {
  tool.onPointerDown(ctx, { shiftKey: false } as never, { x, y });
}

function moveIdle(x: number, y: number): void {
  tool.onPointerMoveIdle(ctx, { shiftKey: false } as never, { x, y });
}

function pressEscape(): void {
  tool.onKeyDown(ctx, { key: 'Escape' } as KeyboardEvent);
}

function seedFitting(id: string, position: Vec2): void {
  history = new CommandManager<DrawingState>({
    segments: {},
    fittings: { [id]: { id, pageIndex: 0, position, kind: 'junction' } },
    stamps: {},
    annotations: {},
    circuits: {},
    panels: {},
    panelSections: {},
    rooms: {},
  });
  doc.drawingHistory = history;
}

/** A segment from fitting-9 (at `position`) to fitting-10 (at 300, 100), both on page 0. */
function seedRunFromFittingAt(position: Vec2): void {
  const run: Segment = {
    id: 'segment-9',
    pageIndex: 0,
    networkTypeId: 'supply',
    shape: 'round',
    diameter: 200,
    endpointA: { kind: 'fitting', fittingId: 'fitting-9' },
    endpointB: { kind: 'fitting', fittingId: 'fitting-10' },
    geometry: [position, { x: 300, y: 100 }],
  };
  history = new CommandManager<DrawingState>({
    segments: { 'segment-9': run },
    fittings: {
      'fitting-9': { id: 'fitting-9', pageIndex: 0, position, kind: 'junction' },
      'fitting-10': { id: 'fitting-10', pageIndex: 0, position: { x: 300, y: 100 }, kind: 'junction' },
    },
    stamps: {},
    annotations: {},
    circuits: {},
    panels: {},
    panelSections: {},
    rooms: {},
  });
  doc.drawingHistory = history;
}

/** One ported stamp whose only port (p1) lies at (108, 100), 8 pt from the ring centre (100, 100). */
function seedPortStampNear(): void {
  const stamp: PlacedStamp = {
    id: 'stamp-1',
    category: 'equipment',
    transform: { position: { x: 120, y: 100 }, rotationDegrees: 0, scale: { x: 1, y: 1 } },
    nativeWidth: 40,
    nativeHeight: 40,
    ports: [{ id: 'p1', name: 'Port', fractionX: 0.2, fractionY: 0.5 }],
    pageIndex: 0,
  };
  history = new CommandManager<DrawingState>({
    segments: {},
    fittings: {},
    stamps: { 'stamp-1': stamp },
    annotations: {},
    circuits: {},
    panels: {},
    panelSections: {},
    rooms: {},
  });
  doc.drawingHistory = history;
}

beforeEach(() => {
  history = new CommandManager<DrawingState>({
    segments: {},
    fittings: {},
    stamps: {},
    annotations: {},
    circuits: {},
    panels: {},
    panelSections: {},
    rooms: {},
  });
  doc = {
    drawingHistory: history,
    networkTypes: [
      { id: 'supply', name: 'Supply air' },
      { id: 'extract', name: 'Extract air' },
    ],
    nextSegmentSeq: 1,
    nextFittingSeq: 1,
    selectedIds: new Set(),
  };
  anchors = [supply];
  activeType = 'supply';
  refusalText = null;
  emit.mockClear();
  setRiserAnchorRefusal.mockClear();
  ctx = {
    doc,
    drag: { kind: 'none' },
    setTool: () => {},
    markDirty: () => {},
    syncDrawingLayer: () => {},
    redrawOverlay: () => {},
    emit,
    getZoomScale: () => 1,
    getRiserMarks: () => new Map(),
    getVisibleRiserAnchors: () => anchors,
    hitRiserAnchor: (point: Vec2) => anchorAtPoint(point, anchors, 6 + 12 / 1),
    setRiserAnchorRefusal,
    riserAttachRefusal: () => refusalText,
    getSnapRadiusScreenPx: () => 12,
    getAngleSnapDegrees: () => 0,
    activePage: () => 0,
    getActiveNetworkTypeId: () => activeType,
    activateRoutingTargetOf: () => {},
    adoptNetworkTypes: () => {},
  } as unknown as ToolContext;
  tool = new DrawSegmentTool();
});

describe('draw segment on a riser ring', () => {
  it('a start click on the ring makes a pending start at the ring fitting and no fitting yet', () => {
    click(103, 98);
    const start = tool.getPendingStart();
    expect(start?.point).toEqual({ kind: 'fitting', fittingId: 'fitting-1' });
    expect(start?.worldPosition).toEqual({ x: 100, y: 100 });
    expect(Object.keys(state().fittings)).toHaveLength(0);
    expect(Object.keys(state().segments)).toHaveLength(0);
    expect(emit).not.toHaveBeenCalled();
  });

  it('a start click 15 px from the ring centre joins the ring', () => {
    click(115, 100);
    const start = tool.getPendingStart();
    expect(start?.point).toEqual({ kind: 'fitting', fittingId: 'fitting-1' });
    expect(start?.worldPosition).toEqual({ x: 100, y: 100 });
    expect(Object.keys(state().fittings)).toHaveLength(0);
    expect(emit).not.toHaveBeenCalled();
  });

  it('a second click after a ring start makes the segment and sends the attach once', () => {
    click(103, 98);
    click(300, 100);
    const segment = Object.values(state().segments)[0];
    expect(segment.geometry[0]).toEqual({ x: 100, y: 100 });
    expect(segment.endpointA.kind).toBe('fitting');
    const fittingId = segment.endpointA.kind === 'fitting' ? segment.endpointA.fittingId : '';
    expect(state().fittings[fittingId].position).toEqual({ x: 100, y: 100 });
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith('riserAttachRequested', { riserId: 'r1', fittingId, segmentId: segment.id, anchorPt: { x: 100, y: 100 } });
  });

  it('a segment from a ring start keeps the type of the ring when the active type changes before the end click', () => {
    click(103, 98);
    activeType = 'extract';
    click(300, 100);
    const segment = Object.values(state().segments)[0];
    expect(segment.networkTypeId).toBe('supply');
  });

  it('Escape after a ring start leaves no fitting, no segment and sends no attach', () => {
    click(100, 100);
    pressEscape();
    expect(tool.getPendingStart()).toBeNull();
    expect(Object.keys(state().fittings)).toHaveLength(0);
    expect(Object.keys(state().segments)).toHaveLength(0);
    expect(emit).not.toHaveBeenCalled();
  });

  it('a start click on the ring of another type is refused', () => {
    activeType = 'extract';
    click(100, 100);
    expect(tool.getPendingStart()).toBeNull();
    expect(Object.keys(state().fittings)).toHaveLength(0);
    expect(setRiserAnchorRefusal).toHaveBeenLastCalledWith({ riserId: 'r1', text: 'Supply air riser 1 takes only Supply air. This segment is Extract air.' });
  });

  it('a start click on the ring is refused when riserAttachRefusal gives a text', () => {
    refusalText = 'Scale differs from the riser.';
    click(100, 100);
    expect(tool.getPendingStart()).toBeNull();
    expect(setRiserAnchorRefusal).toHaveBeenLastCalledWith({ riserId: 'r1', text: 'Scale differs from the riser.' });
  });

  it('a start click far from the ring keeps the plain start', () => {
    click(200, 200);
    expect(tool.getPendingStart()?.worldPosition).toEqual({ x: 200, y: 200 });
    click(300, 100);
    expect(Object.values(state().segments)).toHaveLength(1);
    expect(emit).not.toHaveBeenCalled();
  });

  it('a start click on the ring uses a plain fitting that lies on the ring', () => {
    seedFitting('fitting-9', { x: 100.3, y: 100 });
    click(100, 100);
    expect(tool.getPendingStart()?.point).toEqual({ kind: 'fitting', fittingId: 'fitting-9' });
    expect(Object.keys(state().fittings)).toEqual(['fitting-9']);
    click(300, 100);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith('riserAttachRequested', expect.objectContaining({ riserId: 'r1', fittingId: 'fitting-9' }));
    expect(Object.keys(state().fittings)).toHaveLength(2);
  });

  it('an armed start on a fitting at the ring sends the attach and makes no segment', () => {
    seedFitting('fitting-9', { x: 100.3, y: 100 });
    tool.armStartFromTarget(ctx, { kind: 'fitting', fittingId: 'fitting-9' }, { x: 100.3, y: 100 });
    const start = tool.getPendingStart();
    click(100, 100);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith('riserAttachRequested', { riserId: 'r1', fittingId: 'fitting-9', segmentId: null, anchorPt: { x: 100, y: 100 } });
    expect(tool.getPendingStart()).toBe(start);
    expect(Object.values(state().segments)).toHaveLength(0);
    click(100, 100);
    expect(emit).toHaveBeenCalledTimes(1);
    click(300, 100);
    expect(Object.values(state().segments)).toHaveLength(1);
    expect(emit).toHaveBeenCalledTimes(1);
  });

  it('a second click on the ring of a deferred ring start puts the fitting on the ring and sends the attach at once', () => {
    click(100, 100);
    const start = tool.getPendingStart();
    click(100, 100);
    expect(tool.getPendingStart()).toBe(start);
    expect(Object.keys(state().fittings)).toEqual(['fitting-1']);
    expect(state().fittings['fitting-1'].position).toEqual({ x: 100, y: 100 });
    expect(Object.values(state().segments)).toHaveLength(0);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith('riserAttachRequested', { riserId: 'r1', fittingId: 'fitting-1', segmentId: null, anchorPt: { x: 100, y: 100 } });
    click(100, 100);
    expect(emit).toHaveBeenCalledTimes(1);
  });

  it('after the attach at the second ring click, a click elsewhere makes one segment from the fitting on the ring', () => {
    click(100, 100);
    click(100, 100);
    click(300, 100);
    expect(Object.values(state().segments)).toHaveLength(1);
    const segment = Object.values(state().segments)[0];
    expect(segment.endpointA).toEqual({ kind: 'fitting', fittingId: 'fitting-1' });
    expect(Object.keys(state().fittings)).toHaveLength(2);
    expect(emit).toHaveBeenCalledTimes(1);
  });

  it('a second click on the ring of an existing fitting on the ring sends the attach at once', () => {
    seedFitting('fitting-9', { x: 100.3, y: 100 });
    click(100, 100);
    expect(emit).not.toHaveBeenCalled();
    click(100, 100);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith('riserAttachRequested', { riserId: 'r1', fittingId: 'fitting-9', segmentId: null, anchorPt: { x: 100, y: 100 } });
    click(300, 100);
    expect(Object.values(state().segments)).toHaveLength(1);
    expect(emit).toHaveBeenCalledTimes(1);
  });

  it('a start click on a plain fitting 8 pt from the ring picks the fitting, not the ring', () => {
    seedRunFromFittingAt({ x: 108, y: 100 });
    click(108, 100);
    expect(tool.getPendingStart()?.point).toEqual({ kind: 'fitting', fittingId: 'fitting-9' });
    expect(tool.getPendingStart()?.joinAnchor).toBeUndefined();
    expect(Object.keys(state().fittings)).toHaveLength(2);
    click(100, 100);
    expect(Object.values(state().segments)).toHaveLength(2);
    const created = Object.values(state().segments)[1];
    expect(created.endpointA).toEqual({ kind: 'fitting', fittingId: 'fitting-9' });
    const ringFittingId = created.endpointB.kind === 'fitting' ? created.endpointB.fittingId : '';
    expect(state().fittings[ringFittingId].position).toEqual({ x: 100, y: 100 });
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith('riserAttachRequested', { riserId: 'r1', fittingId: ringFittingId, segmentId: created.id, anchorPt: { x: 100, y: 100 } });
  });

  it('a start click on the ring centre still joins the ring when a plain fitting lies 8 pt away', () => {
    seedRunFromFittingAt({ x: 108, y: 100 });
    click(100, 100);
    expect(tool.getPendingStart()?.point).toEqual({ kind: 'fitting', fittingId: 'fitting-1' });
    expect(tool.getPendingStart()?.worldPosition).toEqual({ x: 100, y: 100 });
    expect(tool.getPendingStart()?.joinAnchor).toEqual(supply);
    expect(emit).not.toHaveBeenCalled();
  });

  it('a start click nearer to the ring than to a plain fitting joins the ring', () => {
    seedRunFromFittingAt({ x: 108, y: 100 });
    click(103, 100);
    expect(tool.getPendingStart()?.point).toEqual({ kind: 'fitting', fittingId: 'fitting-1' });
    expect(tool.getPendingStart()?.joinAnchor).toEqual(supply);
  });

  it('a start click on a stamp port 8 pt from the ring picks the port', () => {
    seedPortStampNear();
    click(108, 100);
    expect(tool.getPendingStart()?.point).toEqual({ kind: 'port', elementId: 'stamp-1', portId: 'p1' });
    expect(tool.getPendingStart()?.joinAnchor).toBeUndefined();
    expect(emit).not.toHaveBeenCalled();
  });

  it('hovering a plain fitting 8 pt from the ring shows no ring refusal', () => {
    seedRunFromFittingAt({ x: 108, y: 100 });
    activeType = 'extract';
    moveIdle(108, 100);
    expect(setRiserAnchorRefusal).toHaveBeenLastCalledWith(null);
  });

  it('a click on the start point of an armed start makes no segment and keeps the pending start', () => {
    anchors = [];
    seedFitting('fitting-9', { x: 200, y: 200 });
    tool.armStartFromTarget(ctx, { kind: 'fitting', fittingId: 'fitting-9' }, { x: 200, y: 200 });
    const start = tool.getPendingStart();
    click(200, 200);
    expect(Object.values(state().segments)).toHaveLength(0);
    expect(Object.keys(state().fittings)).toEqual(['fitting-9']);
    expect(tool.getPendingStart()).toBe(start);
    expect(emit).not.toHaveBeenCalled();
    click(300, 200);
    expect(Object.values(state().segments)).toHaveLength(1);
    expect(Object.keys(state().fittings)).toHaveLength(2);
  });

  it('an end click on the ring with a pending start elsewhere joins the ring', () => {
    click(300, 100);
    click(100, 100);
    expect(Object.values(state().segments)).toHaveLength(1);
    expect(emit).toHaveBeenCalledTimes(1);
    const segment = Object.values(state().segments)[0];
    const fittingId = segment.endpointB.kind === 'fitting' ? segment.endpointB.fittingId : '';
    expect(state().fittings[fittingId].position).toEqual({ x: 100, y: 100 });
    expect(emit).toHaveBeenCalledWith('riserAttachRequested', { riserId: 'r1', fittingId, segmentId: segment.id, anchorPt: { x: 100, y: 100 } });
  });

  it('an end click on the ring ends at a plain fitting within 0.5 pt', () => {
    seedFitting('fitting-9', { x: 100.3, y: 100 });
    click(300, 100);
    click(100, 100);
    const segment = Object.values(state().segments)[0];
    expect(segment.endpointB).toEqual({ kind: 'fitting', fittingId: 'fitting-9' });
    expect(Object.keys(state().fittings)).toHaveLength(2);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith('riserAttachRequested', { riserId: 'r1', fittingId: 'fitting-9', segmentId: segment.id, anchorPt: { x: 100, y: 100 } });
  });

  it('end on the ring, then a second click on the ring: one attach only', () => {
    click(300, 100);
    click(100, 100);
    click(100, 100);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(Object.values(state().segments)).toHaveLength(1);
  });

  it('a start on one ring and an end on another ring sends one attach for each riser', () => {
    anchors = [supply, supplyTwo];
    click(100, 100);
    click(400, 100);
    expect(emit).toHaveBeenCalledTimes(2);
    expect(emit.mock.calls[0][0]).toBe('riserAttachRequested');
    expect(emit.mock.calls[0][1]).toMatchObject({ riserId: 'r1', anchorPt: { x: 100, y: 100 } });
    expect(emit.mock.calls[1][1]).toMatchObject({ riserId: 'r2', anchorPt: { x: 400, y: 100 } });
    expect(emit.mock.calls[0][1].fittingId).not.toBe(emit.mock.calls[1][1].fittingId);
  });

  it('a cursor on the ring of another type shows the refusal while idle', () => {
    activeType = 'extract';
    moveIdle(100, 100);
    expect(setRiserAnchorRefusal).toHaveBeenLastCalledWith({ riserId: 'r1', text: 'Supply air riser 1 takes only Supply air. This segment is Extract air.' });
    activeType = 'supply';
    moveIdle(100, 100);
    expect(setRiserAnchorRefusal).toHaveBeenLastCalledWith(null);
  });

  it('a start click on the ring with no visible anchors makes a plain fitting at the click point', () => {
    anchors = [];
    click(100, 100);
    expect(tool.getPendingStart()?.point).toEqual({ kind: 'fitting', fittingId: 'fitting-1' });
    expect(tool.getPendingStart()?.worldPosition).toEqual({ x: 100, y: 100 });
    expect(emit).not.toHaveBeenCalled();
  });
});

describe('dragSnap ring snap', () => {
  it('snaps a start point near the ring to the ring centre without an anchor', () => {
    const result = resolveSnappedPoint({ x: 104, y: 100 }, { ctx, kind: 'draw-segment' });
    expect(result.point).toEqual({ x: 100, y: 100 });
  });

  it('snaps a point 16 px from the ring centre to the ring', () => {
    const result = resolveSnappedPoint({ x: 116, y: 100 }, { ctx, kind: 'draw-segment' });
    expect(result.point).toEqual({ x: 100, y: 100 });
  });

  it('does not snap a point 40 px from the ring', () => {
    const result = resolveSnappedPoint({ x: 140, y: 100 }, { ctx, kind: 'draw-segment' });
    expect(result.point).toEqual({ x: 140, y: 100 });
  });
});
