import type { FederatedPointerEvent } from 'pixi.js';
import {
  CompositeCommand,
  getStampPorts,
  onPage,
  resolveSegmentEndpoint,
  splitSegmentAtFitting,
  SYNTHETIC_CENTER_PORT_ID,
  type Command,
  type ConnectionPoint,
  type Fitting,
  type PlacedStamp,
  type Segment,
  type Vec2,
} from '@mepapp/core';
import type { DrawingState } from '../document.js';
import { createFittingCommand, createSegmentCommand, deleteSegmentCommand } from '../drawingCommands.js';
import type { AlignmentGuide } from './alignmentGuides.js';
import { resolveSnappedPoint } from './dragSnap.js';
import { anchorAtPoint, type AnchorEndDecision, decideAnchorEnd, FITTING_ON_RING_PT, fittingOnRing, type RiserAnchor } from '../riserAnchors.js';
import { networkTypeForSegmentFromFitting } from '../riserMarks.js';
import type { Tool, ToolContext } from './types.js';

export interface DrawEndpointResolution {
  point: Segment['endpointA'];
  worldPosition: Vec2;
  /** Present when resolving this endpoint requires new state (a bare new fitting, or breaking an existing segment) — bundled into the draw's single undo step rather than applied on its own. */
  setupCommand?: Command<DrawingState>;
  /** Set when this endpoint is on a free riser ring that the segment joins: riserAttachRequested is sent once the segment exists. */
  joinAnchor?: RiserAnchor;
  /** True once riserAttachRequested was sent for this endpoint (the F2 path), so the segment commit does not send it again. */
  attachSent?: boolean;
}

/**
 * Click-to-draw segment tool: the first click resolves and remembers a start endpoint
 * (without mutating anything yet — see DrawEndpointResolution), the next click resolves
 * the end endpoint and applies both endpoints' setup plus the new segment as one
 * CompositeCommand, so each individual segment is always exactly one undo step. After
 * committing, the run chains on automatically: connecting to a fitting or an Equipment's
 * port re-arms the pending start from the endpoint just placed, so the very next click
 * continues the run; connecting to a Terminal's port ends the chain (an end-use device,
 * not a pass-through node). Escape cancels an in-progress chain early. Ported unchanged
 * from scene.ts's onDrawSegmentClick/resolveDrawTarget/chainContinuationFrom.
 */
export class DrawSegmentTool implements Tool {
  readonly id = 'draw-segment' as const;

  private pendingStart: DrawEndpointResolution | null = null;
  /** Live cursor position while a segment's start point is pending — draws the rubber-band preview line to where the segment would land if clicked now. */
  private pendingCursor: Vec2 | null = null;
  /** Alignment guide(s) matched at the cursor's current snapped position — tracked before the start point too, since the start snaps to surrounding elements as well. */
  private guides: AlignmentGuide[] = [];
  /** Id of the most recently committed segment in the chain currently being drawn — governs fitting visibility alongside the current selection. Cleared whenever the chain stops being "in progress": natural end, Escape-finish, or switching tools. */
  private activeChainAnchorId: string | null = null;
  /** Network type of the chain being drawn when its start is an existing fitting (see inheritFrom). The whole chain keeps it. Null when the start is free-space drawing: the active type applies. */
  private startNetworkTypeId: string | null = null;

  getPendingStart(): DrawEndpointResolution | null {
    return this.pendingStart;
  }

  getPendingCursor(): Vec2 | null {
    return this.pendingCursor;
  }

  getActiveChainAnchorId(): string | null {
    return this.activeChainAnchorId;
  }

  getGuides(): AlignmentGuide[] {
    return this.guides;
  }

  onPointerDown(ctx: ToolContext, event: FederatedPointerEvent, world: Vec2): void {
    this.onDrawSegmentClick(ctx, world, event.shiftKey);
  }

  onPointerMoveIdle(ctx: ToolContext, event: FederatedPointerEvent, world: Vec2): void {
    const ringSnap = !this.ringSnapSuppressed(ctx, world);
    const { point, guides } = resolveSnappedPoint(world, { ctx, kind: 'draw-segment', anchor: this.pendingStart?.worldPosition, shiftKey: event.shiftKey, ringSnap });
    if (this.pendingStart) this.pendingCursor = point;
    this.guides = guides;
    const fittings = onPage(Object.values(ctx.doc.drawingHistory.getState().fittings), ctx.activePage());
    const ring = ringSnap ? this.ringAt(ctx, point) : null;
    const decision = ring ? this.ringDecision(ctx, ring, fittings) : null;
    ctx.setRiserAnchorRefusal(decision?.kind === 'blocked' ? { riserId: decision.anchor.riserId, text: decision.text } : null);
    ctx.redrawOverlay();
  }

  onKeyDown(ctx: ToolContext, event: KeyboardEvent): boolean {
    if (event.key !== 'Escape') return false;
    if (this.pendingStart) {
      this.pendingStart = null;
      this.pendingCursor = null;
      this.guides = [];
      this.activeChainAnchorId = null;
      this.startNetworkTypeId = null;
      ctx.setRiserAnchorRefusal(null);
      ctx.syncDrawingLayer();
      ctx.redrawOverlay();
      return true;
    }
    ctx.setTool('select');
    return true;
  }

  onDeactivate(ctx?: ToolContext): void {
    this.pendingStart = null;
    this.pendingCursor = null;
    this.guides = [];
    this.activeChainAnchorId = null;
    this.startNetworkTypeId = null;
    ctx?.setRiserAnchorRefusal(null);
  }

  private onDrawSegmentClick(ctx: ToolContext, world: Vec2, shiftKey: boolean): void {
    const snapRadius = ctx.getSnapRadiusScreenPx() / ctx.getZoomScale();
    const state = ctx.doc.drawingHistory.getState();
    const stamps = onPage(Object.values(state.stamps), ctx.activePage());
    const segments = onPage(Object.values(state.segments), ctx.activePage());
    const fittings = onPage(Object.values(state.fittings), ctx.activePage());

    const ringSnap = !this.ringSnapSuppressed(ctx, world);
    const { point: snappedWorld } = resolveSnappedPoint(world, { ctx, kind: 'draw-segment', anchor: this.pendingStart?.worldPosition, shiftKey, ringSnap });
    this.guides = [];
    const ring = ringSnap ? this.ringAt(ctx, snappedWorld) : null;
    const decision = ring ? this.ringDecision(ctx, ring, fittings) : null;
    if (decision?.kind === 'blocked') {
      ctx.setRiserAnchorRefusal({ riserId: decision.anchor.riserId, text: decision.text });
      ctx.redrawOverlay();
      return;
    }
    if (decision?.kind === 'join') {
      const refusal = ctx.riserAttachRefusal(decision.anchor.riserId);
      if (refusal !== null) {
        ctx.setRiserAnchorRefusal({ riserId: decision.anchor.riserId, text: refusal });
        ctx.redrawOverlay();
        return;
      }
    }
    const joinAnchor = decision?.kind === 'join' ? decision.anchor : null;
    const ringFitting = joinAnchor ? fittingOnRing(joinAnchor, fittings) : null;
    const start = this.pendingStart;
    if (joinAnchor && start && start.point.kind === 'fitting' && Math.hypot(start.worldPosition.x - joinAnchor.anchorPt.x, start.worldPosition.y - joinAnchor.anchorPt.y) <= FITTING_ON_RING_PT) {
      if (!start.attachSent) {
        if (start.setupCommand) {
          ctx.doc.drawingHistory.execute(start.setupCommand);
          start.setupCommand = undefined;
          ctx.syncDrawingLayer();
          ctx.markDirty();
        }
        ctx.emit('riserAttachRequested', { riserId: joinAnchor.riserId, fittingId: start.point.fittingId, segmentId: null, anchorPt: { x: joinAnchor.anchorPt.x, y: joinAnchor.anchorPt.y } });
        start.joinAnchor = joinAnchor;
        start.attachSent = true;
      }
      ctx.setRiserAnchorRefusal(null);
      ctx.redrawOverlay();
      return;
    }
    const target = joinAnchor
      ? ringFitting
        ? { kind: 'existing' as const, point: { kind: 'fitting' as const, fittingId: ringFitting.id }, worldPosition: { x: ringFitting.position.x, y: ringFitting.position.y } }
        : { kind: 'new-fitting' as const, worldPosition: { x: joinAnchor.anchorPt.x, y: joinAnchor.anchorPt.y } }
      : resolveSegmentEndpoint(snappedWorld, stamps, fittings, segments, { radius: snapRadius });
    const resolved: DrawEndpointResolution = { ...this.resolveDrawTarget(ctx, target), ...(joinAnchor ? { joinAnchor } : {}) };

    if (!start) {
      this.pendingStart = resolved;
      if (target.kind === 'existing') {
        this.inheritFrom(ctx, resolved.point);
      } else {
        this.startNetworkTypeId = null;
      }
      if (joinAnchor) ctx.setRiserAnchorRefusal(null);
      ctx.activateRoutingTargetOf(resolved.point);
      ctx.redrawOverlay();
      return;
    }

    if (this.isSameConnectionPoint(start.point, resolved.point)) {
      ctx.setRiserAnchorRefusal(null);
      ctx.redrawOverlay();
      return;
    }

    this.pendingStart = null;
    const networkTypeId = start.joinAnchor?.networkTypeId ?? this.drawingNetworkTypeId(ctx);
    ctx.adoptNetworkTypes([networkTypeId]);

    const newSegment: Segment = {
      id: `segment-${ctx.doc.nextSegmentSeq++}`,
      pageIndex: ctx.activePage(),
      networkTypeId,
      shape: 'round',
      diameter: 200,
      endpointA: start.point,
      endpointB: resolved.point,
      geometry: [start.worldPosition, resolved.worldPosition],
    };

    const subCommands: Command<DrawingState>[] = [];
    if (start.setupCommand) subCommands.push(start.setupCommand);
    if (resolved.setupCommand) subCommands.push(resolved.setupCommand);
    subCommands.push(createSegmentCommand(newSegment));

    ctx.doc.drawingHistory.execute(new CompositeCommand('Draw segment', subCommands));
    if (start.joinAnchor || resolved.joinAnchor) ctx.setRiserAnchorRefusal(null);
    if (start.joinAnchor && !start.attachSent && start.point.kind === 'fitting') {
      ctx.emit('riserAttachRequested', { riserId: start.joinAnchor.riserId, fittingId: start.point.fittingId, segmentId: newSegment.id, anchorPt: { x: start.joinAnchor.anchorPt.x, y: start.joinAnchor.anchorPt.y } });
    }
    if (resolved.joinAnchor && resolved.point.kind === 'fitting') {
      ctx.emit('riserAttachRequested', { riserId: resolved.joinAnchor.riserId, fittingId: resolved.point.fittingId, segmentId: newSegment.id, anchorPt: { x: resolved.joinAnchor.anchorPt.x, y: resolved.joinAnchor.anchorPt.y } });
    }
    this.pendingStart = this.chainContinuationFrom(resolved, state.stamps);
    if (!this.pendingStart) this.startNetworkTypeId = null;
    this.pendingCursor = null;
    this.activeChainAnchorId = this.pendingStart ? newSegment.id : null;
    ctx.syncDrawingLayer();
    ctx.markDirty();
    ctx.redrawOverlay();
  }

  private drawingNetworkTypeId(ctx: ToolContext): string {
    return this.startNetworkTypeId ?? ctx.getActiveNetworkTypeId();
  }

  /** Sets startNetworkTypeId from a start point: an existing fitting gives its network type (see networkTypeForSegmentFromFitting); any other point clears it. */
  private inheritFrom(ctx: ToolContext, point: ConnectionPoint): void {
    if (point.kind !== 'fitting') {
      this.startNetworkTypeId = null;
      return;
    }
    this.startNetworkTypeId = networkTypeForSegmentFromFitting(ctx.doc.drawingHistory.getState(), point.fittingId, ctx.getRiserMarks(), ctx.getActiveNetworkTypeId());
  }

  private ringAt(ctx: ToolContext, point: Vec2): RiserAnchor | null {
    return anchorAtPoint(point, ctx.getVisibleRiserAnchors(), FITTING_ON_RING_PT);
  }

  /** Whether the riser ring snap skips a click at `world`. Only a start click (no pending start) is affected: an existing fitting or port that is nearer to the click than the ring centre wins, unless it is the fitting on the ring. */
  private ringSnapSuppressed(ctx: ToolContext, world: Vec2): boolean {
    if (this.pendingStart) return false;
    const ring = ctx.hitRiserAnchor(world);
    if (!ring) return false;
    const state = ctx.doc.drawingHistory.getState();
    const stamps = onPage(Object.values(state.stamps), ctx.activePage());
    const segments = onPage(Object.values(state.segments), ctx.activePage());
    const fittings = onPage(Object.values(state.fittings), ctx.activePage());
    const target = resolveSegmentEndpoint(world, stamps, fittings, segments, { radius: ctx.getSnapRadiusScreenPx() / ctx.getZoomScale() });
    if (target.kind !== 'existing') return false;
    if (target.point.kind === 'fitting' && fittingOnRing(ring, fittings)?.id === target.point.fittingId) return false;
    return Math.hypot(target.worldPosition.x - world.x, target.worldPosition.y - world.y) < Math.hypot(ring.anchorPt.x - world.x, ring.anchorPt.y - world.y);
  }

  /** Whether two connection points are the same fitting, or the same port of the same stamp. */
  private isSameConnectionPoint(a: ConnectionPoint, b: ConnectionPoint): boolean {
    if (a.kind === 'fitting') return b.kind === 'fitting' && b.fittingId === a.fittingId;
    return b.kind === 'port' && b.elementId === a.elementId && b.portId === a.portId;
  }

  /** The decision for a segment end on a riser ring. The segment type is the pending chain's type, or the type a fitting on the ring gives (see inheritFrom), or the active type. */
  private ringDecision(ctx: ToolContext, ring: RiserAnchor, fittings: readonly Fitting[]): AnchorEndDecision {
    const fittingOnThisRing = fittingOnRing(ring, fittings);
    let typeId = ctx.getActiveNetworkTypeId();
    if (this.pendingStart) {
      typeId = this.drawingNetworkTypeId(ctx);
    } else if (fittingOnThisRing) {
      typeId = networkTypeForSegmentFromFitting(ctx.doc.drawingHistory.getState(), fittingOnThisRing.id, ctx.getRiserMarks(), ctx.getActiveNetworkTypeId());
    }
    const typeName = ctx.doc.networkTypes.find((t) => t.id === typeId)?.name ?? typeId;
    return decideAnchorEnd(ring, typeId, typeName);
  }

  /** Whether a just-placed segment endpoint continues the chain: a bare fitting always continues; a stamp's port continues only for Equipment (a pass-through node), not Terminal (an end-use device that should end the run). The continuation never carries the endpoint's setupCommand — that already ran in the segment just committed, and running it again in the next segment's undo step would let that undo delete the shared fitting. */
  private chainContinuationFrom(resolved: DrawEndpointResolution, stamps: Record<string, PlacedStamp>): DrawEndpointResolution | null {
    const continuation: DrawEndpointResolution = resolved.joinAnchor
      ? { point: resolved.point, worldPosition: resolved.worldPosition, joinAnchor: resolved.joinAnchor, attachSent: true }
      : { point: resolved.point, worldPosition: resolved.worldPosition };
    if (resolved.point.kind === 'fitting') return continuation;
    const stamp = stamps[resolved.point.elementId];
    return stamp?.category === 'equipment' ? continuation : null;
  }

  private resolveDrawTarget(ctx: ToolContext, target: ReturnType<typeof resolveSegmentEndpoint>): DrawEndpointResolution {
    if (target.kind === 'existing') {
      return { point: target.point, worldPosition: target.worldPosition };
    }

    if (target.kind === 'new-fitting') {
      const fitting: Fitting = { id: `fitting-${ctx.doc.nextFittingSeq++}`, pageIndex: ctx.activePage(), position: target.worldPosition, kind: 'junction' };
      return {
        point: { kind: 'fitting', fittingId: fitting.id },
        worldPosition: target.worldPosition,
        setupCommand: createFittingCommand(fitting),
      };
    }

    // target.kind === 'break': auto-generates a junction at the click point on an existing run.
    const newFitting: Fitting = {
      id: `fitting-${ctx.doc.nextFittingSeq++}`,
      pageIndex: target.original.pageIndex,
      position: target.breakPoint,
      kind: 'junction',
    };
    const { segmentA, segmentB } = splitSegmentAtFitting(target.original, newFitting, target.breakPoint, {
      segmentA: `segment-${ctx.doc.nextSegmentSeq++}`,
      segmentB: `segment-${ctx.doc.nextSegmentSeq++}`,
    });
    const setupCommand = new CompositeCommand(`Break segment ${target.original.id} into a junction`, [
      deleteSegmentCommand(target.original),
      createFittingCommand(newFitting),
      createSegmentCommand(segmentA),
      createSegmentCommand(segmentB),
    ]);
    return { point: { kind: 'fitting', fittingId: newFitting.id }, worldPosition: target.breakPoint, setupCommand };
  }

  /** Right-click "Draw from" menu's item text — names the specific port when the target is a real authored one, otherwise the generic "Draw from" (bare fitting, or a stamp's synthetic center point). */
  drawFromMenuLabel(point: ConnectionPoint, state: DrawingState): string {
    if (point.kind === 'fitting' || point.portId === SYNTHETIC_CENTER_PORT_ID) return 'Draw from';
    const stamp = state.stamps[point.elementId];
    const port = stamp && getStampPorts(stamp).find((p) => p.id === point.portId);
    return port ? `Draw from Port: ${port.name}` : 'Draw from';
  }

  /**
   * Arms the pending start from an already-existing port/fitting (the right-click "Draw
   * from" menu's action) without creating anything new — unlike resolveDrawTarget's
   * 'new-fitting'/'break' cases, this always targets an element that's already there, so
   * there's no setupCommand to bundle. Switches into draw-segment with the start already
   * pending, so the very next canvas click finishes the segment through
   * onDrawSegmentClick's existing second-click path.
   */
  armStartFromTarget(ctx: ToolContext, point: ConnectionPoint, worldPosition: Vec2): void {
    this.activeChainAnchorId = null;
    this.pendingStart = { point, worldPosition };
    this.inheritFrom(ctx, point);
    this.pendingCursor = null;
    this.guides = [];
    ctx.activateRoutingTargetOf(point);
    ctx.syncDrawingLayer();
    ctx.redrawOverlay();
  }
}
