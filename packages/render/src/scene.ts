import {
  Application,
  Container,
  Graphics,
  Sprite,
  Text,
  Texture,
  type FederatedPointerEvent,
  type FederatedWheelEvent,
} from 'pixi.js';
import {
  annotationBoundsWorld,
  centroid,
  mergeDetectedRooms,
  readRoomLabels as readRoomLabelsFromText,
  withRoomLabels,
  roomId,
  updateRoom as updateRoomFields,
  applyRoomTypeMatch,
  ROOM_TYPE_LIBRARY,
  parseRoomTypes,
  parseRoomNeeds,
  BUILT_IN_NEEDS,
  computeRoomValues,
  DEFAULT_CEILING_HEIGHT_MM,
  isValidCeilingHeightMm,
  type CeilingHeightContext,
  type Room,
  type RoomType,
  type RoomNeed,
  type RoomValues,
  CIRCUIT_TYPE_LIBRARY,
  getCircuitTypeFromLibrary,
  getCircuitTypeUsage,
  validateCircuitTypeFields,
  buildStampPropertyContext,
  coerceDefaultValue,
  DEFAULT_STAMP_LABEL_VISIBILITY,
  isStampLabelVisible,
  computeNetworks,
  segmentIdsOfNetworks,
  customStampDefinitionsToSave,
  distance,
  findCircuitForTerminal,
  getCircuitConnectionLines,
  getCircuitLabel,
  getCircuitLineColor,
  getSpareInsertion,
  isValidCircuitNumber,
  getNetworkTypeFromLibrary,
  getStampDefinition,
  getStampPorts,
  loadProject,
  markAutoPlacedMoved,
  matchPortsByLocation,
  mergeSegmentsAtFitting,
  multiRotate,
  NETWORK_TYPE_LIBRARY,
  normalizeDegrees,
  openPortsOf,
  pasteSegments,
  planPdfSync,
  planTerminalAssignment,
  syncPages,
  pointInAxisAlignedRect,
  pointInRotatedRect,
  pointNearPolyline,
  pointNearSegment,
  reconcilePdfSync,
  recomputeAttachedSegments,
  resolveCircuitLineTargets,
  remapRoutingTargets,
  resolveSegmentEndpoint,
  type RiserFlowInput,
  routingTargetOf,
  withRoutingTarget,
  rotateAnnotationGeometry,
  rotatedRectCorners,
  rotatePointAround,
  serializeProject,
  solveFlow,
  splitSegmentAtFitting,
  Transaction,
  translateAnnotationGeometry,
  type Annotation,
  type AnnotationGeometry,
  type Calibration,
  type SnapLines,
  type Circuit,
  type CircuitScope,
  type CircuitType,
  type ConnectionPoint,
  type CustomPropertyDefinition,
  type CustomPropertyValues,
  type Discipline,
  type Fitting,
  type FittingKind,
  type FlowResult,
  type LinePattern,
  type Network,
  type NetworkType,
  type Panel,
  type PanelSection,
  type PlacedStamp,
  type PortGroup,
  type Schematic,
  type PortSpec,
  type ProjectDocument,
  type ReconciliationReport,
  type RiserArrowPair,
  type Segment,
  type GlobalPropertyDefs,
  type StampCategory,
  type RoomInput,
  type RoomPatch,
  type StampDefinition,
  type StampLabel,
  type StampLabelLayouts,
  type StampLabelVisibility,
  type SyncedGeometry,
  type TerminalAssignmentPlan,
  type Transform2D,
  type Vec2,
  computeRouteArea,
  routedRunOf,
  findRoutePorts,
  planRoute as planRouteCore,
  type RouteLayoutOptions,
  type PlannedRoute,
  type RouteScope,
  DEFAULT_ROUTE_AREA_TYPE_IDS,
  routeAreaWarnings,
  sizeNetwork,
  type FlowUnitId,
  convertFlow,
  classifyCapacityElements,
  resolveAutoPlaceCapacity,
  type AutoPlaceUnitNoteReason,
  type CapacityElement,
  type SizeNetworkResult,
  type SizedSegment,
  type SizingMethod,
  type SizingSettings,
  findNetworkSizing,
  flowSenseOf,
  parseSizingSettings,
  withNetworkSizing,
  ensureProjectUuid,
  isProjectUuid,
  pasteOnPage,
  onPage,
} from '@mepapp/core';
import { PATH_KIND, type AnnotationGeometry as PdfAnnotationGeometry, type PdfDocumentHandle, type StoredAnnotation } from '@mepapp/pdf-engine';
import { textureFromImageBitmap } from './texture.js';
import { applyStampColor, destroyStampEntries } from './colorize.js';
import { applyTransformToSprite, computeStampBaseScale } from './stampSprite.js';
import { RoomDetectionClient, polygonAreaPt2, roomAreaWarning, mergePolygons, splitPolygon, nearestVertex, nearestEdge, removeVertices, verticesInBox, roomBounds, type VertexRef, type RoomPolygon, roomAreaM2, roomsAtPoint, roomFromFill, detectRoomAtWithLabels, polygonDifference, polygonContainsPoint, rectPolygon, pushVerticesOut, wrapAroundRooms, planRoomOverlaps, type RoomOverlapPlan, type RoomDetectionCache, type WallCandidateSegments, type DetectAllPhase, type LeakRegion, type RoomDetectionParams, filterWallSegments } from '@mepapp/core';
import { drawRooms } from './roomLayer.js';
import { drawRouteArea, type RouteAreaView } from './routeAreaLayer.js';
import { drawRoutePreview, type RoutePreviewView } from './routePreviewLayer.js';
import { WallDebugData, drawWallDebug, drawWallDebugHighlight, setWallDebugGroupVisibility, type WallDebugGroup, type WallLineInfo } from './wallDebugLayer.js';
import { createRoomCommand, deleteRoomsCommand, replaceRoomsCommand, updateRoomCommand } from './roomCommands.js';
import { DEFAULT_NETWORK_TYPE, SketchDocument, type DocumentSummary, type DrawingState } from './document.js';
import { clearStampLabels, syncStampLabels } from './stampLabels.js';
import { fittingContextIn, moveFittingInState, retagRunInState, riserConflictsIn, riserIdsTouchedBySegments, UndoneRiserMarks, type FittingContext, type RiserConflict, type RiserMark } from './riserMarks.js';
import { riserSolveOptionsFor } from './riserFlowInputs.js';
import { applyNetworkTypePatch, type NetworkTypePatch } from './networkTypePatch.js';
import { flowArrowEnds, segmentFlowSense } from './flowArrow.js';
import { sameKeys, solvedDirectionInferredOf, solvedNoSourceOf, type SolvedNoSource } from './flowReadModel.js';
import { anchorAtPoint, FITTING_ON_RING_PT, fittingOnRing, visibleRiserAnchors, type RiserAnchor } from './riserAnchors.js';
import { layoutRiserTip } from './riserTipLayout.js';
import { riserArrowShapes, riserArrowShaftPattern, RISER_ARROW_INFERRED_STYLE, RISER_ARROW_STYLE } from './riserArrowShapes.js';
import { createFittingCommand } from './drawingCommands.js';
import {
  addPanelAccessoryCommand,
  addTerminalToCircuitCommand,
  assignCircuitToPanelCommand,
  assignTerminalToCircuitCommand,
  createCircuitCommand,
  createPanelCommand,
  createPanelSectionCommand,
  deleteCircuitCommand,
  deletePanelCommand,
  deletePanelSectionCommand,
  detachPanelCircuits,
  insertSpareCircuitCommand,
  removeCircuitFromPanelCommand,
  removePanelAccessoryCommand,
  removeTerminalFromCircuitCommand,
  renamePanelSectionCommand,
  renumberCircuitCommand,
  setCircuitCableCommand,
  setCircuitCustomNameCommand,
  setCircuitDeviceCommand,
  setCircuitConcurrencyCommand,
  setCircuitPhaseCommand,
  setCircuitPrefixBulkCommand,
  setCircuitPrefixCommand,
  setCircuitSectionCommand,
  setCircuitTypeCommand,
  setPanelCircuitDefaultsCommand,
  setPanelFeederCableCommand,
  setPanelMainDeviceCommand,
  setPanelNameCommand,
  setPanelSortDirectionCommand,
} from './circuitCommands.js';
import { isCircuitsTool, type CircuitToolHover, type DragState, type SelectableRef, type SketchTool, type Tool, type ToolContext, type ToolDragHandlers } from './tools/types.js';
import type { AlignmentGuide } from './tools/alignmentGuides.js';
import { resolveSnappedPoint } from './tools/dragSnap.js';
import { SelectTool } from './tools/selectTool.js';
import { DrawSegmentTool } from './tools/drawSegmentTool.js';
import { DrawPolylineTool } from './tools/drawPolylineTool.js';
import { DrawFreehandTool } from './tools/drawFreehandTool.js';
import { DrawLineTool } from './tools/drawLineTool.js';
import { DrawShapeTool } from './tools/drawShapeTool.js';
import { DrawHighlightTool } from './tools/drawHighlightTool.js';
import { DrawTextboxTool } from './tools/drawTextboxTool.js';
import { DrawStickyNoteTool } from './tools/drawStickyNoteTool.js';
import { CalibrateTool } from './tools/calibrateTool.js';
import { MeasureTool } from './tools/measureTool.js';
import { FillRoomTool } from './tools/fillRoomTool.js';
import { EditRoomTool } from './tools/editRoomTool.js';
import { SplitRoomTool } from './tools/splitRoomTool.js';
import { PlaceStampTool } from './tools/placeStampTool.js';
import { AddToCircuitTool } from './tools/addToCircuitTool.js';
import { AssignPanelTool } from './tools/assignPanelTool.js';
import { CircuitsTool } from './tools/circuitsTool.js';

export type { SketchTool } from './tools/types.js';
export { isCircuitsTool } from './tools/types.js';

export type { DocumentSummary } from './document.js';

/** A short, self-dismissing message for the user — the UI's toast. Raised for outcomes a click alone does not make obvious (a terminal moved between circuits, a rejected target), never for ones that need an answer. */
/** State of the wall-line debug overlay, see setWallDebugVisible. `counts` is the number of lines per colour group on `pageIndex`, null while nothing is computed. */
export interface WallDebugState {
  visible: boolean;
  busy: boolean;
  message: string | null;
  counts: Record<WallDebugGroup, number> | null;
  hidden: WallDebugGroup[];
  pageIndex: number | null;
}

export interface SceneNotice {
  message: string;
  kind: 'info' | 'warning';
}

/** What SketchScene.assignTerminalToCircuit did — core's planTerminalAssignment outcomes, plus the one rule only the scene can check (the stamp must be a terminal). */
export type TerminalAssignmentResult = TerminalAssignmentPlan | { kind: 'rejected'; reason: 'not-a-terminal' };

// The embedded-file name the project JSON is stored under inside the PDF
// itself (see decisions log 2026-09-06: single self-contained .pdf, no
// sidecar file to lose or point at the wrong PDF).
const EMBEDDED_PROJECT_FILENAME = 'mepapp-project.json';

function round(n: number): number {
  return Math.round(n * 1000) / 1000; // avoids float round-trip noise producing false-positive drift
}

/** '#2196f3' -> 0x2196f3, the numeric color format PixiJS's Graphics.stroke()/fill() take. */
function hexColorToPixi(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

// Repeating [dash, gap, dash, gap, ...] lengths (world units = PDF points) for a
// non-solid NetworkType.linePattern — PixiJS v8's Graphics.stroke() has no native
// dash option, so syncDrawingLayer's strokeDashedPolyline walks a segment cycling
// through this sequence, issuing one stroke() call per "on" entry.
const ROOM_HANDLE_RADIUS_PX = 5;
const ROOM_TEXT_MAX_RESOLUTION = 8; // texture scale cap for the room labels at high zoom
/** Tools that keep the room selection when the user switches between them. */
const ROOM_TOOLS: ReadonlySet<SketchTool> = new Set<SketchTool>(['fill-room', 'edit-room', 'split-room']);
/** Side of the square room that click-to-fill places where no closed walls surround the click. */
const CLICK_FILL_DEFAULT_ROOM_MM = 2000;
const WALL_DEBUG_HOVER_PX = 6;
const WALL_DEBUG_HIGHLIGHT_PX = 4;
const ROOM_EDGE_HIT_PX = 6;
const ROOM_BOX_NEAR_PX = 16; // a box-select drag may start this far outside the selected room's bounds

const DASH_PATTERN_WORLD: Record<Exclude<LinePattern, 'solid'>, number[]> = {
  dashed: [8, 5],
  dotted: [1.5, 4],
  dashDot: [8, 4, 1.5, 4],
  longDash: [14, 6],
  dashDotDot: [8, 4, 1.5, 4, 1.5, 4],
};

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Maps an observed PDF annotation back to the generic geometry shape reconcilePdfSync compares — see core/pdfSync.ts. Returns null for annotation kinds MepApp doesn't itself author (foreign markup is left alone entirely). */
function annotationSyncEntry(annotation: StoredAnnotation): SyncedGeometry | null {
  const g: PdfAnnotationGeometry = annotation.geometry;
  if (g.kind === 'line' || g.kind === 'arrow') {
    return { id: annotation.id, geometry: { ax: round(g.from.x), ay: round(g.from.y), bx: round(g.to.x), by: round(g.to.y) } };
  }
  if (g.kind === 'circle') {
    // Radius deliberately excluded from the sync comparison — an annotation's radius edit isn't flagged as drift, only a move is.
    return { id: annotation.id, geometry: { x: round(g.center.x), y: round(g.center.y) } };
  }
  if (g.kind === 'rectangle' || g.kind === 'highlight') {
    return { id: annotation.id, geometry: { x0: round(g.rect.x0), y0: round(g.rect.y0), x1: round(g.rect.x1), y1: round(g.rect.y1) } };
  }
  if (g.kind === 'textbox') {
    // Text content isn't compared — SyncedGeometry is numeric-only (see core/pdfSync.ts), so an edit to a textbox's text in another viewer isn't flagged as drift, only a move/resize/rotate is.
    return { id: annotation.id, geometry: { x0: round(g.rect.x0), y0: round(g.rect.y0), x1: round(g.rect.x1), y1: round(g.rect.y1), rotationDegrees: round(g.rotationDegrees) } };
  }
  if (g.kind === 'stickyNote') {
    // Text content isn't compared, same reasoning as textbox above.
    return { id: annotation.id, geometry: { x: round(g.position.x), y: round(g.position.y) } };
  }
  if (g.kind === 'freehand' || g.kind === 'polyline') {
    const geometry: Record<string, number> = { count: g.points.length };
    g.points.forEach((p, i) => {
      geometry[`x${i}`] = round(p.x);
      geometry[`y${i}`] = round(p.y);
    });
    return { id: annotation.id, geometry };
  }
  if (g.kind === 'stamp') {
    return { id: annotation.id, geometry: { x: round(g.position.x), y: round(g.position.y), rotationDegrees: round(g.rotationDegrees) } };
  }
  return null;
}

/** Domain-side counterpart to annotationSyncEntry's per-kind geometry snapshot, from core's own Annotation.geometry rather than an observed PDF annotation — kept in the same shape by hand so sync comparison lines up, same split as the segment/fitting/stamp cases in domainSyncEntries below. */
function domainAnnotationGeometry(g: AnnotationGeometry): Record<string, number> {
  if (g.kind === 'line' || g.kind === 'arrow') {
    return { ax: round(g.from.x), ay: round(g.from.y), bx: round(g.to.x), by: round(g.to.y) };
  }
  if (g.kind === 'circle') {
    return { x: round(g.center.x), y: round(g.center.y) };
  }
  if (g.kind === 'rectangle' || g.kind === 'highlight') {
    return { x0: round(g.rect.x0), y0: round(g.rect.y0), x1: round(g.rect.x1), y1: round(g.rect.y1) };
  }
  if (g.kind === 'textbox') {
    return { x0: round(g.rect.x0), y0: round(g.rect.y0), x1: round(g.rect.x1), y1: round(g.rect.y1), rotationDegrees: round(g.rotationDegrees) };
  }
  if (g.kind === 'stickyNote') {
    return { x: round(g.position.x), y: round(g.position.y) };
  }
  const geometry: Record<string, number> = { count: g.points.length };
  g.points.forEach((p, i) => {
    geometry[`x${i}`] = round(p.x);
    geometry[`y${i}`] = round(p.y);
  });
  return geometry;
}

// Stamp art in fixtures/stamps is expected to be authored at 300 DPI (see the
// fixtures README) — this converts a stamp texture's native pixel size into
// world units (1 world unit = 1 PDF point) for its initial, unscaled size.
const STAMP_SOURCE_DPI = 300;

// PDF lines shorter than this (hatching, dash fragments) are not offered as calibration snap targets.
const MIN_SNAP_LINE_LENGTH_PT = 2;

const MEASURE_DIMENSION_COLOR = 0xd81b60;
/** Opacity of the stamp-placement ghost/preview sprite that follows the pointer before a click commits it. */
const STAMP_GHOST_ALPHA = 0.5;

const HANDLE_OFFSET_WORLD_AT_ZOOM_1 = 32;
const HANDLE_HIT_RADIUS_SCREEN_PX = 10;
/** Smallest width/height, in screen px, the selection outline is drawn at — keeps an axis-aligned segment's flat bounding box visible. */
const SELECTION_BOX_MIN_SCREEN_PX = 12;
/** Drawn radius of a fitting's marker circle (syncDrawingLayer) — also its bounding box for selection/pivot purposes. */
const FITTING_MARKER_RADIUS_WORLD = 6;
/** Extra click-target slack around a fitting's drawn radius, in screen px at zoom 1 — same generous-target idea as HANDLE_HIT_RADIUS_SCREEN_PX. */
const FITTING_HIT_RADIUS_SCREEN_PX = 8;
const MIN_ZOOM = 0.05;
const MAX_ZOOM = 32;

// How close (screen px, zoom-independent — see onDrawSegmentClick) a click
// needs to be to an existing stamp/segment endpoint to snap onto it instead
// of starting a new one. User-adjustable via setSnapRadius (Settings dialog).
export const DEFAULT_SNAP_RADIUS_SCREEN_PX = 12;

// Degrees a segment's heading snaps to while drawing (see dragSnap.ts's
// resolveSnappedPoint) — Shift disables the snap for the current drag.
// User-adjustable via setAngleSnapDegrees (Settings dialog).
export const DEFAULT_ANGLE_SNAP_DEGREES = 45;

// How close a click needs to be to a thin-stroke annotation (line/arrow/
// freehand/polyline) or a circle's edge to count as a hit — a plain
// bounding-box test would be far too generous for a 2pt-wide stroke.
const ANNOTATION_STROKE_HIT_THRESHOLD_SCREEN_PX = 6;
// A pointerdown-to-pointerup drag shorter than this (screen px) is a click,
// not a drag — used to tell "reopen this textbox/stickyNote's text editor"
// apart from "start moving it", the same distinction MIN_SHAPE_DRAG_SCREEN_PX
// draws for draw-shape.
const CLICK_VS_DRAG_SCREEN_PX = 3;

// A draw-shape drag shorter than this (screen px, zoom-independent — see
// onPointerUp's 'draw-shape' case) is treated as a stray click, not a
// zero-size rectangle/circle nobody meant to create.
// Fixed on-page footprint of a placed sticky note's icon — a sticky note has
// no drag-to-size gesture (single click, like a textbox's placeholder rect
// above), just a point plus its always-visible text label drawn beside it.
const STICKY_NOTE_ICON_SIZE_PT = 16;
// Arrowhead geometry for the 'arrow' render case — drawn as two short lines
// back from the endpoint, not a filled triangle, matching drawAnnotation's
// stroke-only convention for every other kind.
const ARROWHEAD_LENGTH_PT = 10;
const ARROWHEAD_ANGLE_RAD = Math.PI / 7;
// Circuit tool hover outline — Add-to-Circuit: green joins the circuit, orange moves the terminal out of another circuit, grey is already a member. Assign-Panel: green is a panel, blue is equipment that becomes one.
const CIRCUIT_TOOL_HOVER_COLOR: Record<CircuitToolHover['status'], number> = { free: 0x66bb6a, move: 0xffa726, member: 0x9e9e9e, panel: 0x66bb6a, equipment: 0x42a5f5 };
// Flow-direction indicator (syncFlowLabels) — same stroke-only V-shape as the
// 'arrow' annotation above, just smaller: it marks a segment's own midpoint
// rather than terminating a user-drawn line.
const FLOW_ARROWHEAD_LENGTH_PT = 7;
const FLOW_LABEL_COLOR = 0x00796b;

export interface StampInfo {
  id: string;
  category: StampCategory;
  transform: Transform2D;
  nativeWidth: number;
  nativeHeight: number;
  ports: PortSpec[];
  /** 0-based page of the sheet this stamp sits on — see PlacedStamp.pageIndex. */
  pageIndex: number;
  /** This element's PortGroup membership (see core's PortGroup doc comment), or null if its ports aren't linked. */
  linkedPortIds: string[] | null;
  /** Set when this stamp was placed from the stamp palette rather than an ad hoc uploaded PNG — see PlacedStamp.definitionId. */
  definitionId?: string;
  /** Global Properties custom field values (Terminal/Equipment only) — see PlacedStamp.properties. */
  properties?: CustomPropertyValues;
  /** Per-instance tint — see PlacedStamp.color. */
  color?: string;
  /** User-entered capacity (Flow section) — see setTerminalCapacity/terminalCapacities. Not part of PlacedStamp itself. */
  capacity: number;
  /** The rule and the room of an auto-placed stamp — see PlacedStamp.autoPlaced. */
  autoPlaced?: PlacedStamp['autoPlaced'];
  /** The routing target of each port — see PlacedStamp.routingTargets. */
  routingTargets?: Record<string, string>;
  /** The network type of the segment on each connected port, by port id (auto-routing.md §4.4). A port without a segment has no entry. */
  portSegmentTypes?: Record<string, string>;
}

/** The Properties panel's read model for a single selected segment — see getSelectedSegmentInfo. */
export interface SegmentInfo {
  id: string;
  networkTypeId: string;
  shape: Segment['shape'];
  diameter?: number;
  width?: number;
  height?: number;
  material?: string;
  lengthPt: number;
  /** Real-world length in mm, converted via the document's calibration (see core's measureRealDistance) — null when the document isn't calibrated yet, in which case the Properties panel falls back to lengthPt. */
  lengthMm: number | null;
  /** This segment's capacity from the last "Solve flow" run (see computeFlow) — null if no solve has run yet, or if this segment was left unresolved (no root found, or it closes a cycle). A read-out, not an input; the editable terminal Capacity field is separate (see StampInfo.capacity). */
  solvedCapacity: number | null;
  /** The network of this item has no source (from FlowResult.noSource of the last solve). 'highest': the number is the highest over all possible sources. 'loop': a loop kept the old rule. Absent otherwise. */
  solvedNoSource?: SolvedNoSource;
  /** Set only when true: the flow overlay is shown, and the direction of this segment comes from the only open end of its network (FlowResult.directionInferred of the last solve) and the segment has a direction. */
  solvedDirectionInferred?: true;
}

/** The Properties panel's read model for a single selected fitting — see getSelectedFittingInfo. */
export interface FittingInfo {
  id: string;
  kind: FittingKind;
  position: Vec2;
  /** This fitting's subtree capacity from the last flow solve (see core/flow.ts's FlowResult.fittingCapacity) — null if unresolved or nothing has been solved yet. A read-out, same stance as SegmentInfo.solvedCapacity. */
  solvedCapacity: number | null;
  /** The network of this item has no source (from FlowResult.noSource of the last solve). 'highest': the number is the highest over all possible sources. 'loop': a loop kept the old rule. Absent otherwise. */
  solvedNoSource?: SolvedNoSource;
}

/**
 * Resolves a stamp definition to loaded image bytes — `loadProjectFromJson`'s way of rebuilding
 * restored stamps' sprites without `SketchScene` itself owning a fetch call, matching the
 * layering that `StampsPanel`'s `resolveIconUrl` prop already establishes (apps/web owns where
 * stamp art actually lives on disk). Takes the whole definition, not just its iconRef, so the
 * resolver can rasterize `shapes` directly when present instead of always fetching a file (see
 * packages/ui's loadDefinitionBitmap).
 */
export type IconBitmapResolver = (definition: StampDefinition) => Promise<ImageBitmap>;

/** Which document exportToPdf wrote, and at which edit — hand it to markSaved once the bytes are on disk. */
export interface PdfExportReceipt {
  documentId: string;
  editSeq: number;
}

export interface DrawingSummary {
  segmentCount: number;
  fittingCount: number;
  annotationCount: number;
  networkCount: number;
  canUndo: boolean;
  canRedo: boolean;
  /** The open ports by the network type of their routing target (auto-routing.md §5 question 9), most first. */
  openPorts: OpenPortCount[];
}

/** The number of open ports (a routing target and no segment) of one network type. `color` is the hex color of the type. */
export interface OpenPortCount {
  networkTypeId: string;
  name: string;
  color: string;
  count: number;
}

/** The radius of the dot of an open port, in screen pixels. */
const OPEN_PORT_RADIUS_SCREEN_PX = 4.5;

const ROUTE_MARKER_COLOR = 0xe6007e;
/** Purple ring on a riser-marked fitting. Cyan 0x00e5ff is the selection, magenta is the route marker, green 0x00c853 is a wall debug group. */
const RISER_MARK_COLOR = 0x7c4dff;
const RISER_UNDECIDED_COLOR = 0xe69500;
/** Red ring on a riser anchor that refused a segment end. */
const RISER_ANCHOR_REFUSED_COLOR = 0xe53935;
/** The tool rail (.mep-rail, 44 px + 2 px border) covers the left 46 px of the canvas; the refusal tip keeps 6 px clear of it. */
const RISER_TIP_LEFT_INSET_PX = 52;

/** A text on a white box, drawn on the overlay. The text origin is at (0, 0) of the container. */
interface RiserBadge { container: Container; background: Graphics; text: Text }

function createRiserBadge(fontSize: number, fill: number, anchorX: number, anchorY: number): RiserBadge {
  const container = new Container();
  container.eventMode = 'none';
  const background = new Graphics();
  const text = new Text({ text: '', style: { fontSize, fill, fontWeight: 'bold' } });
  text.anchor.set(anchorX, anchorY);
  container.addChild(background, text);
  return { container, background, text };
}

function drawRiserBadgeBox(background: Graphics, x: number, y: number, width: number, height: number, alpha: number, borderColor: number): void {
  background.clear().roundRect(x, y, width, height, 3).fill({ color: 0xffffff, alpha }).stroke({ width: 1, color: borderColor });
}

/** A route marker on the overlay: the start port (square) or a target port (ring). */
export interface RouteMarker { world: Vec2; kind: 'start' | 'target' }

export interface RouteRequest {
  startStampId: string; startPortId: string; networkTypeId: string;
  scope: RouteScope; includeOutsideRooms: boolean; portsPerStamp: 'one' | 'all';
  /** The layout options of the planner. Absent: the default layout. */ // replaced by P1-T09
  layout?: RouteLayoutOptions;
}
export interface RoutePlanView {
  status: 'ok' | 'refused'; plan: PlannedRoute;
  networkTypeName: string | null; flowUnit: FlowUnitId | null; hasLimits: boolean;
  /** The number of target ports found on the state without the old routed run. */
  portsAfterRemoval: number;
}

export interface ConnectivityView {
  segments: Segment[];
  fittings: Fitting[];
  portGroups: PortGroup[];
}

export interface NetworkSizePlan {
  networkTypeId: string | null;
  networkTypeName: string | null;
  flowUnit: FlowUnitId | null;
  sizingMethod: SizingMethod | null;
  sizing: SizingSettings | null;
  result: SizeNetworkResult;
}

/** One derived network, resolved against its NetworkType for display — the Layers panel's read model. Recomputed from live topology on every call, same as DrawingSummary. */
export interface NetworkSummary {
  id: string;
  networkTypeId: string;
  networkTypeName: string;
  discipline: Discipline;
  segmentCount: number;
  fittingCount: number;
  /** Placed stamps (Terminal/Equipment) connected into this network via a segment port endpoint — the Networks tree's element list under this network. */
  elementIds: string[];
}

/** What a right-click on the canvas can offer — see SketchSceneEvents.canvasContextMenuRequested. */
export interface CanvasContextMenuTarget {
  /** "Draw from" an existing port or fitting; `label` names the specific port when there is one. */
  drawFrom?: { label: string; point: ConnectionPoint; worldPosition: Vec2 };
  /** Split the segment at `breakPoint`, the point on its interior nearest the click. */
  insertFitting?: { segmentId: string; breakPoint: Vec2 };
  /** A fitting with exactly two segments, which removeFitting can merge into one. */
  removeFittingId?: string;
  /** A visible riser ring was right-clicked: the menu offers "Draw from" on it. */
  riserAnchor?: { riserId: string; label: string; anchorPt: Vec2 };
}

interface SketchSceneEvents {
  [key: string]: unknown[];
  selectionChanged: [StampInfo[]];
  toolChanged: [SketchTool];
  calibrationNeeded: [p1: Vec2, p2: Vec2, resolve: (knownRealDistanceMm: number | null) => void];
  calibrationSet: [Calibration];
  measurement: [distanceMm: number];
  /**
   * The draw-textbox/draw-sticky-note tool was clicked, or an existing
   * textbox/stickyNote annotation was clicked again with the select tool to
   * edit it — the UI's cue to show a floating text input at screenPosition
   * (container-relative pixels), pre-filled with initialText (empty for a
   * new annotation), and call resolve with the committed text, or null to
   * cancel.
   */
  textboxRequested: [screenPosition: Vec2, initialText: string, resolve: (text: string | null) => void];
  drawingChanged: [DrawingSummary];
  flowSolved: [FlowResult[]];
  projectLoaded: [];
  zoomChanged: [zoom: number];
  /** The active document's backdrop switched to a different PDF page — status bar page navigation. */
  pageChanged: [pageIndex: number];
  /** The active network type, or a per-document network type's name, changed — the Stamps tab's Network Types section's cue to re-render. */
  networkTypesChanged: [NetworkType[]];
  /** A different document became active — everything (selection, stamps, networks, calibration, drawing summary, flow result, zoom) should be re-pulled via the getters, not diffed. */
  documentActivated: [];
  /** The open-document list, a document's name, or its dirty flag changed — the Drawings tab's cue to re-render. */
  documentsChanged: [DocumentSummary[]];
  /** A marked fitting was dropped by the select-tool drag (once, on mouse up) or moved by moveFittingTo without source 'riser-sync'. Points are pt of the shown page. */
  riserFittingMoved: [info: { fittingId: string; from: Vec2; to: Vec2 }];
  /** A segment of the anchor's network type started or ended in the ring, or the segment that starts on the fitting at the ring was clicked on the ring (then segmentId is null, no segment was made). The fitting is at anchorPt (a new one, or a plain one that was on the ring). */
  riserAttachRequested: [info: { riserId: string; fittingId: string; segmentId: string | null; anchorPt: Vec2 }];
  /** Undo or redo changed a marked fitting (position changed, or the fitting is gone: then `to` is null). The UI decides whether to sync (D-B-56 A) or to show the conflict state. */
  riserFittingChanged: [info: { fittingId: string; from: Vec2 | null; to: Vec2 | null; cause: 'undo' | 'redo' }];
  /** A network type change touched a marked fitting's riser. Emitted after the change is committed. The UI shows which risers the change reaches. */
  riserTypeChangeRequested: [info: { riserIds: string[]; networkTypeId: string }];
  /** removeFitting or deleteSelection refused a marked fitting. Nothing changed. The UI tells the user why. */
  fittingRemovalRefused: [info: { fittingId: string; reason: 'riser' }];
  /** The active document's customStampDefinitions list changed (a new one authored, or an existing one edited) — the Stamps tab's cue to re-render its palette. */
  customStampDefinitionsChanged: [StampDefinition[]];
  /** The active document's label layouts changed (label-feature.md §6.2) — the status bar's label filter lists the definitions that have one. */
  stampLabelLayoutsChanged: [StampLabelLayouts];
  /**
   * A circuit, panel, panel section, or circuit type changed — the
   * Electrical Circuits tree/properties' cue to re-render. Deliberately
   * separate from 'drawingChanged' rather than reusing it: that event's
   * listener (useSketchScene's onDrawingChanged) also refreshes
   * selectedSegment/selectedSegments/selectedFitting, and getSelectedSegments()
   * always returns a fresh array reference even when nothing about segments
   * changed — routing circuit edits through 'drawingChanged' would make that
   * reference change on every circuit edit too, which spuriously re-runs any
   * effect keyed on selectedSegments (e.g. App.tsx's "an armed placement
   * tool forces the Stamps tab" effect), yanking the dock away from
   * Properties mid-edit whenever a stamp tool happens to still be armed.
   */
  circuitsChanged: [];
  /** The active document's rooms changed: added, edited, deleted, replaced by detect-all, undone/redone or loaded. Re-read with listRooms(). */
  roomsChanged: [];
  /** The stored sizing limits of a network were set or removed (setNetworkSizing). Re-read with getNetworkSizing(). */
  networkSizingChanged: [];
  roomsVisibleChanged: [visible: boolean];
  /** The dots of the open ports were shown or hidden (setOpenPortsVisible). */
  openPortsVisibleChanged: [visible: boolean];
  /** The type that the next drawn segment gets changed: the user picked a type, or a segment started at an open port (auto-routing.md §5 question 6). */
  activeNetworkTypeChanged: [networkTypeId: string];
  roomSelectionChanged: [];
  /** The wall-line debug overlay was shown, hidden, recomputed or filtered. Re-read with getWallDebugState(). */
  wallDebugChanged: [WallDebugState];
  /** The route-area overlay was recomputed and redrawn. The payload holds the area and its warnings. */
  routeAreaChanged: [RouteAreaView];
  /** The route-area overlay was shown or hidden. */
  routeAreaVisibleChanged: [boolean];
  /** A recompute of the route-area overlay started (true) or finished (false). */
  routeAreaPendingChanged: [boolean];
  /** The pointer moved onto a line of the wall-line debug overlay (info and container-relative screen position), or off it (null). */
  wallLineHover: [info: WallLineInfo | null, screen: Vec2 | null];
  /** W (should be a wall) or N (should not be a wall) was pressed while the pointer was on a line of the wall-line debug overlay. */
  wallLinePinned: [info: WallLineInfo, expected: 'wall' | 'not-wall'];
  /** A transient message for the UI's toast — see SceneNotice. */
  notice: [SceneNotice];
  /**
   * A right-click landed on an existing port, fitting or segment interior (the
   * same targets onDrawSegmentClick's resolveSegmentEndpoint would snap to) —
   * the UI's cue to show a context menu at screenPosition (container-relative
   * pixels, matching textboxRequested's convention) with one item per field
   * set on `target`. Each item calls the matching scene method:
   * armSegmentStartFromTarget, insertFittingOnSegment or removeFitting.
   */
  canvasContextMenuRequested: [screenPosition: Vec2, target: CanvasContextMenuTarget];
}

type Listener<A extends unknown[]> = (...args: A) => void;

class TypedEmitter<Events extends Record<string, unknown[]>> {
  private listeners: { [K in keyof Events]?: Set<Listener<Events[K]>> } = {};

  on<K extends keyof Events>(event: K, listener: Listener<Events[K]>): void {
    (this.listeners[event] ??= new Set()).add(listener);
  }

  off<K extends keyof Events>(event: K, listener: Listener<Events[K]>): void {
    this.listeners[event]?.delete(listener);
  }

  emit<K extends keyof Events>(event: K, ...args: Events[K]): void {
    this.listeners[event]?.forEach((listener) => listener(...args));
  }
}

/** The ceiling height of a room, to carry over to the rooms made from it (split, merge). */
function ceilingHeightField(room: Room): Pick<Room, 'ceilingHeightMm'> {
  return room.ceilingHeightMm !== undefined ? { ceilingHeightMm: room.ceilingHeightMm } : {};
}

/** The room type fields of a room, to carry over to a room made from it (split, merge). */
function roomTypeFields(room: Room): Pick<Room, 'roomTypeId' | 'roomTypeSource'> {
  return { ...(room.roomTypeId !== undefined ? { roomTypeId: room.roomTypeId } : {}), ...(room.roomTypeSource !== undefined ? { roomTypeSource: room.roomTypeSource } : {}) };
}

/** The stamps auto-placement puts down for one stamp definition (SketchScene.showAutoPlacePreview / autoPlaceStamps). */
export interface AutoPlaceGroup {
  definition: StampDefinition;
  /** The art, loaded by the UI (as for replaceSelectedStamps). */
  bitmap: ImageBitmap;
  /** The remembered color and scale of the definition (the stamp tool's appearance default). */
  appearanceDefault?: { color?: string; scale?: number };
  /** `roomKey` = roomPlacementKey of the room, written on the stamp. `routingTargets` = PlacedStamp.routingTargets from the rule. */
  stamps: { position: Vec2; rotationDegrees: number; ruleId: string; roomId: string; roomKey?: string; capacity?: number; capacityUnit?: string; routingTargets?: Record<string, string> }[];
  /** The network type copies of the rules (PlacementRule.networkTypeCopies), for a type that the drawing and the library do not have. */
  networkTypeCopies?: NetworkType[];
}

export class SketchScene {
  private readonly app = new Application();
  private readonly world = new Container();
  private readonly overlay = new Graphics();
  /** Scene-level (not per-document) — holds the translucent stamp-placement preview sprite, kept out of `overlay` (a Graphics node cleared every redrawOverlay()) so the ghost's own lifecycle isn't tangled with vector-overlay redraws. Reparented on every activateInternal alongside `overlay`. */
  private readonly stampGhostLayer = new Container();
  private stampGhostSprite: Sprite | null = null;
  /** Scene-level, like stampGhostLayer: the translucent sprites of the auto-placement preview (showAutoPlacePreview). */
  private readonly autoPlacePreviewLayer = new Container();
  private autoPlacePreviewTextures: Texture[] = [];
  /** Placed stamps the auto-placement preview hides, because the placement replaces them. */
  private autoPlacePreviewHidden: Sprite[] = [];
  /** Scene-level: the route markers of the route dialog (route-ports). Not part of the document, never saved. */
  private routeMarkers: RouteMarker[] = [];
  /** Scene-level: the riser marks of the active document, keyed by fitting id. Not part of the document, never saved. */
  private riserMarks: Map<string, RiserMark> = new Map();
  /** Scene-level: the riser marks that an Undo removed, read out by a Redo that brings the fitting back. Not part of the document. */
  private undoneRiserMarks = new UndoneRiserMarks();
  /** Scene-level: the riser flow numbers of the active document, keyed by fitting id. Not part of the document, never saved. */
  private riserFlowInputs: Map<string, RiserFlowInput> = new Map();
  /** Scene-level: the free riser anchors of the shown page. Not part of the document, never saved. */
  private riserAnchors: RiserAnchor[] = [];
  /** Scene-level: the anchor that refused a segment end, with the tip text. Not part of the document, never saved. */
  private riserAnchorRefusal: { riserId: string; text: string } | null = null;
  private selectedRiserAnchorId: string | null = null;
  private riserAnchorTip: RiserBadge | null = null;
  /** Scene-level: the ring labels of the shown riser anchors, pooled and reused by redrawOverlay. Not part of the document, never saved. */
  private riserAnchorLabels: RiserBadge[] = [];
  private riserTypeGuard: ((riserIds: string[], networkTypeId: string) => boolean) | null = null;
  /** Scene-level: the planned route shown on the overlay. Not part of the document, never saved. */
  private routePreview: RoutePreviewView | null = null;
  private autoPlaceUnitNotes: { reason: AutoPlaceUnitNoteReason; count: number }[] = [];
  /** The stamp-placement preview's current rotation (Space advances this by 45°) — persists across repeated placements of the same stamp until Escape, a tool switch, or a different stamp pick resets it to 0. Also becomes the next placed stamp's initial rotationDegrees (see placeStamp). */
  private stampGhostRotationDegrees = 0;
  /** Alignment guide(s) matched at the ghost's current (snapped) position — see resolveSnappedPoint's 'place-stamp' case. Drawn in redrawOverlay while a place-* tool is active, same as move-selection's drag.guides. */
  private stampGhostGuides: AlignmentGuide[] = [];
  /** Fitting visibility reused across the steps of one drag — see syncDrawingLayer's `live`. */
  private liveVisibleFittingIds: Set<string> | null = null;
  // Every open document, kept fully resident (sprites/textures/undo history
  // and all) — see decisions log 2026-09-07's multi-document plan, D1.
  // SketchScene renders whichever one is active; switching just reparents
  // that document's own layers into `world`, nothing is rebuilt or reloaded.
  private readonly documents: SketchDocument[] = [];
  private activeId: string;
  private tool: SketchTool = 'select';
  private activeNetworkTypeId: string = NETWORK_TYPE_LIBRARY[0].id;
  private pendingStampTexture: {
    texture: Texture;
    nativeWidth: number;
    nativeHeight: number;
    definitionId?: string;
    appearanceDefault?: { color?: string; scale?: number };
    adoptDefinition?: StampDefinition;
  } | null = null;
  /** The circuit the 'circuit-add-terminals' tool is filling, and the terminal its pointer is over — both cleared by setTool() on leaving that tool. See beginAddTerminalsToCircuit. */
  private canvasInteraction = false;
  private circuitToolTargetId: string | null = null;
  /** Where Escape sends a running circuit sub-tool: 'circuits' when it started inside Circuits mode, else 'select'. See setTool. */
  private circuitToolReturn: 'select' | 'circuits' = 'select';
  private circuitToolHover: CircuitToolHover | null = null;
  /** The Show Circuits toggle (electrical-circuits-model.md Phase E3) and the circuit/panel the Electrical Circuits tree has selected — session state, not saved in the project. Both come from the UI (setShowCircuitLines/setCircuitLinesFocus); the canvas selection is read from the active document. */
  private showCircuitLines = false;
  /** App-level settings a stamp label's text depends on — pushed down by the UI (setLabelContext), since both live outside any document. */
  private labelContext: { customPropertyDefs: GlobalPropertyDefs; labelLanguage: 'en' | 'nl' } = {
    customPropertyDefs: { terminal: [], equipment: [], circuit: [], room: [] },
    labelLanguage: 'en',
  };
  /** The status bar's label toggle and filter — a view setting, same for every document. */
  private labelVisibility: StampLabelVisibility = DEFAULT_STAMP_LABEL_VISIBILITY;
  private circuitLinesFocus: { circuitId: string | null; panelId: string | null } = { circuitId: null, panelId: null };
  private pendingPoints: Vec2[] = []; // shared scratch for calibrate/measure/draw-line two-click flows
  private drag: DragState = { kind: 'none' };
  private readonly emitter = new TypedEmitter<SketchSceneEvents>();
  private roomsVisible = true;
  private openPortsVisible = true;
  /** The label text resolution the room layer was last drawn with — see zoomRoomLayer. */
  private roomTextResolution = 0;
  private readonly wallDebugLayer = new Container();
  private wallDebugVisible = false;
  private wallDebugData: WallDebugData | null = null;
  private wallDebugHidden = new Set<WallDebugGroup>();
  private wallDebugHover: number | null = null;
  private wallDebugBusy = false;
  private wallDebugMessage: string | null = null;
  private wallDebugToken = 0;
  private readonly routeAreaLayer = new Container();
  private routeAreaRoomTypes: string[] = [...DEFAULT_ROUTE_AREA_TYPE_IDS];
  private routeAreaVisible = false;
  private routeAreaPending = false;
  private routeAreaTimer: ReturnType<typeof setTimeout> | null = null;
  private routeAreaCache: { rooms: object; types: string; pageIndex: number; factor: number | null; view: RouteAreaView } | null = null;
  private routeAreaDrawn: { view: RouteAreaView; rooms: Room[] } | null = null;
  private selectedRoomIds = new Set<string>();
  /** Selected vertices of the single selected room (edit-room tool). Cleared when the room selection, the tool, or the history (undo/redo) changes. */
  private selectedRoomVertices: VertexRef[] = [];
  private roomPreview: { id: string; polygon: RoomPolygon } | null = null;
  private roomSettings: { gapMm?: number } = {};
  /** The user library of room types (set by the UI with setRoomTypeLibrary). Name matching uses it. */
  private roomTypeLibrary: RoomType[] = ROOM_TYPE_LIBRARY.map((t) => ({ ...t, keywords: [...t.keywords] }));
  /** The own needs of the user library (set by the UI with setRoomNeedLibrary). The built-in needs are in core. */
  private roomNeedLibrary: RoomNeed[] = [];
  /** The user's global ceiling height (Settings), mm: the first level of the ceiling height chain. */
  private globalCeilingHeightMm = DEFAULT_CEILING_HEIGHT_MM;
  private snapRadiusScreenPx = DEFAULT_SNAP_RADIUS_SCREEN_PX;
  private angleSnapDegrees = DEFAULT_ANGLE_SNAP_DEGREES;
  private resizeObserver: ResizeObserver | null = null;

  // Tool instances owning their own pending/transient gesture state — see
  // packages/render/src/tools/*.ts. drawSegmentTool/drawPolylineTool are kept
  // as typed references (not just entries in toolMap) because the shared
  // rendering code below (redrawOverlay/computeVisibleFittingIds) reads their
  // tool-owned pending state directly.
  private readonly drawSegmentTool = new DrawSegmentTool();
  private readonly drawPolylineTool = new DrawPolylineTool();
  private readonly calibrateTool = new CalibrateTool();
  private readonly measureTool = new MeasureTool();
  /** The measure tool's temporary dimension text — scene-level like stampGhostLayer, created on first use. Positioned/shown by drawMeasureOverlay. */
  private measureLabel: Text | null = null;
  /** The shown PDF page's vector lines for the calibrate tool's snapping, extracted on demand — see loadSnapLines. `key` names the document+page they belong to. */
  private snapLines: { key: string; lines: SnapLines | null } | null = null;
  private readonly ctx: ToolContext = this.buildToolContext();
  private readonly toolMap: Map<SketchTool, Tool> = this.buildToolMap();
  private readonly dragHandlers: Map<DragState['kind'], ToolDragHandlers> = this.buildDragHandlers();

  constructor(private readonly container: HTMLElement) {
    const first = new SketchDocument();
    this.documents.push(first);
    this.activeId = first.id;
    for (const event of ['roomsChanged', 'pageChanged', 'documentActivated', 'calibrationSet', 'roomSelectionChanged', 'toolChanged'] as const) this.emitter.on(event, () => this.syncRoomLayer());
    this.emitter.on('zoomChanged', () => this.zoomRoomLayer());
    this.emitter.on('roomsChanged', () => this.pruneRoomSelection());
    for (const event of ['pageChanged', 'documentActivated', 'calibrationSet'] as const) this.emitter.on(event, () => void this.refreshWallDebug());
    for (const event of ['pageChanged', 'documentActivated'] as const) this.emitter.on(event, () => this.clearRouteMarkers());
    for (const event of ['pageChanged', 'documentActivated'] as const) this.emitter.on(event, () => this.setRoutePreview(null));
    this.emitter.on('zoomChanged', () => drawWallDebugHighlight(this.wallDebugLayer, this.wallDebugData, this.wallDebugHover, WALL_DEBUG_HIGHLIGHT_PX / this.world.scale.x));
    this.emitter.on('roomsChanged', () => {
      if (!this.routeAreaVisible) return;
      if (this.routeAreaTimer !== null) clearTimeout(this.routeAreaTimer);
      if (!this.routeAreaPending) {
        this.routeAreaPending = true;
        this.emitter.emit('routeAreaPendingChanged', true);
      }
      this.routeAreaTimer = setTimeout(() => {
        this.routeAreaTimer = null;
        const view = this.getRouteArea();
        this.redrawRouteArea(false);
        this.routeAreaPending = false;
        this.emitter.emit('routeAreaPendingChanged', false);
        this.emitter.emit('routeAreaChanged', view);
      }, 300);
    });
    for (const event of ['pageChanged', 'documentActivated', 'calibrationSet'] as const) {
      this.emitter.on(event, () => {
        this.cancelRouteAreaWait();
        this.redrawRouteArea(this.routeAreaVisible);
      });
    }
    this.emitter.on('zoomChanged', () => {
      if (this.routeAreaTimer !== null || !this.routeAreaVisible) {
        if (this.routeAreaDrawn) drawRouteArea(this.routeAreaLayer, this.routeAreaDrawn.view, this.routeAreaDrawn.rooms, 1 / this.world.scale.x);
        return;
      }
      this.redrawRouteArea(false);
    });
  }

  private buildToolMap(): Map<SketchTool, Tool> {
    const selectTool = new SelectTool();
    const tools: Tool[] = [
      selectTool,
      this.drawSegmentTool,
      this.drawPolylineTool,
      new DrawFreehandTool(),
      new DrawLineTool(),
      new DrawShapeTool(),
      new DrawHighlightTool(),
      new DrawTextboxTool(),
      new DrawStickyNoteTool(),
      this.calibrateTool,
      this.measureTool,
      new FillRoomTool(),
      new EditRoomTool(),
      new SplitRoomTool(),
      new PlaceStampTool('terminal'),
      new PlaceStampTool('equipment'),
      new AddToCircuitTool(),
      new AssignPanelTool(),
      new CircuitsTool(selectTool),
    ];
    return new Map(tools.map((tool) => [tool.id, tool]));
  }

  /** Merges every registered tool's declared drag kinds into one dispatch map — see tools/types.ts's `Tool.dragKinds` doc comment for why this is keyed by drag kind, not by the currently active tool. */
  private buildDragHandlers(): Map<DragState['kind'], ToolDragHandlers> {
    const handlers = new Map<DragState['kind'], ToolDragHandlers>();
    for (const tool of this.toolMap.values()) {
      for (const [kind, handler] of Object.entries(tool.dragKinds ?? {})) {
        handlers.set(kind as DragState['kind'], handler as ToolDragHandlers);
      }
    }
    return handlers;
  }

  /** Builds the seam every tool reaches shared scene state through — see tools/types.ts's `ToolContext` doc comment. */
  private buildToolContext(): ToolContext {
    const self = this;
    return {
      get doc() {
        return self.doc;
      },
      get drag() {
        return self.drag;
      },
      set drag(value: DragState) {
        self.drag = value;
      },
      setTool: (tool) => self.setTool(tool),
      fillRoomAtPoint: (point) => self.fillRoomAtPoint(point),
      selectRoomAtPoint: (point, additive) => self.selectRoomAtPoint(point, additive),
      clearRoomSelection: () => self.clearRoomSelection(),
      getRoomVertexSelection: () => self.selectedRoomVertices,
      setRoomVertexSelection: (refs) => self.setRoomVertexSelection(refs),
      selectedRoomNear: (world) => self.selectedRoomNear(world),
      selectRoomVerticesInBox: (id, min, max, additive) => self.selectRoomVerticesInBox(id, min, max, additive),
      hitRoomVertex: (world) => self.hitRoomVertex(world),
      hitRoomEdge: (world) => self.hitRoomEdge(world),
      previewRoomPolygon: (id, polygon) => self.previewRoomPolygon(id, polygon),
      commitRoomPolygon: (id, polygon) => self.commitRoomPolygon(id, polygon),
      pushRoomVerticesOut: (id, polygon, refs) => self.pushRoomVerticesOut(id, polygon, refs),
      splitRoomByLine: (a, b) => self.splitRoomByLine(a, b),
      markDirty: () => self.markDirty(),
      requestCalibration: (calibration) => self.setCalibration(calibration),
      syncDrawingLayer: (live) => self.syncDrawingLayer(live),
      redrawOverlay: () => self.redrawOverlay(),
      emit: (event, ...args) => (self.emitter.emit as (event: string, ...args: unknown[]) => void)(event, ...args),
      openTextEditor: (id) => self.openTextEditor(id),
      getZoomScale: () => self.world.scale.x,
      getRiserMarks: () => self.getRiserMarks(),
      getVisibleRiserAnchors: () => self.getVisibleRiserAnchors(),
      hitRiserAnchor: (worldPoint) => self.hitRiserAnchor(worldPoint),
      selectRiserAnchor: (riserId) => self.selectRiserAnchor(riserId),
      setRiserAnchorRefusal: (refusal) => self.setRiserAnchorRefusal(refusal),
      riserAttachRefusal: (riserId) => self.riserAttachGuard?.(riserId) ?? null,
      hitTest: (worldPoint) => self.hitTest(worldPoint),
      selectableRefForId: (id, state) => self.selectableRefForId(id, state),
      resolveSelectableBoundsWorld: (ref, state) => self.resolveSelectableBoundsWorld(ref, state),
      getResizeHandlesWorld: () => self.getResizeHandlesWorld(),
      getRotationHandleWorld: () => self.getRotationHandleWorld(),
      getSelection: () => self.getSelection(),
      applyConnectivityCascade: (state, changed) => self.applyConnectivityCascade(state, changed),
      stampPortConnectionPoints: (ids, stamps) => self.stampPortConnectionPoints(ids, stamps),
      getPendingPoints: () => self.pendingPoints,
      setPendingPoints: (points) => {
        self.pendingPoints = points;
      },
      getSnapLines: () => self.currentSnapLines(),
      getActiveNetworkTypeId: () => self.activeNetworkTypeId,
      activateRoutingTargetOf: (point) => self.activateRoutingTargetOf(point),
      adoptNetworkTypes: (ids) => self.adoptNetworkTypes(ids),
      getSnapRadiusScreenPx: () => self.snapRadiusScreenPx,
      getAngleSnapDegrees: () => self.angleSnapDegrees,
      activePage: () => self.doc.pageIndex,
      getPendingStampTexture: () => self.pendingStampTexture,
      adoptStampDefinition: (definition) => {
        if (!self.doc.customStampDefinitions.some((d) => d.id === definition.id)) self.addCustomStampDefinition(definition);
      },
      getStampGhostSprite: () => self.stampGhostSprite,
      getStampGhostRotationDegrees: () => self.stampGhostRotationDegrees,
      setStampGhostRotationDegrees: (degrees) => {
        self.stampGhostRotationDegrees = degrees;
      },
      getCircuitToolTarget: () => self.circuitToolTargetId,
      setCircuitToolHover: (hover) => self.setCircuitToolHover(hover),
      assignTerminalToCircuit: (circuitId, terminalId) => self.assignTerminalToCircuit(circuitId, terminalId),
      assignCircuitToPanelStamp: (circuitId, stampId) => self.assignCircuitToPanelStamp(circuitId, stampId),
      leaveCircuitTool: () => self.leaveCircuitTool(),
      hideStampGhost: () => {
        if (self.stampGhostSprite) self.stampGhostSprite.visible = false;
      },
    };
  }

  /** The active document — every per-document read/mutation goes through this. */
  private get doc(): SketchDocument {
    const found = this.documents.find((d) => d.id === this.activeId);
    if (!found) throw new Error('SketchScene invariant violated: no active document'); // there is always >= 1, see closeDocument
    return found;
  }

  async init(): Promise<void> {
    await this.app.init({
      background: '#e7edf0', // Field Blueprint's --canvas-bg (packages/ui/src/theme.css) — kept a literal color since render stays framework/theme-agnostic, not a CSS var consumer.
      antialias: true,
      eventFeatures: { move: true, globalMove: true, click: true, wheel: true },
    });
    this.container.appendChild(this.app.canvas);

    // Pixi's own `resizeTo` option only re-measures on the browser's `window`
    // resize event — it never notices the container itself changing size,
    // e.g. dragging the right-dock's width handle or collapsing it. That left
    // the canvas element frozen at its last-known size while its flex-layout
    // container grew or shrank around it, exposing a dead strip of raw clear
    // color (or, growing, an overflowing canvas silently clipped by the
    // container's `overflow: hidden`). Watch the container directly instead.
    const resize = () => this.app.renderer.resize(this.container.clientWidth, this.container.clientHeight);
    resize();
    this.resizeObserver = new ResizeObserver(resize);
    this.resizeObserver.observe(this.container);

    this.world.addChild(this.doc.roomLayer);
    this.world.addChild(this.routeAreaLayer);
    this.world.addChild(this.wallDebugLayer);
    this.world.addChild(this.doc.stampsLayer);
    this.world.addChild(this.doc.drawingLayer);
    this.world.addChild(this.doc.annotationTextLayer);
    this.world.addChild(this.doc.labelLayer);
    this.world.addChild(this.doc.flowLabelLayer);
    this.world.addChild(this.stampGhostLayer);
    this.world.addChild(this.autoPlacePreviewLayer);
    this.world.addChild(this.overlay);
    this.app.stage.addChild(this.world);

    this.app.stage.eventMode = 'static';
    this.app.stage.hitArea = this.app.screen;
    this.app.stage.on('pointerdown', this.onPointerDown);
    this.app.stage.on('globalpointermove', this.onPointerMove);
    this.app.stage.on('pointerup', this.onPointerUp);
    this.app.stage.on('pointerupoutside', this.onPointerUp);
    this.app.stage.on('wheel', this.onWheel);
    this.app.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const screen = { x: 0, y: 0 };
      this.app.renderer.events.mapPositionToPoint(screen, e.clientX, e.clientY);
      const world = this.screenToWorld(screen);
      const snapRadius = this.snapRadiusScreenPx / this.world.scale.x;
      const state = this.doc.drawingHistory.getState();
      const target = resolveSegmentEndpoint(
        world,
        onPage(Object.values(state.stamps), this.doc.pageIndex),
        onPage(Object.values(state.fittings), this.doc.pageIndex),
        onPage(Object.values(state.segments), this.doc.pageIndex),
        { radius: snapRadius },
      );
      if (target.kind === 'break') {
        this.emitter.emit('canvasContextMenuRequested', screen, { insertFitting: { segmentId: target.original.id, breakPoint: target.breakPoint } });
      } else if (target.kind === 'existing') {
        const fittingId = target.point.kind === 'fitting' ? target.point.fittingId : null;
        const ring = fittingId !== null ? this.hitRiserAnchor(world) : null;
        if (ring !== null && fittingOnRing(ring, onPage(Object.values(state.fittings), this.doc.pageIndex))?.id === fittingId) {
          this.openRiserAnchorMenu(screen, ring);
        } else {
          const menu: CanvasContextMenuTarget = {
            drawFrom: { label: this.drawSegmentTool.drawFromMenuLabel(target.point, state), point: target.point, worldPosition: target.worldPosition },
          };
          if (target.point.kind === 'fitting' && this.canRemoveFitting(target.point.fittingId)) menu.removeFittingId = target.point.fittingId;
          this.emitter.emit('canvasContextMenuRequested', screen, menu);
        }
      } else if (target.kind === 'new-fitting') {
        const ring = this.hitRiserAnchor(world);
        if (ring) this.openRiserAnchorMenu(screen, ring);
      }
    });
    window.addEventListener('keydown', this.onKeyDown);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    if (this.routeAreaTimer !== null) clearTimeout(this.routeAreaTimer);
    this.resizeObserver?.disconnect();
    this.stampGhostSprite?.destroy();
    for (const document of this.documents) document.destroy();
    this.app.destroy(true, { children: true, texture: true });
  }

  on<K extends keyof SketchSceneEvents>(event: K, listener: Listener<SketchSceneEvents[K]>): void {
    this.emitter.on(event, listener);
  }

  off<K extends keyof SketchSceneEvents>(event: K, listener: Listener<SketchSceneEvents[K]>): void {
    this.emitter.off(event, listener);
  }

  /** The tool that receives pointer and key input now. */
  getTool(): SketchTool {
    return this.tool;
  }

  setTool(tool: SketchTool): void {
    // Resets the outgoing tool's own pending/transient gesture state (e.g. draw-segment's
    // in-progress chain, draw-polyline's committed vertices) — see Tool.onDeactivate's doc
    // comment. A no-op for tools with no such state (select, pan, the place-* tools, every
    // plain click/drag-only annotation tool).
    this.toolMap.get(this.tool)?.onDeactivate?.(this.ctx);
    const isCircuitSubTool = tool === 'circuit-add-terminals' || tool === 'circuit-assign-panel';
    // A sub-tool remembers where it started so Escape can go back there; switching to anything
    // outside the circuits family forgets it.
    if (isCircuitSubTool) {
      if (!isCircuitsTool(this.tool)) this.circuitToolReturn = 'select';
      else if (this.tool === 'circuits') this.circuitToolReturn = 'circuits';
    } else if (tool !== 'circuits') {
      this.circuitToolReturn = 'select';
    }
    this.tool = tool;
    this.selectedRiserAnchorId = null;
    this.selectedRoomVertices = [];
    // The room selection (shown in the Properties panel) lives while the user stays with the room tools.
    if (!ROOM_TOOLS.has(tool)) this.clearRoomSelection();
    this.pendingPoints = [];
    if (tool === 'calibrate' || tool === 'measure') void this.loadSnapLines();
    if (!isCircuitSubTool) {
      this.circuitToolTargetId = null;
      this.circuitToolHover = null;
    }
    if (tool !== 'place-terminal' && tool !== 'place-equipment') {
      this.stampGhostRotationDegrees = 0;
      if (this.stampGhostSprite) this.stampGhostSprite.visible = false;
    }
    this.redrawOverlay();
    this.syncDrawingLayer();
    this.emitter.emit('toolChanged', tool);
  }

  /**
   * Opens a PDF page as a new document, or into the currently active one if
   * it's still empty (so the app's initial blank canvas doesn't linger as a
   * permanent extra tab the moment the first PDF is opened — see decisions
   * log 2026-09-07). Always activates the resulting document. Reopening a
   * file already open elsewhere in the list should be checked for via
   * findDocumentByFileKey *before* calling this (skips the re-parse
   * entirely) — this method itself does not dedupe.
   */
  openDocument(
    bitmap: ImageBitmap,
    pageWidthPt: number,
    pageHeightPt: number,
    opts: { fileKey: string; fileName: string; handle: PdfDocumentHandle; sizeBytes?: number },
  ): string {
    const reuse = this.doc.isEmpty() ? this.doc : null;
    const target = reuse ?? new SketchDocument();
    if (!reuse) this.documents.push(target);

    target.fileKey = opts.fileKey;
    target.fileName = opts.fileName;
    target.pdfHandle = opts.handle;
    target.sizeBytes = opts.sizeBytes ?? null;
    const sprite = new Sprite(textureFromImageBitmap(bitmap));
    sprite.anchor.set(0);
    sprite.width = pageWidthPt;
    sprite.height = pageHeightPt;
    target.backdropSprite = sprite;
    target.isDirty = false;

    if (target.id === this.activeId) {
      this.world.addChildAt(sprite, 0); // already the active, reused doc — just attach the backdrop
      this.emitter.emit('documentActivated'); // its page count and PDF changed, which listeners only re-read on activation
    } else {
      this.doc.viewport = { x: this.world.x, y: this.world.y, scale: this.world.scale.x };
      this.activateInternal(target);
    }
    this.emitter.emit('documentsChanged', this.getDocuments());
    return target.id;
  }

  /**
   * Swaps the active document's backdrop to a different already-rendered
   * page of the same open PDF (status bar's page navigation, atlas §6).
   * Placed items carry their page (pageIndex). The view, the hit-testing and
   * the selection follow the shown page: an element on another page is not
   * drawn, not hit and not selected.
   */
  setBackdropPage(bitmap: ImageBitmap, pageWidthPt: number, pageHeightPt: number, pageIndex: number): void {
    const old = this.doc.backdropSprite;
    if (old) {
      this.world.removeChild(old);
      old.destroy({ texture: true });
    }
    const sprite = new Sprite(textureFromImageBitmap(bitmap));
    sprite.anchor.set(0);
    sprite.width = pageWidthPt;
    sprite.height = pageHeightPt;
    this.doc.backdropSprite = sprite;
    this.world.addChildAt(sprite, 0);
    this.doc.pageIndex = pageIndex;
    // Rooms are per page; a kept selection would let Delete or the Properties panel act on a room that is no longer shown.
    this.clearRoomSelection();
    this.clearOtherPageSelection();
    this.selectedRoomVertices = [];
    this.roomPreview = null;
    this.circuitToolHover = null;
    this.riserMarks = new Map();
    this.undoneRiserMarks.clear();
    this.riserFlowInputs = new Map();
    this.riserAnchors = [];
    this.riserAnchorRefusal = null;
    this.selectedRiserAnchorId = null;
    if (this.tool === 'calibrate' || this.tool === 'measure') void this.loadSnapLines();
    this.syncDrawingLayer();
    this.redrawOverlay();
    this.emitter.emit('pageChanged', pageIndex);
    this.emitter.emit('drawingChanged', this.getDrawingSummary());
  }

  /** The active document's currently-shown page (0-based) — status bar's "Page X of N". */
  getPageIndex(): number {
    return this.doc.pageIndex;
  }

  /** Total pages in the active document's PDF, or 1 if none is open. */
  getPageCount(): number {
    return this.doc.pdfHandle?.getPageCount() ?? 1;
  }

  /** Public, cheap pre-check so a caller can skip re-parsing a file that's already open — see decisions log 2026-09-07, D3. */
  findDocumentByFileKey(fileKey: string): string | null {
    return this.documents.find((d) => d.fileKey === fileKey)?.id ?? null;
  }

  /** Updates a document's displayed file name (e.g. after a "Save As" picks a new location) — doesn't touch fileKey, so it stays matched against its original source file for the re-open dedupe check above. */
  renameDocument(id: string, fileName: string): void {
    const target = this.documents.find((d) => d.id === id);
    if (!target) return;
    target.fileName = fileName;
    this.emitter.emit('documentsChanged', this.getDocuments());
  }

  activateDocument(id: string): void {
    if (id === this.activeId) return;
    const target = this.documents.find((d) => d.id === id);
    if (!target) return;
    this.doc.viewport = { x: this.world.x, y: this.world.y, scale: this.world.scale.x };
    this.activateInternal(target);
  }

  /** Destroys the document's PixiJS resources and removes it. Never confirms — an unsaved-changes check is the caller's job (see doc.isDirty / getDocuments()). */
  closeDocument(id: string): void {
    const idx = this.documents.findIndex((d) => d.id === id);
    if (idx === -1) return;
    const removed = this.documents[idx];
    const wasActive = removed.id === this.activeId;
    this.documents.splice(idx, 1);

    if (this.documents.length === 0) {
      this.documents.push(new SketchDocument()); // invariant: always >= 1 open document
    }
    if (wasActive) {
      const next = this.documents[Math.min(idx, this.documents.length - 1)];
      this.activateInternal(next);
    }
    removed.destroy(this.stampTexturesUsedOutside(removed));
    this.emitter.emit('documentsChanged', this.getDocuments());
  }

  /** Stamp base textures that a document other than `doc`, or the clipboard, still draws with — a paste shares the copied stamps' textures across documents. */
  private stampTexturesUsedOutside(doc: SketchDocument): Set<Texture> {
    const used = new Set<Texture>();
    for (const other of this.documents) {
      if (other === doc) continue;
      for (const entry of other.stamps.values()) used.add(entry.baseTexture);
    }
    for (const copied of this.clipboard?.stamps ?? []) used.add(copied.baseTexture);
    return used;
  }

  getDocuments(): DocumentSummary[] {
    return this.documents.map((d) => d.toSummary());
  }

  getActiveDocumentId(): string {
    return this.activeId;
  }

  getActivePdfHandle(): PdfDocumentHandle | null {
    return this.doc.pdfHandle;
  }

  getFlowResult(): FlowResult[] | null {
    return this.doc.lastFlowResult;
  }

  /** Reparents the given document's layers into `world`, restores its viewport, resets transient interaction state, and announces the switch. Assumes the outgoing document's viewport has already been saved by the caller. */
  private activateInternal(target: SketchDocument): void {
    this.activeId = target.id;
    this.world.removeChildren();
    if (target.backdropSprite) this.world.addChild(target.backdropSprite);
    this.world.addChild(target.roomLayer);
    this.world.addChild(this.routeAreaLayer);
    this.world.addChild(this.wallDebugLayer);
    this.world.addChild(target.stampsLayer);
    this.world.addChild(target.drawingLayer);
    this.world.addChild(target.annotationTextLayer);
    this.world.addChild(target.labelLayer);
    this.world.addChild(target.flowLabelLayer);
    this.world.addChild(this.stampGhostLayer);
    this.world.addChild(this.autoPlacePreviewLayer);
    this.world.addChild(this.overlay);
    if (this.measureLabel) this.world.addChild(this.measureLabel); // created lazily on the first measurement, so not in the list above
    if (this.riserAnchorTip) this.world.addChild(this.riserAnchorTip.container);
    for (const label of this.riserAnchorLabels) this.world.addChild(label.container);
    this.world.x = target.viewport.x;
    this.world.y = target.viewport.y;
    this.world.scale.set(target.viewport.scale);

    // Room ids restart in every document, so a kept selection would name the other document's rooms.
    this.clearRoomSelection();
    this.selectedRoomVertices = [];
    this.roomPreview = null;
    this.tool = 'select';
    this.circuitToolTargetId = null; // names a circuit of the outgoing document, same reset rule as `tool`
    this.circuitToolReturn = 'select';
    this.circuitToolHover = null;
    this.activeNetworkTypeId = NETWORK_TYPE_LIBRARY[0].id; // per-document context, same reset rule as `tool`
    this.pendingStampTexture = null;
    this.stampGhostSprite?.destroy();
    this.stampGhostSprite = null;
    this.clearAutoPlacePreview();
    this.stampGhostRotationDegrees = 0;
    this.pendingPoints = [];
    for (const tool of this.toolMap.values()) tool.onDeactivate?.(this.ctx); // a pending polyline or measurement belongs to the outgoing document
    this.drag = { kind: 'none' };
    this.riserMarks = new Map();
    this.undoneRiserMarks.clear();
    this.riserFlowInputs = new Map();
    this.riserAnchors = [];
    this.riserAnchorRefusal = null;
    this.selectedRiserAnchorId = null;

    this.syncDrawingLayer(); // a project may have loaded, or the label context changed, while this document was inactive
    this.redrawOverlay();
    this.emitter.emit('toolChanged', this.tool);
    this.emitter.emit('networkTypesChanged', target.networkTypes);
    this.emitter.emit('zoomChanged', this.world.scale.x);
    this.emitter.emit('documentActivated');
  }

  private markDirty(): void {
    this.markDocumentDirty(this.doc);
  }

  private markDocumentDirty(doc: SketchDocument): void {
    doc.editSeq++;
    if (doc.isDirty) return;
    doc.isDirty = true;
    this.emitter.emit('documentsChanged', this.getDocuments());
  }

  /** Clears a document's unsaved-changes marker once the caller has written exportToPdf's bytes to disk — not before, so a cancelled or failed write keeps the work marked unsaved. A no-op if the document was edited after the export took its snapshot. */
  markSaved(receipt: PdfExportReceipt): void {
    const target = this.documents.find((d) => d.id === receipt.documentId);
    if (!target || !target.isDirty || target.editSeq !== receipt.editSeq) return;
    target.isDirty = false;
    this.emitter.emit('documentsChanged', this.getDocuments());
  }

  /** Sets the stamp art the next 'place-terminal'/'place-equipment' click will place. definitionId, when given (the stamp palette's case, vs. an ad hoc uploaded PNG), is carried onto the resulting PlacedStamp. appearanceDefault, when given, seeds the next placement's color/scale (the per-stamp-definition "remembered appearance", looked up by the UI layer — see @mepapp/ui's stampAppearanceDefaults.ts). adoptDefinition, when given (a user-library stamp), is added to the document's customStampDefinitions at first placement so the project keeps the art and ports. */
  setStampTexture(bitmap: ImageBitmap, definitionId?: string, appearanceDefault?: { color?: string; scale?: number }, adoptDefinition?: StampDefinition): void {
    const texture = textureFromImageBitmap(bitmap);
    this.pendingStampTexture = {
      texture,
      nativeWidth: (texture.width * 72) / STAMP_SOURCE_DPI,
      nativeHeight: (texture.height * 72) / STAMP_SOURCE_DPI,
      definitionId,
      appearanceDefault,
      adoptDefinition,
    };
    this.stampGhostRotationDegrees = 0; // a new stamp pick (even re-picking the same one) resets the preview's rotation
    this.rebuildStampGhost();
  }

  /** (Re)builds the translucent stamp-placement preview sprite from `pendingStampTexture`, reusing placeStamp's own base-scale math (via computeStampBaseScale) so the ghost previews exactly what will be placed. Hidden until the next onPointerMove positions it over the canvas. */
  private rebuildStampGhost(): void {
    this.stampGhostSprite?.destroy(); // never {texture: true} — the texture is owned by pendingStampTexture/the eventual placed sprite, not the ghost
    this.stampGhostSprite = null;
    if (!this.pendingStampTexture) return;
    const { texture, nativeWidth, nativeHeight, appearanceDefault } = this.pendingStampTexture;
    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5);
    sprite.alpha = STAMP_GHOST_ALPHA;
    sprite.eventMode = 'none'; // never intercepts hit-testing/pointer events
    sprite.visible = false; // shown on the next onPointerMove while a stamp-placement tool is active
    const baseScale = computeStampBaseScale(nativeWidth, nativeHeight, texture);
    const scaleFactor = appearanceDefault?.scale ?? 1;
    sprite.scale.set(baseScale.x * scaleFactor, baseScale.y * scaleFactor);
    sprite.rotation = (this.stampGhostRotationDegrees * Math.PI) / 180;
    this.stampGhostLayer.addChild(sprite);
    this.stampGhostSprite = sprite;
  }

  private toStampInfo(data: PlacedStamp, portSegmentTypes: ReadonlyMap<string, Record<string, string>>): StampInfo {
    return {
      id: data.id,
      category: data.category,
      transform: data.transform,
      nativeWidth: data.nativeWidth,
      nativeHeight: data.nativeHeight,
      ports: data.ports,
      pageIndex: data.pageIndex,
      linkedPortIds: this.doc.portGroups.find((g) => g.elementId === data.id)?.portIds ?? null,
      definitionId: data.definitionId,
      properties: data.properties,
      color: data.color,
      capacity: this.doc.terminalCapacities.get(data.id) ?? 0,
      autoPlaced: data.autoPlaced,
      routingTargets: data.routingTargets,
      portSegmentTypes: portSegmentTypes.get(data.id) ?? {},
    };
  }

  /** The network type of the segment on each connected port, by stamp id, then port id. The first segment of a port wins. */
  private portSegmentTypes(segments: Iterable<Segment> = Object.values(this.doc.drawingHistory.getState().segments)): Map<string, Record<string, string>> {
    const byStamp = new Map<string, Record<string, string>>();
    for (const segment of segments) {
      for (const end of [segment.endpointA, segment.endpointB]) {
        if (end.kind !== 'port') continue;
        const ports = byStamp.get(end.elementId) ?? {};
        ports[end.portId] ??= segment.networkTypeId;
        byStamp.set(end.elementId, ports);
      }
    }
    return byStamp;
  }

  getSelection(): StampInfo[] {
    const state = this.doc.drawingHistory.getState();
    const portSegmentTypes = this.portSegmentTypes();
    return [...this.doc.selectedIds]
      .map((id) => state.stamps[id])
      .filter((d): d is PlacedStamp => d !== undefined)
      .map((d) => this.toStampInfo(d, portSegmentTypes));
  }

  /** Whether anything (a stamp or an annotation) is currently selected — unlike getSelection(), which only reports stamps (the Properties panel's read model), this covers the full selection for gating UI like the rail's Rotate/Delete actions. */
  hasSelection(): boolean {
    return this.doc.selectedIds.size > 0;
  }

  /** Shared by getSelectedSegmentInfo/getSelectedSegments — recomputes the polyline length live rather than storing it, same "derive, don't cache" stance as the rest of this read-model layer. */
  private toSegmentInfo(segment: Segment): SegmentInfo {
    let lengthPt = 0;
    for (let i = 1; i < segment.geometry.length; i++) lengthPt += distance(segment.geometry[i - 1], segment.geometry[i]);
    const calibration = this.doc.calibration;
    return {
      id: segment.id,
      networkTypeId: segment.networkTypeId,
      shape: segment.shape,
      diameter: segment.diameter,
      width: segment.width,
      height: segment.height,
      material: segment.material,
      lengthPt,
      // measureRealDistance(p1, p2, cal) is hypot(p1, p2) / cal.pageUnitsPerRealUnit, and lengthPt is already that same
      // sum of hypots across the polyline, so dividing the total once is equivalent to summing per-segment conversions.
      lengthMm: calibration ? lengthPt / calibration.pageUnitsPerRealUnit : null,
      solvedCapacity: this.solvedCapacityOf(segment.id),
      ...this.solvedNoSourceField('segment', segment.id),
      ...(this.doc.flowOverlayActive && solvedDirectionInferredOf(this.doc.lastFlowResult, segment.id) ? { solvedDirectionInferred: true as const } : {}),
    };
  }

  /** Looks up a segment's capacity across every network from the last solve — see computeFlow/SegmentInfo.solvedCapacity. */
  private solvedCapacityOf(segmentId: string): number | null {
    if (!this.doc.lastFlowResult) return null;
    for (const result of this.doc.lastFlowResult) {
      if (segmentId in result.segmentCapacity) return result.segmentCapacity[segmentId];
    }
    return null;
  }

  /** Same lookup as solvedCapacityOf, against FlowResult.fittingCapacity instead — see FittingInfo.solvedCapacity. */
  private solvedFittingCapacityOf(fittingId: string): number | null {
    if (!this.doc.lastFlowResult) return null;
    for (const result of this.doc.lastFlowResult) {
      if (fittingId in result.fittingCapacity) return result.fittingCapacity[fittingId];
    }
    return null;
  }

  private solvedNoSourceField(kind: 'segment' | 'fitting', id: string): { solvedNoSource?: SolvedNoSource } {
    const value = solvedNoSourceOf(this.doc.lastFlowResult, kind, id);
    return value ? { solvedNoSource: value } : {};
  }

  /** The Properties panel's read model for a segment selection — null unless exactly one segment (and nothing else) is selected, mirroring getSelection()'s stamps-only counterpart. */
  getSelectedSegmentInfo(): SegmentInfo | null {
    if (this.doc.selectedIds.size !== 1) return null;
    const [id] = this.doc.selectedIds;
    const segment = this.doc.drawingHistory.getState().segments[id];
    return segment ? this.toSegmentInfo(segment) : null;
  }

  /** The Properties panel's read model for a pure multi-segment selection (the segment counterpart of getSelection()'s multi-stamp list) — empty unless every currently selected id is a segment and there are at least two, so a mixed stamp/fitting/segment selection still falls back to the "nothing to show" empty state rather than a half-populated one. */
  getSelectedSegments(): SegmentInfo[] {
    if (this.doc.selectedIds.size < 2) return [];
    const state = this.doc.drawingHistory.getState();
    const segments = [...this.doc.selectedIds].map((id) => state.segments[id]).filter((s): s is Segment => s !== undefined);
    if (segments.length !== this.doc.selectedIds.size) return [];
    return segments.map((segment) => this.toSegmentInfo(segment));
  }

  /** The Properties panel's Shape/Diameter/Width/Height/Material fields for a selected segment — edits just this one segment, unlike setNetworkTypeForSegmentNetwork which retags a whole connected run. These fields are data-only today (see core's Segment doc comment: color/width/pattern for drawing come from the segment's NetworkType instead), so no redraw is needed, just persistence + a refreshed read model. */
  updateSegmentFields(segmentId: string, patch: Partial<Pick<Segment, 'shape' | 'diameter' | 'width' | 'height' | 'material'>>): void {
    const state = this.doc.drawingHistory.getState();
    if (!state.segments[segmentId]) return;
    const tx = new Transaction(this.doc.drawingHistory, 'Edit segment');
    tx.update((s) => ({ ...s, segments: { ...s.segments, [segmentId]: { ...s.segments[segmentId], ...patch } } }));
    tx.commit();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /**
   * The Properties panel's bulk Shape/Diameter/Width/Height/Material edits
   * for a multi-segment selection — applies directly to just the selected
   * segments, same "just these, not their whole runs" stance as
   * updateSegmentFields. Network Type is deliberately not part of this
   * method's patch type — see setNetworkTypeForSegmentsNetworks, which
   * always retags whole connected runs regardless of selection size, because
   * every segment in one physically-connected run must share one type.
   */
  updateSegmentsForSelection(patch: Partial<Pick<Segment, 'shape' | 'diameter' | 'width' | 'height' | 'material'>>): void {
    const state = this.doc.drawingHistory.getState();
    const segmentIds = [...this.doc.selectedIds].filter((id) => state.segments[id]);
    if (segmentIds.length === 0) return;
    const tx = new Transaction(this.doc.drawingHistory, 'Edit segments');
    tx.update((s) => {
      const segments = { ...s.segments };
      for (const id of segmentIds) segments[id] = { ...segments[id], ...patch };
      return { ...s, segments };
    });
    tx.commit();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /** The Properties panel's read model for a fitting selection — null unless exactly one fitting (and nothing else) is selected, mirroring getSelectedSegmentInfo. */
  getSelectedFittingInfo(): FittingInfo | null {
    if (this.doc.selectedIds.size !== 1) return null;
    const [id] = this.doc.selectedIds;
    const fitting = this.doc.drawingHistory.getState().fittings[id];
    if (!fitting) return null;
    return {
      id: fitting.id,
      kind: fitting.kind,
      position: fitting.position,
      solvedCapacity: this.solvedFittingCapacityOf(fitting.id),
      ...this.solvedNoSourceField('fitting', fitting.id),
    };
  }

  /** The Properties panel's Kind dropdown for a selected fitting. Fitting markers don't render differently per kind today (see redrawOverlay), so no redraw is needed, just persistence + a refreshed read model. */
  setFittingKind(fittingId: string, kind: FittingKind): void {
    const state = this.doc.drawingHistory.getState();
    if (!state.fittings[fittingId]) return;
    const tx = new Transaction(this.doc.drawingHistory, 'Change fitting kind');
    tx.update((s) => ({ ...s, fittings: { ...s.fittings, [fittingId]: { ...s.fittings[fittingId], kind } } }));
    tx.commit();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /** Whether removeFitting would merge this fitting's two segments — false for a fitting with any other segment count, or one whose merge would loop back on itself. */
  canRemoveFitting(fittingId: string): boolean {
    if (this.fittingRemovalBlockReason(fittingId) !== null) return false;
    const state = this.doc.drawingHistory.getState();
    return !!state.fittings[fittingId] && mergeSegmentsAtFitting(fittingId, Object.values(state.segments), '') !== null;
  }

  /** Splits a segment into two around a new junction fitting at `breakPoint` (the right-click "Insert fitting here" action), as one undo step, and selects the new fitting. */
  insertFittingOnSegment(segmentId: string, breakPoint: Vec2): void {
    const original = this.doc.drawingHistory.getState().segments[segmentId];
    if (!original) return;
    const fitting: Fitting = { id: `fitting-${this.doc.nextFittingSeq++}`, pageIndex: original.pageIndex, position: breakPoint, kind: 'junction' };
    const { segmentA, segmentB } = splitSegmentAtFitting(original, fitting, breakPoint, {
      segmentA: `segment-${this.doc.nextSegmentSeq++}`,
      segmentB: `segment-${this.doc.nextSegmentSeq++}`,
    });
    const tx = new Transaction(this.doc.drawingHistory, `Insert fitting on segment ${segmentId}`);
    tx.update((s) => {
      const segments = { ...s.segments };
      delete segments[segmentId];
      segments[segmentA.id] = segmentA;
      segments[segmentB.id] = segmentB;
      return { ...s, segments, fittings: { ...s.fittings, [fitting.id]: fitting } };
    });
    tx.commit();
    this.finishFittingEdit(fitting.id);
  }

  /** Deletes a fitting that has exactly two segments and joins those segments into one between their far ends (the reverse of insertFittingOnSegment), as one undo step, and selects the merged segment. Does nothing if canRemoveFitting is false. */
  removeFitting(fittingId: string): void {
    const state = this.doc.drawingHistory.getState();
    if (!state.fittings[fittingId]) return;
    if (this.fittingRemovalBlockReason(fittingId) === 'riser') {
      this.emitter.emit('fittingRemovalRefused', { fittingId, reason: 'riser' });
      return;
    }
    const merge = mergeSegmentsAtFitting(fittingId, Object.values(state.segments), `segment-${this.doc.nextSegmentSeq}`);
    if (!merge) return;
    this.doc.nextSegmentSeq++;
    const tx = new Transaction(this.doc.drawingHistory, `Remove fitting ${fittingId}`);
    tx.update((s) => {
      const segments = { ...s.segments };
      for (const segment of merge.removed) delete segments[segment.id];
      segments[merge.merged.id] = merge.merged;
      const fittings = { ...s.fittings };
      delete fittings[fittingId];
      return { ...s, segments, fittings };
    });
    tx.commit();
    this.finishFittingEdit(merge.merged.id);
  }

  private finishFittingEdit(selectId: string): void {
    this.doc.selectedIds.clear();
    this.doc.selectedIds.add(selectId);
    this.syncDrawingLayer();
    this.markDirty();
    this.redrawOverlay();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /**
   * Retags every segment in the given segment's whole connected network (see
   * core's computeNetworks) with a new network type — segments are physically
   * connected, so changing one segment's type in isolation would leave the
   * rest of the run visually/logically split. The Properties panel's Network
   * Type dropdown for a single selected segment; delegates to the
   * multi-segment version below with a one-element list.
   */
  setNetworkTypeForSegmentNetwork(segmentId: string, networkTypeId: string): void {
    this.setNetworkTypeForSegmentsNetworks([segmentId], networkTypeId);
  }

  /**
   * Same whole-connected-run retag as setNetworkTypeForSegmentNetwork, but
   * seeded from every segment in a multi-segment selection at once (unioned
   * into one undo step) — the Properties panel's Network Type dropdown for a
   * multi-segment selection. Segments in one physically-connected run can
   * never disagree on network type, so this always cascades regardless of
   * how many (or few) of that run's segments the user actually selected —
   * unlike updateSegmentsForSelection's other fields, which apply only to
   * the segments actually selected.
   */
  setNetworkTypeForSegmentsNetworks(segmentIds: string[], networkTypeId: string): void {
    const state = this.doc.drawingHistory.getState();
    const validIds = segmentIds.filter((id) => state.segments[id]);
    if (validIds.length === 0) return;
    // The dropdown offers every library type, not just ones already adopted
    // by this document (see setActiveNetworkType) — adopt it now so its own
    // color/thickness/pattern resolve correctly instead of falling back to
    // DEFAULT_NETWORK_TYPE (see resolveNetworkTypeVisuals).
    this.adoptNetworkTypes([networkTypeId]);
    const targetIds = segmentIdsOfNetworks({ segments: Object.values(state.segments), fittings: Object.values(state.fittings), portGroups: this.doc.portGroups }, validIds);
    const riserIds = riserIdsTouchedBySegments([...targetIds].map((id) => state.segments[id]).filter(Boolean), this.riserMarks);
    if (riserIds.length > 0 && this.riserTypeGuard && !this.riserTypeGuard(riserIds, networkTypeId)) return;
    const tx = new Transaction(this.doc.drawingHistory, 'Change network type');
    tx.update((s) => {
      const segments = { ...s.segments };
      for (const id of targetIds) {
        if (segments[id]) segments[id] = { ...segments[id], networkTypeId };
      }
      return { ...s, segments };
    });
    tx.commit();
    this.syncDrawingLayer();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
    if (riserIds.length > 0) this.emitter.emit('riserTypeChangeRequested', { riserIds, networkTypeId });
  }

  /** Programmatically selects one placed stamp by id and syncs the canvas highlight — the Networks tree's click-to-select-on-canvas action (every other selection path so far originated from a canvas hit-test). No-op if `id` isn't a placed stamp on the shown page. */
  selectStampById(id: string): void {
    const stamp = this.doc.drawingHistory.getState().stamps[id];
    if (!stamp || (stamp.pageIndex ?? 0) !== this.doc.pageIndex) return;
    this.doc.selectedIds = new Set([id]);
    this.emitter.emit('selectionChanged', this.getSelection());
    this.redrawOverlay();
  }

  /** True only while a 'selectionChanged' listener runs for a selection made by a click, drag or key press on the canvas — not for one made through selectStampById (the Networks tree, a Properties link), Undo or a Properties edit. The dock uses it to jump to Properties only for the first kind. */
  isCanvasSelectionChange(): boolean {
    return this.canvasInteraction;
  }

  /** Clears the canvas selection — the Electrical Circuits tree's click-to-select-a-circuit/panel action needs this first, since a Circuit/Panel has no canvas presence of its own to select instead (see the Circuit/Panel API section below). */
  clearSelection(): void {
    if (this.doc.selectedIds.size === 0) return;
    this.doc.selectedIds.clear();
    this.emitter.emit('selectionChanged', this.getSelection());
    this.redrawOverlay();
  }

  /** Every placed stamp, not just the current selection — the Layers panel's "Elements" list. `page`: only the stamps of that page. */
  listStamps(page?: number): StampInfo[] {
    const portSegmentTypes = this.portSegmentTypes();
    const stamps = Object.values(this.doc.drawingHistory.getState().stamps);
    const scoped = page === undefined ? stamps : onPage(stamps, page);
    return scoped.map((d) => this.toStampInfo(d, portSegmentTypes));
  }

  /** The segments, fittings and port groups of the active document. Copies of the arrays. The route dialog reads it for the start check. `page`: only the segments and fittings of that page. */
  getConnectivity(page?: number): ConnectivityView {
    const state = this.doc.drawingHistory.getState();
    const segments = Object.values(state.segments);
    const fittings = Object.values(state.fittings);
    return {
      segments: page === undefined ? segments : onPage(segments, page),
      fittings: page === undefined ? fittings : onPage(fittings, page),
      portGroups: this.doc.portGroups.map((g) => ({ ...g, portIds: [...g.portIds] })),
    };
  }

  /** Sizes the network at a start port with the flow unit and sizing settings of the network type of the segment at that port. Read-only: adopts no type and emits no event. */
  planNetworkSizes(startStampId: string, startPortId: string): NetworkSizePlan {
    const state = this.doc.drawingHistory.getState();
    const segments = Object.values(state.segments);
    const fittings = Object.values(state.fittings);
    const capacities = Object.fromEntries(this.doc.terminalCapacities);
    const elementCategories = Object.fromEntries(Object.values(state.stamps).map((stamp) => [stamp.id, stamp.category]));
    const isStartPort = (point: ConnectionPoint) => point.kind === 'port' && point.elementId === startStampId && point.portId === startPortId;
    const startSegment = segments.find((s) => isStartPort(s.endpointA) || isStartPort(s.endpointB));
    const type = startSegment ? this.doc.networkTypes.find((t) => t.id === startSegment.networkTypeId) ?? getNetworkTypeFromLibrary(startSegment.networkTypeId) : undefined;
    const networkType: Pick<NetworkType, 'id' | 'discipline' | 'flowUnit' | 'sizingMethod'> = type ?? { id: '', discipline: 'other' };
    const sizing = findNetworkSizing(this.doc.networkSizing, startStampId, startPortId);
    const result = sizeNetwork({
      segments,
      fittings,
      portGroups: this.doc.portGroups,
      terminalCapacities: capacities,
      capacityUnitOf: () => networkType.flowUnit ?? null,
      elementCategories,
      startStampId,
      startPortId,
      networkType: { id: networkType.id, discipline: networkType.discipline, flowUnit: networkType.flowUnit, sizingMethod: networkType.sizingMethod },
      sizing,
    });
    return {
      networkTypeId: type?.id ?? null,
      networkTypeName: type?.name ?? null,
      flowUnit: type?.flowUnit ?? null,
      sizingMethod: type?.sizingMethod ?? null,
      sizing: sizing !== undefined ? structuredClone(sizing) : null,
      result,
    };
  }

  /** Writes the network sizes to their segments in one undo step ("Size network"). Millimetres are stored as-is. Skips a size whose segment is missing, and adopts the network types of the sized segments first. */
  applyNetworkSizes(sizes: readonly SizedSegment[]): void {
    const state = this.doc.drawingHistory.getState();
    const valid = sizes.filter((size) => state.segments[size.segmentId] !== undefined);
    if (valid.length === 0) return;
    this.adoptNetworkTypes(valid.map((size) => state.segments[size.segmentId].networkTypeId));
    const tx = new Transaction(this.doc.drawingHistory, 'Size network');
    tx.update((s) => {
      const segments = { ...s.segments };
      for (const size of valid) {
        const segment: Segment = { ...segments[size.segmentId], shape: size.shape };
        if (size.shape === 'round') {
          segment.diameter = size.diameterMm;
          delete segment.width;
          delete segment.height;
        } else {
          segment.width = size.widthMm;
          segment.height = size.heightMm;
          delete segment.diameter;
        }
        segments[size.segmentId] = segment;
      }
      return { ...s, segments };
    });
    tx.commit();
    this.syncDrawingLayer();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /** Derives the current network topology (see core's computeNetworks) resolved against known network types — the Layers panel's "Networks" list. */
  getNetworkSummaries(): NetworkSummary[] {
    const state = this.doc.drawingHistory.getState();
    const segments = Object.values(state.segments);
    const fittings = Object.values(state.fittings);
    const networks = computeNetworks({ segments, fittings, portGroups: this.doc.portGroups });
    const typeById = new Map(this.doc.networkTypes.map((t) => [t.id, t]));
    const segmentById = new Map(segments.map((s) => [s.id, s]));
    return networks.map((network: Network) => {
      const type = typeById.get(network.networkTypeId) ?? DEFAULT_NETWORK_TYPE;
      const elementIds = new Set<string>();
      for (const segmentId of network.segmentIds) {
        const segment = segmentById.get(segmentId);
        if (!segment) continue;
        for (const point of [segment.endpointA, segment.endpointB]) {
          if (point.kind === 'port') elementIds.add(point.elementId);
        }
      }
      return {
        id: network.id,
        networkTypeId: network.networkTypeId,
        networkTypeName: type.name,
        discipline: type.discipline,
        segmentCount: network.segmentIds.length,
        fittingCount: network.fittingIds.length,
        elementIds: [...elementIds],
      };
    });
  }

  // --- Circuit/Panel API (electrical-circuits-model.md Phase D) -----------
  // Circuit/Panel/PanelSection/CircuitType have no presence on the PDF
  // canvas (circuit.ts's own doc comment) — no sprites, no redraw needed.
  // Every mutation still runs through the same undo-tracked drawingHistory
  // as segments/stamps/annotations (document.ts's DrawingState); each just
  // calls notifyCircuitsChanged() instead of syncDrawingLayer(), which
  // fires 'circuitsChanged' (see that event's doc comment for why it's not
  // 'drawingChanged') without paying for a full canvas redraw nothing here
  // needs.

  private notifyCircuitsChanged(): void {
    this.markDirty();
    this.syncLabels();
    if (this.showCircuitLines) this.redrawOverlay();
    this.emitter.emit('circuitsChanged');
  }

  /** The Global Properties definitions and the name language — a stamp label's text reads both, and neither lives in a document. */
  setLabelContext(context: { customPropertyDefs: GlobalPropertyDefs; labelLanguage: 'en' | 'nl' }): void {
    this.labelContext = context;
    this.syncLabels();
  }

  /** The active document's label layout per stamp definition id (label-feature.md §6.2). */
  getStampLabelLayouts(): StampLabelLayouts {
    return this.doc.stampLabelLayouts;
  }

  /** Replaces one stamp definition's label layout — an empty list removes it. Not on the undo stack, same as customStampDefinitions. */
  setStampLabelLayout(definitionId: string, labels: StampLabel[]): void {
    const next = { ...this.doc.stampLabelLayouts };
    if (labels.length > 0) next[definitionId] = labels;
    else delete next[definitionId];
    this.doc.stampLabelLayouts = next;
    this.markDirty();
    this.syncLabels();
    this.emitter.emit('stampLabelLayoutsChanged', next);
  }

  setLabelVisibility(visibility: StampLabelVisibility): void {
    this.labelVisibility = visibility;
    this.syncLabels();
  }

  /** Brings the active document's label layer in line with its stamps, circuits, layouts and the label context. */
  private syncLabels(): void {
    const state = this.doc.drawingHistory.getState();
    const ctx = buildStampPropertyContext({
      customStampDefinitions: this.doc.customStampDefinitions,
      terminalCapacities: Object.fromEntries(this.doc.terminalCapacities),
      circuits: Object.values(state.circuits),
      panels: Object.values(state.panels),
      circuitTypes: this.listCircuitTypes(),
      customPropertyDefs: this.labelContext.customPropertyDefs,
      labelLanguage: this.labelContext.labelLanguage,
    });
    const visibility = this.labelVisibility;
    const layouts = this.doc.stampLabelLayouts;
    syncStampLabels(
      this.doc.labelLayer,
      this.doc.labelNodes,
      onPage(Object.values(state.stamps), this.doc.pageIndex),
      (stamp) => (stamp.definitionId ? layouts[stamp.definitionId] : undefined),
      ctx,
      (stamp, label) => isStampLabelVisible(visibility, stamp.definitionId, label),
    );
  }

  /** Turns the editing-view-only dashed connection lines (terminal → panel, one color per circuit) on or off. Off draws nothing circuit-related. */
  setShowCircuitLines(show: boolean): void {
    if (this.showCircuitLines === show) return;
    this.showCircuitLines = show;
    this.redrawOverlay();
  }

  /** The circuit or panel selected in the Electrical Circuits tree — a circuit or panel has no canvas selection of its own, so the UI reports it here. Only matters while the toggle is on. */
  setCircuitLinesFocus(focus: { circuitId: string | null; panelId: string | null }): void {
    if (this.circuitLinesFocus.circuitId === focus.circuitId && this.circuitLinesFocus.panelId === focus.panelId) return;
    this.circuitLinesFocus = focus;
    if (this.showCircuitLines) this.redrawOverlay();
  }

  /** Dashed lines from each terminal of the targeted circuits to its panel's equipment stamp (or a star between the terminals when the circuit has no panel). Widths and dashes are in screen pixels, so they stay the same size at every zoom. */
  private drawCircuitLines(state: DrawingState): void {
    if (!this.showCircuitLines) return;
    const circuits = Object.values(state.circuits);
    const targets = resolveCircuitLineTargets(circuits, Object.values(state.panels), {
      focusCircuitId: this.circuitLinesFocus.circuitId,
      focusPanelId: this.circuitLinesFocus.panelId,
      selectedStampIds: this.doc.selectedIds,
    });
    const scale = this.world.scale.x;
    const page = this.doc.pageIndex;
    const positionOf = (id: string): Vec2 | undefined => {
      const stamp = state.stamps[id];
      return stamp && (stamp.pageIndex ?? 0) === page ? stamp.transform.position : undefined;
    };
    for (const circuit of targets) {
      if (circuit.id === this.circuitLinesFocus.circuitId) this.drawCircuitHalos(state, circuit, scale);
      const panel = circuit.panelId ? state.panels[circuit.panelId] : undefined;
      const equipment = panel ? state.stamps[panel.equipmentStampId] : undefined;
      if (equipment && (equipment.pageIndex ?? 0) !== page) continue;
      const lines = getCircuitConnectionLines(circuit, panel ? positionOf(panel.equipmentStampId) : undefined, positionOf);
      const color = getCircuitLineColor(circuit.id);
      for (const line of lines) {
        this.strokeDashedPolyline([line.from, line.to], 2 / scale, color, [7 / scale, 4 / scale], this.overlay);
      }
    }
  }

  /** A solid ring around every member terminal of the circuit being worked on, in the circuit's line color — the tree's "show members" (electrical-circuits-model.md E5). A ring, not a canvas selection, because circuit selection and canvas selection are mutually exclusive. */
  private drawCircuitHalos(state: DrawingState, circuit: Circuit, scale: number): void {
    const color = getCircuitLineColor(circuit.id);
    for (const terminalId of circuit.terminalIds) {
      const stamp = state.stamps[terminalId];
      if (!stamp || (stamp.pageIndex ?? 0) !== this.doc.pageIndex) continue;
      const corners = this.stampCornersWorld(stamp);
      const cx = corners.reduce((sum, c) => sum + c.x, 0) / corners.length;
      const cy = corners.reduce((sum, c) => sum + c.y, 0) / corners.length;
      const radius = Math.max(...corners.map((c) => Math.hypot(c.x - cx, c.y - cy))) + 5 / scale;
      this.overlay.circle(cx, cy, radius).stroke({ width: 2.5 / scale, color });
    }
  }

  private withCircuit(circuitId: string, build: (circuit: Circuit) => ReturnType<typeof deleteCircuitCommand>): void {
    const circuit = this.doc.drawingHistory.getState().circuits[circuitId];
    if (!circuit) return;
    this.doc.drawingHistory.execute(build(circuit));
    this.notifyCircuitsChanged();
  }

  private withPanel(panelId: string, build: (panel: Panel) => ReturnType<typeof setPanelNameCommand>): void {
    const panel = this.doc.drawingHistory.getState().panels[panelId];
    if (!panel) return;
    this.doc.drawingHistory.execute(build(panel));
    this.notifyCircuitsChanged();
  }

  /** Every circuit in the active document, unassigned and panel-scoped alike — the Electrical Circuits tree's leaf nodes. Circuit is plain data (no PixiJS resource attached, unlike PlacedStamp/StampInfo), so it's returned as-is rather than through a separate read-model transform. */
  listCircuits(): Circuit[] {
    return Object.values(this.doc.drawingHistory.getState().circuits);
  }

  listPanels(): Panel[] {
    return Object.values(this.doc.drawingHistory.getState().panels);
  }

  listPanelSections(): PanelSection[] {
    return Object.values(this.doc.drawingHistory.getState().panelSections);
  }

  /** Every circuit type known to the active document, library entries resolved against this document's own overrides — same merge as getNetworkTypes' availableNetworkTypes counterpart in PropertiesPanel.tsx. Unlike network types, circuit types have no "adopt on first use" step (circuit.ts's doc comment), so this always returns the full effective set. */
  listCircuitTypes(): CircuitType[] {
    return [
      ...CIRCUIT_TYPE_LIBRARY.map((lib) => this.doc.circuitTypes.find((t) => t.id === lib.id) ?? lib),
      ...this.doc.circuitTypes.filter((t) => !CIRCUIT_TYPE_LIBRARY.some((lib) => lib.id === t.id)),
    ];
  }

  /**
   * Adds a new, empty circuit type to the active document — the Circuit types dialog's New action.
   * Like the network type edits, the circuit type edits below change the document directly and are
   * not undoable (electrical-circuits-model.md E7). The name is made unique.
   */
  createCircuitType(): CircuitType {
    const taken = new Set(this.listCircuitTypes().map((t) => t.name.trim().toLowerCase()));
    let name = 'New circuit type';
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `New circuit type ${n}`;
    const type: CircuitType = { id: `circuit-type-${crypto.randomUUID()}`, name, abbreviation: 'NEW', description: '', units: 'W', defaultCapacity: 0 };
    this.doc.circuitTypes.push(type);
    this.notifyCircuitsChanged();
    return type;
  }

  /** Changes a circuit type's fields. Returns the reason for a refusal, or null on success. A library type that the document has not yet changed is copied into the document first, so the change persists. */
  updateCircuitType(id: string, patch: Partial<Omit<CircuitType, 'id'>>): string | null {
    const current = this.listCircuitTypes().find((t) => t.id === id);
    if (!current) return 'This circuit type no longer exists.';
    const next = { ...current, ...patch };
    const error = validateCircuitTypeFields(next, this.listCircuitTypes().filter((t) => t.id !== id));
    if (error) return error;
    next.name = next.name.trim();
    next.abbreviation = next.abbreviation.trim();
    const index = this.doc.circuitTypes.findIndex((t) => t.id === id);
    if (index >= 0) this.doc.circuitTypes[index] = next;
    else this.doc.circuitTypes.push(next);
    this.notifyCircuitsChanged();
    return null;
  }

  /**
   * Deletes a circuit type the user created. Refuses a library type (it can only be reset) and a type
   * that a circuit or a panel default still uses, so no circuit is left with a type that is gone.
   */
  deleteCircuitType(id: string): 'deleted' | 'library' | 'in-use' | 'unknown' {
    if (getCircuitTypeFromLibrary(id)) return 'library';
    const index = this.doc.circuitTypes.findIndex((t) => t.id === id);
    if (index < 0) return 'unknown';
    const state = this.doc.drawingHistory.getState();
    const usage = getCircuitTypeUsage(id, Object.values(state.circuits), Object.values(state.panels));
    if (usage.circuitCount > 0 || usage.panelCount > 0) return 'in-use';
    this.doc.circuitTypes.splice(index, 1);
    this.notifyCircuitsChanged();
    return 'deleted';
  }

  /** Drops this document's changes to a library circuit type, so it shows the built-in values again. Returns false for a type that is not a changed library type. */
  resetCircuitType(id: string): boolean {
    const index = this.doc.circuitTypes.findIndex((t) => t.id === id);
    if (index < 0 || !getCircuitTypeFromLibrary(id)) return false;
    this.doc.circuitTypes.splice(index, 1);
    this.notifyCircuitsChanged();
    return true;
  }

  // --- Saved schematics (electrical-schematic-templates.md Phase 5b) -------
  // Like the circuit type edits, these change the document directly and are not undoable. A schematic
  // belongs to one panel; listSchematics and exportProject leave out a schematic whose panel no longer
  // exists (a reverted panel can come back through undo, and its schematics come back with it, until the
  // next save drops them).

  /** The active document's schematics whose panel still exists. */
  listSchematics(): Schematic[] {
    return this.liveSchematics(this.doc);
  }

  private liveSchematics(doc: SketchDocument): Schematic[] {
    const panels = doc.drawingHistory.getState().panels;
    return doc.schematics.filter((s) => panels[s.panelId] !== undefined);
  }

  addSchematic(schematic: Schematic): void {
    this.doc.schematics.push(schematic);
    this.notifyCircuitsChanged();
  }

  /** Replaces the schematic that has the same id as `next`. Returns false when there is none. */
  updateSchematic(next: Schematic): boolean {
    const index = this.doc.schematics.findIndex((s) => s.id === next.id);
    if (index < 0) return false;
    this.doc.schematics[index] = next;
    this.notifyCircuitsChanged();
    return true;
  }

  removeSchematic(id: string): boolean {
    const index = this.doc.schematics.findIndex((s) => s.id === id);
    if (index < 0) return false;
    this.doc.schematics.splice(index, 1);
    this.notifyCircuitsChanged();
    return true;
  }

  /** Values of template fields with scope 'project', by field id — shared by every schematic of the active document. */
  getSchematicProjectFields(): Record<string, string> {
    return { ...this.doc.schematicProjectFields };
  }

  /** Stores a shared field value; `undefined` removes it so the field's default applies again. */
  setSchematicProjectField(fieldId: string, value: string | undefined): void {
    if (value === undefined) delete this.doc.schematicProjectFields[fieldId];
    else this.doc.schematicProjectFields[fieldId] = value;
    this.notifyCircuitsChanged();
  }

  /** The Panel already referencing this equipment stamp, if any — Properties panel's "Convert to panel"/"Revert to equipment" gating for a selected Equipment stamp. */
  getPanelForEquipmentStamp(equipmentStampId: string): Panel | undefined {
    return Object.values(this.doc.drawingHistory.getState().panels).find((p) => p.equipmentStampId === equipmentStampId);
  }

  createCircuit(options: { panelId?: string; prefix?: string } = {}): string {
    const id = `circuit-${this.doc.nextCircuitSeq++}`;
    this.doc.drawingHistory.execute(createCircuitCommand(this.listCircuits(), id, options));
    this.notifyCircuitsChanged();
    return id;
  }

  /** Deletes a circuit; its terminals return to "in no circuit". One undo step. Raises a notice that says how many terminals were released — there is no confirm dialog, because Undo restores the circuit. */
  deleteCircuit(circuitId: string): void {
    const state = this.doc.drawingHistory.getState();
    const circuit = state.circuits[circuitId];
    if (!circuit) return;
    const label = getCircuitLabel(circuit, circuit.panelId ? state.panels[circuit.panelId] : undefined);
    const count = circuit.terminalIds.length;
    this.withCircuit(circuitId, (c) => deleteCircuitCommand(c));
    this.emitNotice(
      circuit.isSpare ? `Deleted spare ${label}.` : `Deleted circuit ${label}. ${count} terminal${count === 1 ? '' : 's'} released.`,
      'info',
    );
  }

  /** Returns false on addTerminalToCircuitCommand's invalid preconditions: the terminal already belongs to a different circuit, or the target circuit is a spare. */
  addTerminalToCircuit(circuitId: string, terminalId: string, terminalName?: string): boolean {
    const cmd = addTerminalToCircuitCommand(this.listCircuits(), circuitId, terminalId, terminalName);
    if (!cmd) return false;
    this.doc.drawingHistory.execute(cmd);
    this.notifyCircuitsChanged();
    return true;
  }

  /**
   * Adds a terminal to a circuit, or moves it there if it already belongs to another one (plan
   * Phase E, decision 1) — one undo step either way. Raises a 'notice' for the outcomes a click
   * alone does not make obvious: a move (naming both circuits), a spare target, a stamp that is
   * not a terminal, a terminal already in that circuit. A plain add raises none. Returns what
   * happened so a non-canvas caller (the terminal Properties picker) can react too.
   */
  assignTerminalToCircuit(circuitId: string, terminalId: string): TerminalAssignmentResult {
    const state = this.doc.drawingHistory.getState();
    const terminal = state.stamps[terminalId];
    if (terminal?.category !== 'terminal') {
      this.emitNotice('Only terminals can be added to a circuit.', 'warning');
      return { kind: 'rejected', reason: 'not-a-terminal' };
    }
    const circuits = this.listCircuits();
    const plan = planTerminalAssignment(circuits, terminalId, circuitId);
    const labelOf = (id: string): string => {
      const circuit = state.circuits[id];
      return circuit ? getCircuitLabel(circuit, circuit.panelId ? state.panels[circuit.panelId] : undefined) : id;
    };
    const terminalName = `\u2018${getStampDefinition(terminal.definitionId ?? '', this.doc.customStampDefinitions)?.label ?? 'Terminal'}\u2019`;
    switch (plan.kind) {
      case 'rejected':
        if (plan.reason === 'target-is-spare') this.emitNotice(`${labelOf(circuitId)} is a spare circuit and cannot hold terminals.`, 'warning');
        return plan;
      case 'already-member':
        this.emitNotice(`${terminalName} is already in ${labelOf(circuitId)}.`, 'info');
        return plan;
      case 'move':
        this.emitNotice(`Moved ${terminalName} from ${labelOf(plan.fromCircuitId)} to ${labelOf(circuitId)}.`, 'warning');
        break;
      case 'add':
        break;
    }
    this.doc.drawingHistory.execute(assignTerminalToCircuitCommand(circuits, circuitId, terminalId)!);
    this.notifyCircuitsChanged();
    return plan;
  }

  /**
   * Creates a circuit holding the given terminals (moving any that already belong to another
   * circuit) as a single undo step — the terminal Properties panel's "Create circuit". Returns
   * null, creating nothing, when no id is a placed terminal stamp.
   */
  createCircuitFromTerminals(terminalIds: string[], options: { panelId?: string } = {}): string | null {
    const stamps = this.doc.drawingHistory.getState().stamps;
    const validIds = terminalIds.filter((id) => stamps[id]?.category === 'terminal');
    if (validIds.length === 0) return null;
    const id = `circuit-${this.doc.nextCircuitSeq++}`;
    const tx = new Transaction(this.doc.drawingHistory, `Create circuit ${id} from ${validIds.length} terminal(s)`);
    let state = tx.update((s) => createCircuitCommand(Object.values(s.circuits), id, options).execute(s));
    let moved = 0;
    for (const terminalId of validIds) {
      const circuits = Object.values(state.circuits);
      if (findCircuitForTerminal(circuits, terminalId)) moved++;
      const cmd = assignTerminalToCircuitCommand(circuits, id, terminalId);
      if (cmd) state = tx.update((s) => cmd.execute(s));
    }
    tx.commit();
    const created = state.circuits[id];
    const label = getCircuitLabel(created, options.panelId ? state.panels[options.panelId] : undefined);
    this.emitNotice(`Created circuit ${label} with ${validIds.length} terminal${validIds.length === 1 ? '' : 's'}.`, 'info');
    if (moved > 0) this.emitNotice(`Moved ${moved} terminal${moved === 1 ? '' : 's'} out of ${moved === 1 ? 'its' : 'their'} previous circuit${moved === 1 ? '' : 's'}.`, 'warning');
    this.notifyCircuitsChanged();
    return id;
  }

  /** Starts the Add-to-Circuit tool on one circuit — the user then clicks terminals on the canvas, Escape to finish. No-op for a missing or spare circuit. */
  beginAddTerminalsToCircuit(circuitId: string): void {
    const circuit = this.doc.drawingHistory.getState().circuits[circuitId];
    if (!circuit || circuit.isSpare) return;
    this.circuitToolTargetId = circuitId;
    this.setTool('circuit-add-terminals');
  }

  /** Ends the running circuit sub-tool (Add terminals, Assign panel) and returns to the tool it started from: Circuits mode, or Select. */
  leaveCircuitTool(): void {
    this.setTool(this.circuitToolReturn);
  }

  /** Starts the Assign-Panel tool for one circuit — the user clicks a panel or an equipment stamp, which becomes that circuit's panel. No-op for a missing or spare circuit. */
  beginAssignPanelToCircuit(circuitId: string): void {
    const circuit = this.doc.drawingHistory.getState().circuits[circuitId];
    if (!circuit || circuit.isSpare) return;
    this.circuitToolTargetId = circuitId;
    this.setTool('circuit-assign-panel');
  }

  /**
   * Assigns a circuit to the panel behind a stamp — converting plain equipment to a panel first,
   * as the old app's Select Panel tool did, but as one undo step instead of two. Raises a notice
   * for the outcome (assigned, already on that panel) and a warning for a stamp that cannot be a
   * panel. Ends the running sub-tool after an assignment. Returns whether the circuit changed.
   */
  assignCircuitToPanelStamp(circuitId: string, stampId: string): boolean {
    const state = this.doc.drawingHistory.getState();
    const circuit = state.circuits[circuitId];
    const stamp = state.stamps[stampId];
    if (!circuit || circuit.isSpare) return false;
    if (stamp?.category !== 'equipment') {
      this.emitNotice('Click an equipment stamp or a panel.', 'warning');
      return false;
    }
    const existing = Object.values(state.panels).find((p) => p.equipmentStampId === stampId);
    if (existing && circuit.panelId === existing.id) {
      this.emitNotice(`${getCircuitLabel(circuit, existing)} is already on ${existing.name}.`, 'info');
      return false;
    }
    const tx = new Transaction(this.doc.drawingHistory, `Assign circuit ${circuitId} to a panel`);
    let panel = existing;
    let next = state;
    if (!panel) {
      const id = `panel-${this.doc.nextPanelSeq++}`;
      const name = getStampDefinition(stamp.definitionId ?? '', this.doc.customStampDefinitions)?.label ?? 'Panel';
      const create = createPanelCommand(Object.values(state.panels), id, stampId, name);
      if (!create) return false;
      next = tx.update((s) => create.execute(s));
      panel = next.panels[id];
    }
    const panelId = panel.id;
    next = tx.update((s) => assignCircuitToPanelCommand(Object.values(s.circuits), circuitId, panelId).execute(s));
    tx.commit();
    const assigned = next.circuits[circuitId];
    this.emitNotice(
      `Assigned ${getCircuitLabel(assigned, panel)} to ${panel.name}${existing ? '' : ' (equipment converted to a panel)'}.`,
      'info',
    );
    this.notifyCircuitsChanged();
    this.setTool(this.circuitToolReturn);
    return true;
  }

  /** Takes every given terminal out of whichever circuit holds it, as one undo step. Terminals in no circuit are skipped. Returns how many were removed. */
  removeTerminalsFromCircuits(terminalIds: string[]): number {
    const tx = new Transaction(this.doc.drawingHistory, `Remove ${terminalIds.length} terminal(s) from their circuits`);
    let current = this.doc.drawingHistory.getState();
    let removed = 0;
    for (const terminalId of terminalIds) {
      const owner = findCircuitForTerminal(Object.values(current.circuits), terminalId);
      if (!owner) continue;
      current = tx.update((s) => removeTerminalFromCircuitCommand(s.circuits[owner.id], terminalId).execute(s));
      removed++;
    }
    if (removed === 0) return 0;
    tx.commit();
    this.emitNotice(`Removed ${removed} terminal${removed === 1 ? '' : 's'} from ${removed === 1 ? 'its' : 'their'} circuit${removed === 1 ? '' : 's'}.`, 'info');
    this.notifyCircuitsChanged();
    return removed;
  }

  /** The circuit the Add-to-Circuit or Assign-Panel tool is working on, or null when neither is the active tool — the UI's current circuit while a tool runs. */
  getCircuitToolTarget(): string | null {
    return this.circuitToolTargetId;
  }

  private setCircuitToolHover(hover: CircuitToolHover | null): void {
    const current = this.circuitToolHover;
    if (current?.stampId === hover?.stampId && current?.status === hover?.status) return;
    this.circuitToolHover = hover;
    this.redrawOverlay();
  }

  private emitNotice(message: string, kind: SceneNotice['kind']): void {
    this.emitter.emit('notice', { message, kind });
  }

  removeTerminalFromCircuit(circuitId: string, terminalId: string): void {
    this.withCircuit(circuitId, (c) => removeTerminalFromCircuitCommand(c, terminalId));
  }

  assignCircuitToPanel(circuitId: string, panelId: string): void {
    this.doc.drawingHistory.execute(assignCircuitToPanelCommand(this.listCircuits(), circuitId, panelId));
    this.notifyCircuitsChanged();
  }

  removeCircuitFromPanel(circuitId: string): void {
    this.doc.drawingHistory.execute(removeCircuitFromPanelCommand(this.listCircuits(), circuitId));
    this.notifyCircuitsChanged();
  }

  insertSpareCircuit(scope: CircuitScope, targetNumber: number, prefix?: string): string {
    const id = `circuit-${this.doc.nextCircuitSeq++}`;
    this.doc.drawingHistory.execute(insertSpareCircuitCommand(this.listCircuits(), id, scope, targetNumber, prefix));
    this.notifyCircuitsChanged();
    return id;
  }

  /**
   * Inserts a spare before a circuit (the circuit and every later one in its panel move up by one),
   * or after the last circuit of a panel — see core's getSpareInsertion. One undo step. The spare has
   * no prefix of its own, so it inherits its panel's. Raises a notice that says how many circuits
   * were renumbered. Returns the new circuit id, or null when the target does not exist.
   */
  insertSpareAt(target: { circuitId: string } | { panelId?: string }): string | null {
    const state = this.doc.drawingHistory.getState();
    const insertion = getSpareInsertion(Object.values(state.circuits), target);
    if (!insertion) return null;
    const id = this.insertSpareCircuit(insertion.scope, insertion.targetNumber);
    const created = this.doc.drawingHistory.getState().circuits[id];
    const panel = created.panelId ? state.panels[created.panelId] : undefined;
    const moved = insertion.shiftedCount;
    this.emitNotice(
      `Inserted spare ${getCircuitLabel(created, panel)}.${moved > 0 ? ` ${moved} later circuit${moved === 1 ? '' : 's'} moved up by one.` : ''}`,
      'info',
    );
    return id;
  }

  /**
   * Gives a circuit a new number in its own panel. If another circuit already has that number, the
   * two swap (plan §3) and a notice says so. One undo step. Returns 'invalid' for a number that is
   * not a whole number from 1, 'unchanged' when the circuit already has it.
   */
  renumberCircuit(circuitId: string, targetNumber: number): 'renumbered' | 'swapped' | 'unchanged' | 'invalid' {
    const state = this.doc.drawingHistory.getState();
    const circuit = state.circuits[circuitId];
    if (!circuit || !isValidCircuitNumber(targetNumber)) return 'invalid';
    if (circuit.number === targetNumber) return 'unchanged';
    const occupant = Object.values(state.circuits).find((c) => c.id !== circuitId && c.panelId === circuit.panelId && c.number === targetNumber);
    const panel = circuit.panelId ? state.panels[circuit.panelId] : undefined;
    const previousNumber = circuit.number;
    this.doc.drawingHistory.execute(renumberCircuitCommand(this.listCircuits(), circuitId, targetNumber));
    this.notifyCircuitsChanged();
    if (!occupant) return 'renumbered';
    this.emitNotice(
      `Swapped numbers: circuit ${getCircuitLabel({ ...circuit, number: targetNumber }, panel)} and circuit ${getCircuitLabel({ ...occupant, number: previousNumber }, panel)}.`,
      'warning',
    );
    return 'swapped';
  }

  /** `prefix: undefined` clears the circuit's own override so it inherits its panel's circuitDefaults.prefix (electrical-circuits-model.md Phase C addendum). */
  setCircuitPrefix(circuitId: string, prefix: string | undefined): void {
    this.withCircuit(circuitId, (c) => setCircuitPrefixCommand(c, prefix));
  }

  setCircuitPrefixBulk(circuitIds: string[], prefix: string): void {
    const state = this.doc.drawingHistory.getState();
    const circuits = circuitIds.map((id) => state.circuits[id]).filter((c): c is Circuit => c !== undefined);
    if (circuits.length === 0) return;
    this.doc.drawingHistory.execute(setCircuitPrefixBulkCommand(circuits, prefix));
    this.notifyCircuitsChanged();
  }

  /**
   * The Networks tree's bulk edit: sets a prefix and/or a circuit type on every given circuit as one
   * undo step. Unlike the old app, the type edit goes through the command stack too. Returns how many
   * circuits changed, and raises a notice.
   */
  applyCircuitBulkEdit(circuitIds: string[], edit: { prefix?: string; circuitTypeId?: string }): number {
    const state = this.doc.drawingHistory.getState();
    const circuits = circuitIds.map((id) => state.circuits[id]).filter((c): c is Circuit => c !== undefined);
    if (circuits.length === 0 || (edit.prefix === undefined && edit.circuitTypeId === undefined)) return 0;
    const tx = new Transaction(this.doc.drawingHistory, `Edit ${circuits.length} circuit(s)`);
    if (edit.prefix !== undefined) {
      const prefix = edit.prefix;
      tx.update((s) => setCircuitPrefixBulkCommand(circuits.map((c) => s.circuits[c.id]), prefix).execute(s));
    }
    if (edit.circuitTypeId !== undefined) {
      const typeId = edit.circuitTypeId;
      for (const circuit of circuits) tx.update((s) => setCircuitTypeCommand(s.circuits[circuit.id], typeId).execute(s));
    }
    tx.commit();
    const changed = [edit.prefix !== undefined ? 'prefix' : null, edit.circuitTypeId !== undefined ? 'type' : null].filter(Boolean).join(' and ');
    this.emitNotice(`Updated ${changed} of ${circuits.length} circuit${circuits.length === 1 ? '' : 's'}.`, 'info');
    this.notifyCircuitsChanged();
    return circuits.length;
  }

  setCircuitCustomName(circuitId: string, customName: string | undefined): void {
    this.withCircuit(circuitId, (c) => setCircuitCustomNameCommand(c, customName));
  }

  setCircuitType(circuitId: string, circuitTypeId: string | undefined): void {
    this.withCircuit(circuitId, (c) => setCircuitTypeCommand(c, circuitTypeId));
  }

  setCircuitDevice(circuitId: string, device: Circuit['device']): void {
    this.withCircuit(circuitId, (c) => setCircuitDeviceCommand(c, device));
  }

  setCircuitCable(circuitId: string, cable: Circuit['cable']): void {
    this.withCircuit(circuitId, (c) => setCircuitCableCommand(c, cable));
  }

  /** `concurrencyPercent: undefined` clears the circuit's own override so it inherits its panel's circuitDefaults.concurrencyPercent. */
  setCircuitConcurrency(circuitId: string, concurrencyPercent: number | undefined): void {
    this.withCircuit(circuitId, (c) => setCircuitConcurrencyCommand(c, concurrencyPercent));
  }

  setCircuitPhase(circuitId: string, phase: Circuit['phase']): void {
    this.withCircuit(circuitId, (c) => setCircuitPhaseCommand(c, phase));
  }

  setCircuitSection(circuitId: string, sectionId: string | undefined): void {
    this.withCircuit(circuitId, (c) => setCircuitSectionCommand(c, sectionId));
  }

  /** One custom-property value on a circuit (Circuit.properties, electrical-circuits-model.md §12 open question 7) — same shallow-merge-via-Transaction pattern as setStampProperty. The definitions come from the Global Properties dialog's Circuit tab. */
  setCircuitProperty(circuitId: string, name: string, value: string | number): void {
    if (!this.doc.drawingHistory.getState().circuits[circuitId]) return;
    const tx = new Transaction(this.doc.drawingHistory, `Set circuit ${circuitId} property ${name}`);
    tx.update((state) => {
      const circuit = state.circuits[circuitId];
      if (!circuit) return state;
      return { ...state, circuits: { ...state.circuits, [circuitId]: { ...circuit, properties: { ...circuit.properties, [name]: value } } } };
    });
    tx.commit();
    this.notifyCircuitsChanged();
  }

  /** Converts an existing Equipment-category stamp into a Panel — null if that stamp already backs one (createPanelCommand's invalid precondition), or if `equipmentStampId` isn't actually a placed equipment stamp. */
  convertStampToPanel(equipmentStampId: string, name: string): string | null {
    const stamp = this.doc.drawingHistory.getState().stamps[equipmentStampId];
    if (!stamp || stamp.category !== 'equipment') return null;
    const id = `panel-${this.doc.nextPanelSeq++}`;
    const cmd = createPanelCommand(this.listPanels(), id, equipmentStampId, name);
    if (!cmd) return null;
    this.doc.drawingHistory.execute(cmd);
    this.notifyCircuitsChanged();
    return id;
  }

  /** Reverts a Panel back to a plain Equipment stamp — every member circuit (including spares) returns to the unassigned pool first (deletePanelCommand). */
  revertPanelToEquipment(panelId: string): void {
    const state = this.doc.drawingHistory.getState();
    if (!state.panels[panelId]) return;
    this.doc.drawingHistory.execute(deletePanelCommand(state, panelId));
    this.notifyCircuitsChanged();
  }

  setPanelName(panelId: string, name: string): void {
    this.withPanel(panelId, (p) => setPanelNameCommand(p, name));
  }

  setPanelSortDirection(panelId: string, sortDirection: Panel['sortDirection']): void {
    this.withPanel(panelId, (p) => setPanelSortDirectionCommand(p, sortDirection));
  }

  setPanelMainDevice(panelId: string, mainDevice: Panel['mainDevice']): void {
    this.withPanel(panelId, (p) => setPanelMainDeviceCommand(p, mainDevice));
  }

  setPanelFeederCable(panelId: string, feederCable: Panel['feederCable']): void {
    this.withPanel(panelId, (p) => setPanelFeederCableCommand(p, feederCable));
  }

  /** Whole-object replacement of a panel's circuitDefaults (electrical-circuits-model.md Phase C addendum) — the caller builds the full PanelCircuitDefaults it wants. */
  setPanelCircuitDefaults(panelId: string, circuitDefaults: Panel['circuitDefaults']): void {
    this.withPanel(panelId, (p) => setPanelCircuitDefaultsCommand(p, circuitDefaults));
  }

  addPanelAccessory(panelId: string, kind: string, label?: string): string {
    const id = `panel-accessory-${this.doc.nextPanelAccessorySeq++}`;
    this.withPanel(panelId, (p) => addPanelAccessoryCommand(p, { id, kind, label }));
    return id;
  }

  removePanelAccessory(panelId: string, accessoryId: string): void {
    this.withPanel(panelId, (p) => removePanelAccessoryCommand(p, accessoryId));
  }

  createPanelSection(panelId: string, name: string): string {
    const id = `panel-section-${this.doc.nextPanelSectionSeq++}`;
    const order = this.listPanelSections().filter((s) => s.panelId === panelId).length;
    this.doc.drawingHistory.execute(createPanelSectionCommand(id, panelId, name, order));
    this.notifyCircuitsChanged();
    return id;
  }

  renamePanelSection(sectionId: string, name: string): void {
    const section = this.doc.drawingHistory.getState().panelSections[sectionId];
    if (!section) return;
    this.doc.drawingHistory.execute(renamePanelSectionCommand(section, name));
    this.notifyCircuitsChanged();
  }

  deletePanelSection(sectionId: string): void {
    const state = this.doc.drawingHistory.getState();
    if (!state.panelSections[sectionId]) return;
    this.doc.drawingHistory.execute(deletePanelSectionCommand(state, sectionId));
    this.notifyCircuitsChanged();
  }

  /** The calibration of a page of the active document (default: the page that is shown now), or null when that page is not calibrated. */
  getCalibration(pageIndex = this.doc.pageIndex): Calibration | null {
    return this.doc.calibrations.get(pageIndex) ?? null;
  }

  private calibrationGuard: ((next: Calibration, previous: Calibration | null) => boolean) | null = null;

  /** The guard runs before every scale change of the shown page (picker, calibrate tool). It returns false to hold the change; the caller then applies it later with applyCalibration. */
  setCalibrationGuard(guard: ((next: Calibration, previous: Calibration | null) => boolean) | null): void {
    this.calibrationGuard = guard;
  }

  private riserAttachGuard: ((riserId: string) => string | null) | null = null;

  /** The guard runs before a segment is drawn into a riser ring. It returns a refusal text (the segment is not drawn), or null to allow. */
  setRiserAttachGuard(guard: ((riserId: string) => string | null) | null): void {
    this.riserAttachGuard = guard;
  }

  /** Sets the calibration of the shown page directly (e.g. from a chosen drawing scale), without the two-click calibrate tool. Runs the guard first. Returns false when the guard held the change (nothing changed), true when it was applied. */
  setCalibration(calibration: Calibration): boolean {
    if (this.calibrationGuard && !this.calibrationGuard(calibration, this.getCalibration())) return false;
    this.applyCalibration(calibration);
    return true;
  }

  /** Applies the calibration of the shown page with no guard. */
  applyCalibration(calibration: Calibration): void {
    this.doc.calibration = calibration;
    this.markDirty();
    this.emitter.emit('calibrationSet', calibration);
  }

  /** The calibration of page `pageIndex` of the open document `docId` (any page, shown or not). Null when the document is not open or the page has none. */
  getDocumentCalibration(docId: string, pageIndex: number): Calibration | null {
    const target = this.documents.find((d) => d.id === docId);
    if (!target) return null;
    return target.calibrations.get(pageIndex) ?? null;
  }

  /** The size in pt of page `pageIndex` of the open document `docId`, as displayed. Null when the document is not open, shows another page, or has no backdrop. Does not need a calibration. */
  getDocumentPageSize(docId: string, pageIndex: number): { widthPt: number; heightPt: number } | null {
    const target = this.documents.find((d) => d.id === docId);
    if (!target || target.pageIndex !== pageIndex) return null;
    const sprite = target.backdropSprite;
    if (!sprite) return null;
    return { widthPt: sprite.width, heightPt: sprite.height };
  }

  /** Sets the calibration of page `pageIndex` of the open document `docId` with no guard. Marks that document dirty. When it is the active document and the shown page, also emits 'calibrationSet'. False when the document is not open. */
  setCalibrationIn(docId: string, pageIndex: number, calibration: Calibration): boolean {
    const target = this.documents.find((d) => d.id === docId);
    if (!target) return false;
    target.calibrations.set(pageIndex, calibration);
    this.markDocumentDirty(target);
    if (target === this.doc && pageIndex === this.doc.pageIndex) this.emitter.emit('calibrationSet', calibration);
    return true;
  }

  private snapLinesKey(): string {
    return `${this.doc.id}:${this.doc.pageIndex}`;
  }

  private currentSnapLines(): SnapLines | null {
    return this.snapLines?.key === this.snapLinesKey() ? this.snapLines.lines : null;
  }

  /** Extracts the shown page's straight vector lines (curve pieces and sub-2pt hatch marks dropped) for the calibrate tool to snap to. Cached per document+page. */
  private async loadSnapLines(): Promise<void> {
    const handle = this.doc.pdfHandle;
    const key = this.snapLinesKey();
    if (!handle || this.snapLines?.key === key) return;
    this.snapLines = { key, lines: null };
    try {
      const data = await handle.getVectorPaths(this.doc.pageIndex, { maxSegments: 2_000_000 });
      const lines = new Float64Array(data.segmentCount * 4);
      let count = 0;
      for (let i = 0; i < data.segmentCount; i++) {
        const o = i * 8;
        if ((data.segments[o + 6] & 3) > PATH_KIND.filledEdge) continue; // curve pieces
        if (Math.hypot(data.segments[o + 2] - data.segments[o], data.segments[o + 3] - data.segments[o + 1]) < MIN_SNAP_LINE_LENGTH_PT) continue;
        lines.set(data.segments.subarray(o, o + 4), count * 4);
        count++;
      }
      if (this.snapLines?.key === key) this.snapLines = { key, lines: lines.slice(0, count * 4) };
    } catch (error) {
      console.warn('[render] could not extract PDF lines for calibration snapping.', error);
    }
  }

  getDrawingSummary(): DrawingSummary {
    const state = this.doc.drawingHistory.getState();
    const networks = computeNetworks({
      segments: Object.values(state.segments),
      fittings: Object.values(state.fittings),
      portGroups: this.doc.portGroups,
    });
    const openPorts = new Map<string, number>();
    for (const open of this.openPorts(state)) openPorts.set(open.networkTypeId, (openPorts.get(open.networkTypeId) ?? 0) + 1);
    return {
      segmentCount: Object.keys(state.segments).length,
      fittingCount: Object.keys(state.fittings).length,
      annotationCount: Object.keys(state.annotations).length,
      networkCount: networks.length,
      canUndo: this.doc.drawingHistory.canUndo,
      canRedo: this.doc.drawingHistory.canRedo,
      openPorts: [...openPorts]
        .map(([networkTypeId, count]) => {
          const type = this.doc.networkTypes.find((t) => t.id === networkTypeId) ?? getNetworkTypeFromLibrary(networkTypeId);
          return { networkTypeId, name: type?.name ?? 'Unknown type', color: type?.color ?? DEFAULT_NETWORK_TYPE.color, count };
        })
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    };
  }

  /** Each open port of the drawing (auto-routing.md §5 question 9): a port with a routing target and no segment. */
  private openPorts(state: DrawingState): { world: Vec2; networkTypeId: string }[] {
    const connected = this.portSegmentTypes();
    const stamps = onPage(Object.values(state.stamps), this.doc.pageIndex).map((stamp) => ({ ...stamp, portSegmentTypes: connected.get(stamp.id) }));
    return openPortsOf(stamps).map((open) => ({ world: open.world, networkTypeId: open.networkTypeId }));
  }

  isOpenPortsVisible(): boolean {
    return this.openPortsVisible;
  }

  /** Shows or hides the dots of the open ports (the status bar's "Open ports" check box). The dots are in the overlay only, never in the PDF. */
  setOpenPortsVisible(visible: boolean): void {
    this.openPortsVisible = visible;
    this.redrawOverlay();
    this.emitter.emit('openPortsVisibleChanged', visible);
  }

  undoDrawing(): void {
    const riserBefore = this.riserFittingPositions();
    this.doc.drawingHistory.undo();
    this.drawSegmentTool.onDeactivate(); // a pending chain may start from a fitting or segment the undo just removed
    this.selectedRoomVertices = [];
    this.syncDrawingLayer();
    this.redrawOverlay();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
    this.emitter.emit('roomsChanged');
    // drawingHistory covers circuits/panels/panelSections too (Phase C), so an
    // undo/redo can revert one even though this method has no way to know
    // whether it did — always notify rather than trying to detect it, same
    // as syncDrawingLayer() always running above regardless of what changed.
    this.notifyCircuitsChanged();
    this.emitRiserFittingChanges(riserBefore, 'undo');
  }

  redoDrawing(): void {
    const riserBefore = this.riserFittingPositions();
    this.doc.drawingHistory.redo();
    this.drawSegmentTool.onDeactivate();
    this.selectedRoomVertices = [];
    this.syncDrawingLayer();
    this.redrawOverlay();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
    this.emitter.emit('roomsChanged');
    this.notifyCircuitsChanged();
    this.emitRiserFittingChanges(riserBefore, 'redo');
  }

  /** Every network type known to the active document — the effective library the Stamps tab's Network Types section renders (falls back to the static NETWORK_TYPE_LIBRARY entry for any type never yet picked). */
  getNetworkTypes(): NetworkType[] {
    return this.doc.networkTypes;
  }

  /**
   * Marks `type` as what the next drawn segment gets tagged with (see
   * onDrawSegmentClick). Adds it to the active document's own `networkTypes`
   * list the first time it's picked — `getNetworkSummaries`/`exportProject`
   * both read from that per-document list, not the static library, so a type
   * has to actually be adopted by a document before it can be resolved or
   * saved, same as how a stamp definition isn't "real" until placed. The
   * document keeps its own copy: renameNetworkType/updateNetworkType edit it
   * in place, and `type` can be the shared NETWORK_TYPE_LIBRARY entry.
   */
  setActiveNetworkType(type: NetworkType): void {
    this.adoptTypes([type.id], [type]);
    this.activeNetworkTypeId = type.id;
    this.emitter.emit('networkTypesChanged', this.doc.networkTypes);
    this.emitter.emit('activeNetworkTypeChanged', type.id);
    this.redrawOverlay();
  }

  /** The type that the next drawn segment gets (setActiveNetworkType). */
  getActiveNetworkTypeId(): string {
    return this.activeNetworkTypeId;
  }

  /**
   * The active network type becomes the routing target of `point` when it is an open port (auto-routing.md §5
   * question 6): a segment drawn from that port joins the network that routing wants there, and the next segments of
   * the chain keep the type. A port with a segment already, or without a routing target, changes nothing.
   */
  private activateRoutingTargetOf(point: ConnectionPoint): void {
    if (point.kind !== 'port') return;
    const stamp = this.doc.drawingHistory.getState().stamps[point.elementId];
    const target = stamp ? routingTargetOf(stamp, point.portId) : undefined;
    if (!target || target === this.activeNetworkTypeId || this.portSegmentTypes().get(point.elementId)?.[point.portId] !== undefined) return;
    if (this.adoptTypes([target], []).missing.length > 0) return;
    this.activeNetworkTypeId = target;
    this.emitter.emit('networkTypesChanged', this.doc.networkTypes);
    this.emitter.emit('activeNetworkTypeChanged', target);
  }

  /**
   * Adopts each network type id that the active document does not have yet (auto-routing.md §4.4, R8): the
   * document keeps its own copy when it has the id, else it adopts the entry of `copies` (a copied segment of
   * another document, the copy in a placement rule), else the NETWORK_TYPE_LIBRARY type. Every path that
   * makes a document use a type goes through here, so the type has its own visuals before a segment or a
   * routing target uses it. Emits networkTypesChanged once when it adopted a type. Returns the ids that it
   * cannot find.
   */
  adoptNetworkTypes(ids: Iterable<string>, copies: readonly NetworkType[] = []): string[] {
    const { adopted, missing } = this.adoptTypes(ids, copies);
    if (adopted) this.emitter.emit('networkTypesChanged', this.doc.networkTypes);
    return missing;
  }

  /** adoptNetworkTypes without the event, for a caller that emits it itself. */
  private adoptTypes(ids: Iterable<string>, copies: readonly NetworkType[], target: SketchDocument = this.doc): { adopted: boolean; missing: string[] } {
    let adopted = false;
    const missing: string[] = [];
    for (const id of new Set(ids)) {
      if (target.networkTypes.some((t) => t.id === id)) continue;
      const type = copies.find((t) => t.id === id) ?? getNetworkTypeFromLibrary(id);
      if (!type) {
        missing.push(id);
        continue;
      }
      target.networkTypes.push({ ...type });
      adopted = true;
    }
    return { adopted, missing };
  }

  /** Renames a network type already adopted by the active document (see setActiveNetworkType) — the Networks tree's double-click-to-rename action. No-op if `id` hasn't been picked in this document yet. */
  renameNetworkType(id: string, name: string): void {
    const target = this.doc.networkTypes.find((t) => t.id === id);
    if (!target) return;
    target.name = name;
    this.emitter.emit('networkTypesChanged', this.doc.networkTypes);
  }

  /** Updates a network type's name and/or visuals (color/thickness/pattern/discipline) — the Network Type Editor dialog's Save action. Same direct-mutation, non-undoable style as renameNetworkType. If `id` hasn't been picked in this document yet (editing a library type's swatch before ever placing a segment of it), adopts it first — same "adopt on first touch" pattern as setActiveNetworkType — so the edit actually persists instead of being silently dropped. No-op only if `id` isn't a known library type either. Re-syncs the drawing layer so already-drawn segments of this type update immediately. flowUnit, sizingMethod and flowSense are stored too (undefined removes the field); a patch of only those three does not redraw. A flowSense change rebuilds the flow arrowheads (they follow the flow sense). */
  updateNetworkType(id: string, patch: NetworkTypePatch): void {
    this.adoptTypes([id], []);
    const target = this.doc.networkTypes.find((t) => t.id === id);
    if (!target) return;
    const redraw = applyNetworkTypePatch(target, patch);
    this.emitter.emit('networkTypesChanged', this.doc.networkTypes);
    if (redraw) this.syncDrawingLayer();
    else if ('flowSense' in patch) this.syncFlowLabels();
    this.markDirty();
  }

  /** Clones a network type into a brand-new one named "<name>_copy" — the Network Type Editor dialog's Duplicate action. Adopts `id` first (like updateNetworkType), so a library type the drawing never used can be duplicated. The copy has the effective flow sense of its source (flowSenseOf), because its new id no longer finds the library value. Existing segments keep referencing the original type; nothing re-tags automatically. Returns the new type, or null if `id` is neither adopted nor a known library type. */
  duplicateNetworkType(id: string): NetworkType | null {
    this.adoptTypes([id], []);
    const source = this.doc.networkTypes.find((t) => t.id === id);
    if (!source) return null;
    const copy: NetworkType = { ...source, id: crypto.randomUUID(), name: `${source.name}_copy`, flowSense: flowSenseOf(source) };
    this.doc.networkTypes.push(copy);
    this.emitter.emit('networkTypesChanged', this.doc.networkTypes);
    return copy;
  }

  /** The active document's user-authored elements (Element Editor dialog) — the Stamps tab's palette reads this alongside the fixture-backed STAMP_LIBRARY. */
  getCustomStampDefinitions(): StampDefinition[] {
    return [...this.doc.customStampDefinitions];
  }

  /** Adds a newly-authored element (Element Editor dialog's "Create custom element" flow) to the active document. */
  addCustomStampDefinition(definition: StampDefinition): void {
    this.doc.customStampDefinitions.push(definition);
    this.markDirty();
    this.syncLabels();
    this.emitter.emit('customStampDefinitionsChanged', this.doc.customStampDefinitions);
  }

  /** Applies an edit (rename, re-authored ports/artwork) to an existing custom element — "Edit ports…" from a placed instance's Properties panel. No-op if `id` isn't a custom definition in this document. */
  updateCustomStampDefinition(id: string, patch: Partial<StampDefinition>): void {
    const index = this.doc.customStampDefinitions.findIndex((def) => def.id === id);
    if (index === -1) return;
    this.doc.customStampDefinitions[index] = { ...this.doc.customStampDefinitions[index], ...patch };
    this.markDirty();
    this.syncLabels();
    this.emitter.emit('customStampDefinitionsChanged', this.doc.customStampDefinitions);
  }

  /** Removes a user-authored element from the active document's palette (Stamps tab's delete button). Any already-placed instances keep rendering as-is (their sprite/texture is already loaded) but lose their icon on the next project reload — loadProjectFromJson already tolerates a stamp whose definitionId no longer resolves ("stamp library changed since this project was saved"), so no extra migration is needed here. No-op if `id` isn't a custom definition in this document. */
  removeCustomStampDefinition(id: string): void {
    const index = this.doc.customStampDefinitions.findIndex((def) => def.id === id);
    if (index === -1) return;
    this.doc.customStampDefinitions.splice(index, 1);
    this.markDirty();
    this.syncLabels();
    this.emitter.emit('customStampDefinitionsChanged', this.doc.customStampDefinitions);
  }

  /** Segment ends in the active document that connect to a port that stamps placed from `definitionId` lose when they take `ports` — what applyDefinitionToPlacedStamps would disconnect. */
  countLostPortConnections(definitionId: string, ports: PortSpec[]): number {
    const state = this.doc.drawingHistory.getState();
    const lost = this.removedPortsByStamp(state, definitionId, ports);
    if (lost.size === 0) return 0;
    let count = 0;
    for (const segment of Object.values(state.segments)) {
      for (const end of [segment.endpointA, segment.endpointB]) {
        if (end.kind === 'port' && lost.get(end.elementId)?.has(end.portId)) count++;
      }
    }
    return count;
  }

  /** Per placed stamp of `definitionId`, the port ids (synthetic center port included, see getStampPorts) that `ports` does not keep. */
  private removedPortsByStamp(state: DrawingState, definitionId: string, ports: PortSpec[]): Map<string, Set<string>> {
    const keep = new Set(getStampPorts({ ports } as PlacedStamp).map((port) => port.id));
    const result = new Map<string, Set<string>>();
    for (const stamp of Object.values(state.stamps)) {
      if (stamp.definitionId !== definitionId) continue;
      const removed = getStampPorts(stamp).filter((port) => !keep.has(port.id)).map((port) => port.id);
      if (removed.length > 0) result.set(stamp.id, new Set(removed));
    }
    return result;
  }

  /** Moves every segment end that sits on a lost port (see removedPortsByStamp) onto a new junction fitting at the same point. */
  private detachLostPortEnds(s: DrawingState, removed: Map<string, Set<string>>): Pick<DrawingState, 'segments' | 'fittings'> {
    if (removed.size === 0) return { segments: s.segments, fittings: s.fittings };
    const segments = { ...s.segments };
    const fittings = { ...s.fittings };
    for (const segment of Object.values(s.segments)) {
      const detach = (end: ConnectionPoint, at: Vec2 | undefined): ConnectionPoint => {
        if (end.kind !== 'port' || !removed.get(end.elementId)?.has(end.portId) || !at) return end;
        const fitting: Fitting = { id: `fitting-${this.doc.nextFittingSeq++}`, pageIndex: segment.pageIndex, position: at, kind: 'junction' };
        fittings[fitting.id] = fitting;
        return { kind: 'fitting', fittingId: fitting.id };
      };
      const endpointA = detach(segment.endpointA, segment.geometry[0]);
      const endpointB = detach(segment.endpointB, segment.geometry[segment.geometry.length - 1]);
      if (endpointA !== segment.endpointA || endpointB !== segment.endpointB) segments[segment.id] = { ...segment, endpointA, endpointB };
    }
    return { segments, fittings };
  }

  /** Drops lost ports from the instance port groups, then adds the definition's authoring-time groups to each stamp in `stampIds` that lacks them. */
  private syncPortGroups(removed: Map<string, Set<string>>, stampIds: string[], definition: StampDefinition): void {
    for (const group of this.doc.portGroups) {
      const gone = removed.get(group.elementId);
      if (gone) group.portIds = group.portIds.filter((portId) => !gone.has(portId));
    }
    for (let i = this.doc.portGroups.length - 1; i >= 0; i--) {
      if (this.doc.portGroups[i].portIds.length < 2) this.doc.portGroups.splice(i, 1);
    }
    for (const id of stampIds) {
      for (const portIds of definition.definitionPortGroups ?? []) {
        const exists = this.doc.portGroups.some((g) => g.elementId === id && g.portIds.length === portIds.length && portIds.every((p) => g.portIds.includes(p)));
        if (!exists) this.doc.portGroups.push({ elementId: id, portIds: [...portIds] });
      }
    }
  }

  /**
   * Brings every stamp placed from `definition` in the active document in line
   * with it after an Element Editor save or a revert to the library: ports,
   * native size and the ends of connected segments, as one undo step. A
   * segment end on a port that the definition no longer has moves to a new
   * junction fitting at the same point. The artwork follows separately
   * (setDefinitionArtwork), because the UI loads it asynchronously.
   */
  applyDefinitionToPlacedStamps(definition: StampDefinition): void {
    const state = this.doc.drawingHistory.getState();
    const stampIds = Object.values(state.stamps)
      .filter((stamp) => stamp.definitionId === definition.id)
      .map((stamp) => stamp.id);
    if (stampIds.length === 0) return;
    const removed = this.removedPortsByStamp(state, definition.id, definition.ports);
    const tx = new Transaction(this.doc.drawingHistory, `Update ${definition.label} stamps`);
    tx.update((s) => {
      const stamps = { ...s.stamps };
      for (const id of stampIds) {
        stamps[id] = this.withPortsRoutingTargets({ ...stamps[id], ports: definition.ports.map((port) => ({ ...port })), nativeWidth: definition.nativeWidth, nativeHeight: definition.nativeHeight });
      }
      const { segments, fittings } = this.detachLostPortEnds(s, removed);
      return this.applyConnectivityCascade({ ...s, stamps, segments, fittings }, this.stampPortConnectionPoints(stampIds, stamps));
    });
    tx.commit();
    this.syncPortGroups(removed, stampIds, definition);
    this.syncDrawingLayer();
    this.recomputeFlow();
    this.redrawOverlay();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /**
   * The stamp with routing targets only for the ports that it has now (auto-routing.md §2): an entry moves by
   * `remap` (old port id -> new port id, see planPortReplacement), and an entry of a port that the stamp lost goes.
   */
  private withPortsRoutingTargets(stamp: PlacedStamp, remap?: ReadonlyMap<string, string>): PlacedStamp {
    if (!stamp.routingTargets) return stamp;
    const { routingTargets, ...rest } = stamp;
    const next = remapRoutingTargets(routingTargets, new Set(getStampPorts(stamp).map((port) => port.id)), remap);
    return next ? { ...rest, routingTargets: next } : rest;
  }

  /**
   * How each of `stampIds` carries its ports over to `definition`. A stamp with the same number
   * of ports gets an old-id -> new-id map by port location (`remaps`). Any other stamp keeps the
   * ports whose ids the definition also has, and `removed` lists the rest, like removedPortsByStamp.
   */
  private planPortReplacement(
    state: DrawingState,
    stampIds: string[],
    definition: StampDefinition,
  ): { remaps: Map<string, Map<string, string>>; removed: Map<string, Set<string>> } {
    const newPorts = getStampPorts({ ports: definition.ports } as PlacedStamp);
    const keep = new Set(newPorts.map((port) => port.id));
    const remaps = new Map<string, Map<string, string>>();
    const removed = new Map<string, Set<string>>();
    for (const id of stampIds) {
      const oldPorts = getStampPorts(state.stamps[id]);
      const remap = matchPortsByLocation(oldPorts, newPorts);
      if (remap) {
        remaps.set(id, remap);
        continue;
      }
      const lost = oldPorts.filter((port) => !keep.has(port.id)).map((port) => port.id);
      if (lost.length > 0) removed.set(id, new Set(lost));
    }
    return { remaps, removed };
  }

  /** Re-points every segment end on a stamp port through that stamp's old-id -> new-id map, reading all ends from the original ids so swapped ids stay correct. */
  private remapPortEnds(segments: DrawingState['segments'], remaps: Map<string, Map<string, string>>): DrawingState['segments'] {
    if (remaps.size === 0) return segments;
    const result = { ...segments };
    for (const segment of Object.values(segments)) {
      const remap = (end: ConnectionPoint): ConnectionPoint => {
        if (end.kind !== 'port') return end;
        const next = remaps.get(end.elementId)?.get(end.portId);
        return next && next !== end.portId ? { ...end, portId: next } : end;
      };
      const endpointA = remap(segment.endpointA);
      const endpointB = remap(segment.endpointB);
      if (endpointA !== segment.endpointA || endpointB !== segment.endpointB) result[segment.id] = { ...segment, endpointA, endpointB };
    }
    return result;
  }

  /** How many selected stamps back a Panel (see convertStampToPanel) that a replacement with `definition` would orphan — a Panel needs an equipment stamp, so only a non-equipment definition does that. */
  countPanelStampsBlockingReplace(definition: StampDefinition): number {
    if (definition.category === 'equipment') return 0;
    return [...this.doc.selectedIds].filter((id) => this.getPanelForEquipmentStamp(id)).length;
  }

  /** What replacing the selected stamps with `definition` would break: how many have a different port count, and how many segment ends sit on ports they would lose. The UI warns on a non-zero `stamps`. */
  getReplacePortMismatch(definition: StampDefinition): { stamps: number; connectedEnds: number } {
    const state = this.doc.drawingHistory.getState();
    const stampIds = [...this.doc.selectedIds].filter((id) => state.stamps[id]);
    const { remaps, removed } = this.planPortReplacement(state, stampIds, definition);
    let connectedEnds = 0;
    for (const segment of Object.values(state.segments)) {
      for (const end of [segment.endpointA, segment.endpointB]) {
        if (end.kind === 'port' && removed.get(end.elementId)?.has(end.portId)) connectedEnds++;
      }
    }
    return { stamps: stampIds.length - remaps.size, connectedEnds };
  }

  /**
   * Swaps the selected placed stamps over to `definition` — as one undo step, keeping each
   * stamp's position, rotation, scale, color, properties and capacity. Ports, native size and
   * category follow the new definition. Connected segment ends follow the ports by location when
   * the port count matches (see planPortReplacement); otherwise an end on a port the new
   * definition lacks moves to a junction fitting (see detachLostPortEnds). `bitmap` is the new art, loaded by the UI.
   */
  replaceSelectedStamps(definition: StampDefinition, bitmap: ImageBitmap): void {
    const state = this.doc.drawingHistory.getState();
    const stampIds = [...this.doc.selectedIds].filter((id) => state.stamps[id]);
    if (stampIds.length === 0 || this.countPanelStampsBlockingReplace(definition) > 0) return;
    if (!this.doc.customStampDefinitions.some((d) => d.id === definition.id) && definition.source === 'user') this.addCustomStampDefinition(definition);
    const { remaps, removed } = this.planPortReplacement(state, stampIds, definition);
    const texture = textureFromImageBitmap(bitmap);
    for (const id of stampIds) {
      const entry = this.doc.stamps.get(id);
      if (!entry) continue;
      entry.texturesByDefinition ??= new Map();
      entry.texturesByDefinition.set(state.stamps[id].definitionId ?? '', entry.baseTexture);
      entry.texturesByDefinition.set(definition.id, texture);
      entry.baseTexture = texture;
    }
    const tx = new Transaction(this.doc.drawingHistory, `Replace stamp with ${definition.label}`);
    tx.update((s) => {
      const stamps = { ...s.stamps };
      for (const id of stampIds) {
        stamps[id] = markAutoPlacedMoved(
          this.withPortsRoutingTargets(
            {
              ...stamps[id],
              category: definition.category,
              definitionId: definition.id,
              ports: definition.ports.map((port) => ({ ...port })),
              nativeWidth: definition.nativeWidth,
              nativeHeight: definition.nativeHeight,
            },
            remaps.get(id),
          ),
        );
      }
      const detached = this.detachLostPortEnds(s, removed);
      const segments = this.remapPortEnds(detached.segments, remaps);
      return this.applyConnectivityCascade({ ...s, stamps, segments, fittings: detached.fittings }, this.stampPortConnectionPoints(stampIds, stamps));
    });
    tx.commit();
    for (const group of this.doc.portGroups) {
      const remap = remaps.get(group.elementId);
      if (remap) group.portIds = group.portIds.map((portId) => remap.get(portId) ?? portId);
    }
    this.syncPortGroups(removed, stampIds, definition);
    this.syncDrawingLayer();
    this.syncLabels();
    this.recomputeFlow();
    this.redrawOverlay();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /** Swaps the art of every stamp placed from `definitionId` in the active document — the artwork half of applyDefinitionToPlacedStamps. */
  setDefinitionArtwork(definitionId: string, bitmap: ImageBitmap): void {
    const state = this.doc.drawingHistory.getState();
    let texture: Texture | null = null;
    for (const [id, entry] of this.doc.stamps) {
      const data = state.stamps[id];
      if (data?.definitionId !== definitionId) continue;
      texture ??= textureFromImageBitmap(bitmap);
      entry.baseTexture = texture;
      entry.sprite.texture = texture;
      entry.texturesByDefinition?.set(definitionId, texture);
    }
    if (!texture) return;
    this.syncDrawingLayer();
  }

  /** Current segment-endpoint snap radius, screen px at zoom 1 — see onDrawSegmentClick. */
  getSnapRadius(): number {
    return this.snapRadiusScreenPx;
  }

  /** Sets the segment-endpoint snap radius (Settings dialog) — screen px, applied zoom-independently at draw time. */
  setSnapRadius(px: number): void {
    this.snapRadiusScreenPx = px;
  }

  /** Current segment-drawing angle-snap increment, in degrees — see dragSnap.ts's resolveSnappedPoint. */
  getAngleSnapDegrees(): number {
    return this.angleSnapDegrees;
  }

  /** Sets the segment-drawing angle-snap increment (Settings dialog). */
  setAngleSnapDegrees(degrees: number): void {
    this.angleSnapDegrees = degrees;
  }

  /**
   * Shows translucent sprites where auto-placement would put stamps, and hides the placed stamps in
   * `replaceIds` (the stamps a re-run replaces). Replaces an earlier preview. Nothing is added to the drawing.
   */
  showAutoPlacePreview(groups: readonly AutoPlaceGroup[], replaceIds: readonly string[] = []): void {
    this.clearAutoPlacePreview();
    for (const id of replaceIds) {
      const sprite = this.doc.stamps.get(id)?.sprite;
      if (!sprite || !sprite.visible) continue;
      sprite.visible = false;
      this.autoPlacePreviewHidden.push(sprite);
    }
    for (const group of groups) {
      if (group.stamps.length === 0) continue;
      const texture = textureFromImageBitmap(group.bitmap);
      this.autoPlacePreviewTextures.push(texture);
      const baseScale = computeStampBaseScale((texture.width * 72) / STAMP_SOURCE_DPI, (texture.height * 72) / STAMP_SOURCE_DPI, texture);
      const scale = group.appearanceDefault?.scale ?? 1;
      for (const planned of group.stamps) {
        const sprite = new Sprite(texture);
        sprite.anchor.set(0.5);
        sprite.alpha = STAMP_GHOST_ALPHA;
        sprite.eventMode = 'none';
        applyTransformToSprite(sprite, { position: planned.position, rotationDegrees: planned.rotationDegrees, scale: { x: scale, y: scale } }, baseScale);
        this.autoPlacePreviewLayer.addChild(sprite);
      }
    }
  }

  /** Removes the auto-placement preview. */
  clearAutoPlacePreview(): void {
    for (const sprite of this.autoPlacePreviewHidden) if (!sprite.destroyed) sprite.visible = true;
    this.autoPlacePreviewHidden = [];
    for (const child of this.autoPlacePreviewLayer.removeChildren()) child.destroy();
    for (const texture of this.autoPlacePreviewTextures) texture.destroy();
    this.autoPlacePreviewTextures = [];
  }

  /** Replaces the route markers on the overlay. A marker is not an edit, so this never marks the document dirty. */
  setRouteMarkers(markers: readonly RouteMarker[]): void {
    this.routeMarkers = markers.map((m) => ({ world: { x: m.world.x, y: m.world.y }, kind: m.kind }));
    this.redrawOverlay();
  }

  /** Removes the route markers from the overlay. A marker is not an edit, so this never marks the document dirty. */
  clearRouteMarkers(): void {
    if (this.routeMarkers.length === 0) return;
    this.routeMarkers = [];
    this.redrawOverlay();
  }

  /** Replaces the riser marks of the active document. A mark is not an edit, so this never marks the document dirty. */
  setRiserMarks(marks: ReadonlyMap<string, RiserMark>): void {
    const keysChanged = !sameKeys(this.riserMarks, marks);
    this.riserMarks = new Map(marks);
    this.redrawOverlay();
    if (keysChanged || this.riserFlowInputs.size > 0) this.recomputeFlow();
  }

  getRiserMarks(): ReadonlyMap<string, RiserMark> {
    return this.riserMarks;
  }

  /** Replaces the riser flow numbers of the active document (fitting id to role and demand beyond). The numbers are not an edit, so this never marks the document dirty. A riser fitting is a flow boundary only when it has an entry here. */
  setRiserFlowInputs(inputs: Readonly<Record<string, RiserFlowInput>>): void {
    this.riserFlowInputs = new Map(Object.entries(inputs));
    this.recomputeFlow();
  }

  /** Replaces the free riser anchors of the shown page. A ring is not an edit, so this never marks the document dirty. */
  setRiserAnchors(anchors: ReadonlyArray<RiserAnchor>): void {
    this.riserAnchors = [...anchors];
    if (this.selectedRiserAnchorId !== null && !this.riserAnchors.some((anchor) => anchor.riserId === this.selectedRiserAnchorId)) this.selectedRiserAnchorId = null;
    this.riserAnchorRefusal = null;
    this.redrawOverlay();
  }

  getRiserAnchors(): readonly RiserAnchor[] {
    return this.riserAnchors;
  }

  /**
   * The riser anchors whose network type has a segment on the shown page. While the Segment tool is active,
   * the active network type also counts (D-B-159): its ring shows on a page with no segment of that type yet.
   */
  getVisibleRiserAnchors(): RiserAnchor[] {
    if (this.riserAnchors.length === 0) return [];
    const state = this.doc.drawingHistory.getState();
    const alsoType = this.tool === 'draw-segment' ? this.activeNetworkTypeId : null;
    return visibleRiserAnchors(this.riserAnchors, onPage(Object.values(state.segments), this.doc.pageIndex), alsoType);
  }

  /** The visible riser ring under the point (inside the ring disk plus 4 screen px), or null. */
  hitRiserAnchor(world: Vec2): RiserAnchor | null {
    const hitRadius = FITTING_MARKER_RADIUS_WORLD + 8 / this.world.scale.x + 4 / this.world.scale.x;
    return anchorAtPoint(world, this.getVisibleRiserAnchors(), hitRadius);
  }

  /** Opens the ring menu for one visible ring: clears the shape selection and selects the ring. */
  private openRiserAnchorMenu(screen: Vec2, ring: RiserAnchor): void {
    if (this.doc.selectedIds.size > 0) {
      this.doc.selectedIds.clear();
      this.emitter.emit('selectionChanged', this.getSelection());
      this.syncDrawingLayer();
    }
    this.selectRiserAnchor(ring.riserId);
    this.emitter.emit('canvasContextMenuRequested', screen, { riserAnchor: { riserId: ring.riserId, label: ring.label, anchorPt: { x: ring.anchorPt.x, y: ring.anchorPt.y } } });
  }

  /** Selects one visible ring (riserId) or clears the ring selection (null). Idempotent; redraws the overlay only on change. */
  selectRiserAnchor(riserId: string | null): void {
    if (this.selectedRiserAnchorId === riserId) return;
    this.selectedRiserAnchorId = riserId;
    this.redrawOverlay();
  }

  getSelectedRiserAnchorId(): string | null {
    return this.selectedRiserAnchorId;
  }

  /** The id of the fitting at the ring when one exists on the shown page, else the id the next new fitting gets. */
  riserAnchorFittingId(anchor: RiserAnchor): string {
    const state = this.doc.drawingHistory.getState();
    const existing = onPage(Object.values(state.fittings), this.doc.pageIndex).find((fitting) => Math.hypot(fitting.position.x - anchor.anchorPt.x, fitting.position.y - anchor.anchorPt.y) <= FITTING_ON_RING_PT);
    return existing ? existing.id : `fitting-${this.doc.nextFittingSeq}`;
  }

  /** Turns the ring into a riser fitting (created when none exists there) and arms draw-segment from it. Returns the fitting id. */
  drawFromRiserAnchor(anchor: RiserAnchor, fittingId?: string): string {
    const id = fittingId ?? this.riserAnchorFittingId(anchor);
    if (!this.doc.drawingHistory.getState().fittings[id]) {
      if (fittingId === undefined) {
        this.doc.nextFittingSeq++;
      } else {
        const seq = /^fitting-(\d+)$/.exec(fittingId);
        if (seq) this.doc.nextFittingSeq = Math.max(this.doc.nextFittingSeq, Number(seq[1]) + 1);
      }
      const fitting: Fitting = { id, pageIndex: this.doc.pageIndex, position: { x: anchor.anchorPt.x, y: anchor.anchorPt.y }, kind: 'junction' };
      this.doc.drawingHistory.execute(createFittingCommand(fitting));
    }
    this.riserMarks = new Map(this.riserMarks).set(id, {
      riserId: anchor.riserId,
      name: anchor.label,
      networkTypeId: anchor.networkTypeId,
      anchorPt: { x: anchor.anchorPt.x, y: anchor.anchorPt.y },
    });
    this.selectedRiserAnchorId = null;
    this.syncDrawingLayer();
    this.markDirty();
    this.armSegmentStartFromTarget({ kind: 'fitting', fittingId: id }, { x: anchor.anchorPt.x, y: anchor.anchorPt.y });
    return id;
  }

  private setRiserAnchorRefusal(refusal: { riserId: string; text: string } | null): void {
    if (refusal?.riserId === this.riserAnchorRefusal?.riserId && refusal?.text === this.riserAnchorRefusal?.text) return;
    this.riserAnchorRefusal = refusal;
    this.redrawOverlay();
  }

  /** Sets the guard that a network type change asks when it touches a riser. Return false to refuse the change. Null removes the guard. */
  setRiserTypeGuard(guard: ((riserIds: string[], networkTypeId: string) => boolean) | null): void {
    this.riserTypeGuard = guard;
  }

  /** Why a fitting cannot be removed: 'riser' for a marked fitting, null otherwise. */
  fittingRemovalBlockReason(fittingId: string): 'riser' | null {
    return this.riserMarks.has(fittingId) ? 'riser' : null;
  }

  /** Moves a fitting of the active document to `to` as one undo step ('Move riser fitting'). Its attached segments follow (moveFittingInState). False when the fitting is not found. Emits 'riserFittingMoved' for a marked fitting unless opts.source is 'riser-sync'. */
  moveFittingTo(fittingId: string, to: Vec2, opts?: { source: 'riser-sync' }): boolean {
    const state = this.doc.drawingHistory.getState();
    const from = state.fittings[fittingId]?.position;
    const moved = from ? moveFittingInState(state, fittingId, to, this.doc.portGroups) : null;
    if (!from || !moved) return false;
    if (moved === state) return true;
    const tx = new Transaction(this.doc.drawingHistory, 'Move riser fitting');
    tx.update(() => moved);
    tx.commit();
    this.syncDrawingLayer();
    this.redrawOverlay();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
    if (this.riserMarks.has(fittingId) && opts?.source !== 'riser-sync') {
      this.emitter.emit('riserFittingMoved', { fittingId, from, to: { x: to.x, y: to.y } });
    }
    return true;
  }

  /** Moves a fitting of the active document as a remote edit: no undo entry, no event. Marks the document dirty (D-B-21 A). False when the fitting is not found. */
  applyRemoteFittingMove(fittingId: string, to: Vec2): boolean {
    return this.applyRemoteFittingMoveIn(this.activeId, fittingId, to);
  }

  /** The remote edit of applyRemoteFittingMove for any open document, by runtime id (SketchDocument.id). Uses that document's own portGroups. For a non-active document no sync and no redraw run. */
  applyRemoteFittingMoveIn(docId: string, fittingId: string, to: Vec2): boolean {
    const target = this.documents.find((d) => d.id === docId);
    if (!target) return false;
    const state = target.drawingHistory.getState();
    const moved = moveFittingInState(state, fittingId, to, target.portGroups);
    if (!moved) return false;
    if (moved === state) return true;
    target.drawingHistory.setLiveState(moved);
    this.markDocumentDirty(target);
    if (target !== this.doc) return true;
    this.syncDrawingLayer();
    this.redrawOverlay();
    this.emitter.emit('selectionChanged', this.getSelection());
    return true;
  }

  /** Remote retag of the run at a fitting of any open document, by runtime id (SketchDocument.id). Adopts `networkType` into that document first (the document keeps its own copy if it has the id). No undo entry, no 'riserTypeChangeRequested'. Marks the document dirty. For a non-active document no sync and no redraw run. False when the document or the fitting is not found. */
  applyRemoteRetagIn(docId: string, fittingId: string, networkType: NetworkType): boolean {
    const target = this.documents.find((d) => d.id === docId);
    if (!target) return false;
    const state = target.drawingHistory.getState();
    const next = retagRunInState(state, fittingId, networkType.id, target.portGroups);
    if (!next) return false;
    const { adopted } = this.adoptTypes([networkType.id], [networkType], target);
    if (adopted && target === this.doc) this.emitter.emit('networkTypesChanged', target.networkTypes);
    if (next === state) {
      if (adopted) this.markDocumentDirty(target);
      if (adopted && target === this.doc) {
        this.syncDrawingLayer();
        this.redrawOverlay();
      }
      return true;
    }
    target.drawingHistory.setLiveState(next);
    this.markDocumentDirty(target);
    if (target !== this.doc) return true;
    this.syncDrawingLayer();
    this.redrawOverlay();
    this.emitter.emit('selectionChanged', this.getSelection());
    return true;
  }

  /** The marked fittings of the active document on the shown page that are more than `tolerancePt` away from their mark anchor. */
  riserConflicts(tolerancePt: number): RiserConflict[] {
    return riserConflictsIn(this.doc.drawingHistory.getState(), this.riserMarks, this.doc.pageIndex, tolerancePt);
  }

  /** Position, segment count and segment network types of one fitting of the active document. Null when the fitting does not exist. */
  getFittingContext(fittingId: string): FittingContext | null {
    return fittingContextIn(this.doc.drawingHistory.getState(), fittingId);
  }

  /** The size of the shown page in pt, as displayed (the backdrop sprite). Null without a backdrop. */
  getDisplayedPageSize(): { widthPt: number; heightPt: number } | null {
    const sprite = this.doc.backdropSprite;
    if (!sprite) return null;
    return { widthPt: sprite.width, heightPt: sprite.height };
  }

  /** The size in pt and the scale of page `pageIndex` of the open document `docId`, as displayed. Null when the document is not open, when it shows another page (only the shown page has a backdrop), when it has no backdrop, or when that page has no calibration with pageUnitsPerRealUnit > 0. */
  getDocumentPageFrame(docId: string, pageIndex: number): { widthPt: number; heightPt: number; pageUnitsPerRealUnit: number } | null {
    const target = this.documents.find((d) => d.id === docId);
    if (!target || target.pageIndex !== pageIndex) return null;
    const sprite = target.backdropSprite;
    if (!sprite) return null;
    const pageUnitsPerRealUnit = target.calibrations.get(pageIndex)?.pageUnitsPerRealUnit ?? 0;
    if (!(pageUnitsPerRealUnit > 0)) return null;
    return { widthPt: sprite.width, heightPt: sprite.height, pageUnitsPerRealUnit };
  }

  /** The position of each marked fitting on the active document. A fitting that does not exist maps to null. */
  private riserFittingPositions(): Map<string, Vec2 | null> {
    const state = this.doc.drawingHistory.getState();
    const positions = new Map<string, Vec2 | null>();
    for (const fittingId of this.riserMarks.keys()) positions.set(fittingId, state.fittings[fittingId]?.position ?? null);
    return positions;
  }

  private emitRiserFittingChanges(before: Map<string, Vec2 | null>, cause: 'undo' | 'redo'): void {
    const after = this.riserFittingPositions();
    for (const [fittingId, from] of before) {
      const to = after.get(fittingId) ?? null;
      if (from?.x === to?.x && from?.y === to?.y) continue;
      if (cause === 'undo' && to === null) {
        const mark = this.riserMarks.get(fittingId);
        // Redo must join the riser again, so the mark is kept for it.
        if (mark) this.undoneRiserMarks.record(this.doc.id, fittingId, mark);
      }
      this.emitter.emit('riserFittingChanged', { fittingId, from, to, cause });
    }
    if (cause === 'redo') {
      for (const { fittingId, mark } of this.undoneRiserMarks.takeRestored(this.doc.id, this.doc.drawingHistory.getState())) {
        this.emitter.emit('riserAttachRequested', { riserId: mark.riserId, fittingId, segmentId: null, anchorPt: { x: mark.anchorPt.x, y: mark.anchorPt.y } });
      }
    }
  }

  /** Plans a route from a start port. Read-only: the drawing, the history and the document counters stay unchanged. The target ports are found without the old routed run, so a re-run keeps its targets. */
  planRoute(request: RouteRequest): RoutePlanView {
    const state = this.doc.drawingHistory.getState();
    const pageIndex = this.doc.pageIndex;
    const segments = onPage(Object.values(state.segments), pageIndex);
    const fittings = onPage(Object.values(state.fittings), pageIndex);
    const removal = routedRunOf({ segments, fittings }, request.startStampId, request.startPortId);
    const removedSegmentIds = new Set(removal.segmentIds);
    const reducedSegments = segments.filter((segment) => !removedSegmentIds.has(segment.id));
    const portTypes = this.portSegmentTypes(reducedSegments);
    const pageStamps = onPage(Object.values(state.stamps), pageIndex);
    const stamps = pageStamps.map((d) => this.toStampInfo(d, portTypes));
    const rooms = Object.values(state.rooms);
    const cal = this.getCalibration();
    const mmPerPt = cal ? 1 / cal.pageUnitsPerRealUnit : null;
    const { ports: targetPorts } = findRoutePorts({
      stamps, networkTypeId: request.networkTypeId, scope: request.scope, startStampId: request.startStampId, startPortId: request.startPortId,
      rooms, pageIndex, includeOutsideRooms: request.includeOutsideRooms, portsPerStamp: request.portsPerStamp, portChoice: 'order',
    });
    const area = this.getRouteArea().area;
    const sizing = this.getNetworkSizing(request.startStampId, request.startPortId);
    const limits = sizing === undefined ? undefined : structuredClone(sizing);
    const networkType = this.doc.networkTypes.find((t) => t.id === request.networkTypeId) ?? getNetworkTypeFromLibrary(request.networkTypeId);
    const elementCategories = Object.fromEntries(pageStamps.map((stamp) => [stamp.id, stamp.category]));
    let segmentSeq = this.doc.nextSegmentSeq;
    let fittingSeq = this.doc.nextFittingSeq;
    const result = planRouteCore({
      startStampId: request.startStampId,
      startPortId: request.startPortId,
      networkTypeId: request.networkTypeId,
      targetPorts,
      state: { stamps, segments, fittings, portGroups: this.doc.portGroups },
      removal,
      rooms,
      area,
      mmPerPt,
      pageIndex,
      pageCount: this.getPageCount(),
      limits,
      networkType: networkType ? { id: networkType.id, discipline: networkType.discipline, flowUnit: networkType.flowUnit, sizingMethod: networkType.sizingMethod } : undefined,
      terminalCapacities: Object.fromEntries(this.doc.terminalCapacities),
      capacityUnitOf: () => networkType?.flowUnit ?? null,
      elementCategories,
      newSegmentId: () => `segment-${segmentSeq++}`,
      newFittingId: () => `fitting-${fittingSeq++}`,
    }, request.layout);
    return {
      status: result.status,
      plan: result.plan,
      networkTypeName: networkType?.name ?? null,
      flowUnit: networkType?.flowUnit ?? null,
      hasLimits: limits !== undefined,
      portsAfterRemoval: targetPorts.length,
    };
  }

  /** Shows a planned route on the overlay, or clears it with null. A preview is not an edit: it never marks the document dirty and never enters the history. */
  setRoutePreview(plan: PlannedRoute | null): void {
    if (plan === null) {
      if (this.routePreview === null) return;
      this.routePreview = null;
      this.redrawOverlay();
      return;
    }
    const state = this.doc.drawingHistory.getState();
    const removed: Vec2[][] = [];
    for (const id of plan.removeSegmentIds) {
      const segment = state.segments[id];
      if (segment) removed.push(segment.geometry.map((p) => ({ x: p.x, y: p.y })));
    }
    const pointsOf = (code: string): Vec2[] => plan.warnings.filter((w) => w.code === code).flatMap((w) => (w.points ?? []).map((p) => ({ x: p.x, y: p.y })));
    this.routePreview = {
      color: this.resolveNetworkTypeVisuals(plan.segments[0]?.networkTypeId ?? '').color,
      paths: plan.segments.map((s) => s.geometry.map((p) => ({ x: p.x, y: p.y }))),
      removed,
      freePoints: pointsOf('free-angle'),
      wallPoints: pointsOf('wall-crossings'),
      shaftPoints: pointsOf('shaft-crossing'),
    };
    this.redrawOverlay();
  }

  /** Writes a planned route as one undo step ("Route network"): removes the old routed items of the plan, adds the new segments and fittings, and with options.size writes plan.sizes to the new segments. Returns null and writes nothing when the plan is empty, an id collides, or the result would join two network types. */
  applyRoute(plan: PlannedRoute, options: { size: boolean }): { segments: number; fittings: number; removedSegments: number; removedFittings: number } | null {
    if (plan.segments.length === 0) return null;
    const state = this.doc.drawingHistory.getState();
    const removedSegmentIds = plan.removeSegmentIds.filter((id) => state.segments[id] !== undefined);
    const removedFittingIds = plan.removeFittingIds.filter((id) => state.fittings[id] !== undefined);
    const removedSegmentSet = new Set(removedSegmentIds);
    const removedFittingSet = new Set(removedFittingIds);
    const planSegmentIds = new Set(plan.segments.map((s) => s.id));
    const collides =
      plan.segments.some((s) => state.segments[s.id] !== undefined && !removedSegmentSet.has(s.id)) ||
      plan.fittings.some((f) => state.fittings[f.id] !== undefined && !removedFittingSet.has(f.id));
    if (collides) return null;
    const nextSegments = [...Object.values(state.segments).filter((s) => !removedSegmentSet.has(s.id)), ...plan.segments];
    const nextFittings = [...Object.values(state.fittings).filter((f) => !removedFittingSet.has(f.id)), ...plan.fittings];
    const nextFittingIds = new Set(nextFittings.map((f) => f.id));
    const dangling = nextSegments.some(
      (s) => (s.endpointA.kind === 'fitting' && !nextFittingIds.has(s.endpointA.fittingId)) || (s.endpointB.kind === 'fitting' && !nextFittingIds.has(s.endpointB.fittingId)),
    );
    if (dangling) return null;
    const segmentsById = new Map(nextSegments.map((s) => [s.id, s]));
    const networks = computeNetworks({ segments: nextSegments, fittings: nextFittings, portGroups: this.doc.portGroups });
    const mixed = networks.some((network) => {
      if (!network.segmentIds.some((id) => planSegmentIds.has(id))) return false;
      const typeId = segmentsById.get(network.segmentIds[0])?.networkTypeId;
      return network.segmentIds.some((id) => segmentsById.get(id)?.networkTypeId !== typeId);
    });
    if (mixed) return null;
    this.adoptNetworkTypes([...new Set(plan.segments.map((s) => s.networkTypeId))]);
    const tx = new Transaction(this.doc.drawingHistory, 'Route network');
    tx.update((s) => {
      const segments = { ...s.segments };
      const fittings = { ...s.fittings };
      for (const id of removedSegmentIds) delete segments[id];
      for (const id of removedFittingIds) delete fittings[id];
      for (const segment of plan.segments) segments[segment.id] = { ...segment };
      for (const fitting of plan.fittings) fittings[fitting.id] = { ...fitting };
      if (options.size) {
        for (const size of plan.sizes) {
          if (!planSegmentIds.has(size.segmentId)) continue;
          const segment: Segment = { ...segments[size.segmentId], shape: size.shape };
          if (size.shape === 'round') {
            segment.diameter = size.diameterMm;
            delete segment.width;
            delete segment.height;
          } else {
            segment.width = size.widthMm;
            segment.height = size.heightMm;
            delete segment.diameter;
          }
          segments[size.segmentId] = segment;
        }
      }
      return { ...s, segments, fittings };
    });
    tx.commit();
    const seqOf = (id: string): number => Number(id.slice(id.lastIndexOf('-') + 1));
    this.doc.nextSegmentSeq = Math.max(this.doc.nextSegmentSeq, Math.max(-1, ...plan.segments.map((s) => seqOf(s.id))) + 1);
    this.doc.nextFittingSeq = Math.max(this.doc.nextFittingSeq, Math.max(-1, ...plan.fittings.map((f) => seqOf(f.id))) + 1);
    const removedAny = removedSegmentIds.length + removedFittingIds.length > 0;
    for (const id of [...removedSegmentIds, ...removedFittingIds]) this.doc.selectedIds.delete(id);
    if (removedAny) this.emitter.emit('selectionChanged', this.getSelection());
    this.setRoutePreview(null);
    this.syncDrawingLayer();
    this.markDirty();
    return { segments: plan.segments.length, fittings: plan.fittings.length, removedSegments: removedSegmentIds.length, removedFittings: removedFittingIds.length };
  }

  /**
   * Places the stamps of auto-placement (room-auto-placement.md Phase 4) as ONE undo step, the way
   * the stamp tool places one: a new id, the definition's ports and port groups, the remembered
   * appearance. A user-library or custom definition is copied into the document first. Each stamp
   * records its rule and room (`autoPlaced`). A `capacity` is written to the stamp's flow-solve
   * capacity. The stamps in `replaceIds` (unmoved stamps of a re-run) are removed in the same undo
   * step. The drawing adopts the network types of the routing targets first (auto-routing.md §5
   * question 7); a target whose type is not found is left out. Returns the new stamp ids, which
   * become the selection.
   */
  autoPlaceStamps(groups: readonly AutoPlaceGroup[], replaceIds: readonly string[] = []): string[] {
    this.clearAutoPlacePreview();
    const page = this.doc.pageIndex;
    const targetIds = groups.flatMap((group) => group.stamps.flatMap((planned) => Object.values(planned.routingTargets ?? {})));
    const missing = new Set(this.adoptNetworkTypes(targetIds, groups.flatMap((group) => group.networkTypeCopies ?? [])));
    const placed: PlacedStamp[] = [];
    const unitNotes = new Map<AutoPlaceUnitNoteReason, number>();
    for (const group of groups) {
      if (group.stamps.length === 0) continue;
      const { definition } = group;
      if (definition.source !== 'library' && !this.doc.customStampDefinitions.some((d) => d.id === definition.id)) this.addCustomStampDefinition(definition);
      const texture = textureFromImageBitmap(group.bitmap);
      const nativeWidth = (texture.width * 72) / STAMP_SOURCE_DPI;
      const nativeHeight = (texture.height * 72) / STAMP_SOURCE_DPI;
      const baseScale = computeStampBaseScale(nativeWidth, nativeHeight, texture);
      const scale = group.appearanceDefault?.scale ?? 1;
      for (const planned of group.stamps) {
        const id = `stamp-${this.doc.nextStampSeq++}`;
        const routingTargets = Object.fromEntries(Object.entries(planned.routingTargets ?? {}).filter(([, typeId]) => !missing.has(typeId)));
        const data: PlacedStamp = {
          id,
          pageIndex: page,
          category: definition.category,
          transform: { position: { ...planned.position }, rotationDegrees: normalizeDegrees(planned.rotationDegrees), scale: { x: scale, y: scale } },
          nativeWidth,
          nativeHeight,
          ports: definition.ports.map((port) => ({ ...port })),
          definitionId: definition.id,
          ...(group.appearanceDefault?.color !== undefined ? { color: group.appearanceDefault.color } : {}),
          autoPlaced: { ruleId: planned.ruleId, roomId: planned.roomId, moved: false, ...(planned.roomKey !== undefined ? { roomKey: planned.roomKey } : {}) },
          ...(Object.keys(routingTargets).length > 0 ? { routingTargets } : {}),
        };
        const sprite = new Sprite(texture);
        sprite.anchor.set(0.5);
        applyTransformToSprite(sprite, data.transform, baseScale);
        applyStampColor(sprite, texture, data.color);
        this.doc.stamps.set(id, { sprite, baseScale, baseTexture: texture });
        this.doc.stampsLayer.addChild(sprite);
        for (const portIds of definition.definitionPortGroups ?? []) this.doc.portGroups.push({ elementId: id, portIds });
        if (planned.capacity !== undefined) {
          const targetUnits = Object.values(routingTargets).map((typeId) => this.doc.networkTypes.find((t) => t.id === typeId)?.flowUnit);
          const resolved = resolveAutoPlaceCapacity(planned.capacity, planned.capacityUnit, targetUnits);
          if (resolved.note) unitNotes.set(resolved.note, (unitNotes.get(resolved.note) ?? 0) + 1);
          this.doc.terminalCapacities.set(id, resolved.value);
        }
        placed.push(data);
      }
    }
    this.autoPlaceUnitNotes = [...unitNotes].map(([reason, count]) => ({ reason, count }));
    const removeIds = replaceIds.filter((id) => this.doc.drawingHistory.getState().stamps[id]);
    if (placed.length === 0 && removeIds.length === 0) return [];
    const tx = new Transaction(this.doc.drawingHistory, `Auto-place ${placed.length} stamp${placed.length === 1 ? '' : 's'}`);
    tx.update((s) => {
      const next = this.withoutStamps(s, removeIds);
      const stamps = { ...next.stamps };
      for (const stamp of placed) stamps[stamp.id] = stamp;
      return { ...next, stamps };
    });
    tx.commit();
    if (removeIds.length > 0) this.notifyCircuitsChanged();
    this.doc.selectedIds = new Set(placed.map((p) => p.id));
    this.syncDrawingLayer();
    this.syncLabels();
    this.recomputeFlow();
    this.redrawOverlay();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
    return placed.map((p) => p.id);
  }

  /** For the last autoPlaceStamps call: how many stamps kept the unit of the rule, by reason (see resolveAutoPlaceCapacity). Empty when none. */
  getAutoPlaceUnitNotes(): { reason: AutoPlaceUnitNoteReason; count: number }[] {
    return this.autoPlaceUnitNotes.map((note) => ({ ...note }));
  }

  /** Every placed stamp that auto-placement made (`autoPlaced` is set), for a re-run or a removal. */
  listAutoPlacedStamps(): PlacedStamp[] {
    return Object.values(this.doc.drawingHistory.getState().stamps).filter((stamp) => stamp.autoPlaced);
  }

  /**
   * Removes the given auto-placed stamps as one undo step (Remove auto-placed stamps). A stamp that
   * is not auto-placed is skipped. Their capacities stay, so an undo gives them back with the capacity.
   * Returns the number of removed stamps.
   */
  removeAutoPlacedStamps(ids: readonly string[]): number {
    const state = this.doc.drawingHistory.getState();
    const removeIds = ids.filter((id) => state.stamps[id]?.autoPlaced);
    if (removeIds.length === 0) return 0;
    this.clearAutoPlacePreview();
    const tx = new Transaction(this.doc.drawingHistory, `Remove ${removeIds.length} auto-placed stamp${removeIds.length === 1 ? '' : 's'}`);
    tx.update((s) => this.withoutStamps(s, removeIds));
    tx.commit();
    this.notifyCircuitsChanged();
    for (const id of removeIds) this.doc.selectedIds.delete(id);
    this.syncDrawingLayer();
    this.syncLabels();
    this.recomputeFlow();
    this.redrawOverlay();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
    return removeIds.length;
  }

  /** The sizing limits that are stored for the network at a start port, as a copy. Undefined when none are stored. */
  getNetworkSizing(startStampId: string, startPortId: string): SizingSettings | undefined {
    const found = findNetworkSizing(this.doc.networkSizing, startStampId, startPortId);
    return found !== undefined ? structuredClone(found) : undefined;
  }

  /** Not an undo step. Marks dirty. undefined removes the entry. Returns false and writes nothing when `settings` does not parse (parseSizingSettings). Emits networkSizingChanged. */
  setNetworkSizing(startStampId: string, startPortId: string, settings: SizingSettings | undefined): boolean {
    const parsed = settings === undefined ? undefined : parseSizingSettings(settings);
    if (settings !== undefined && parsed === undefined) return false;
    this.doc.networkSizing = withNetworkSizing(this.doc.networkSizing, startStampId, startPortId, parsed);
    this.markDirty();
    this.emitter.emit('networkSizingChanged');
    return true;
  }

  /** User-entered capacity for a terminal/equipment stamp — the only input solveFlow reads per element (see core/flow.ts). Not an undo step. Marks dirty when the value changes. */
  setTerminalCapacity(elementId: string, capacity: number): void {
    const changed = (this.doc.terminalCapacities.get(elementId) ?? 0) !== capacity;
    this.doc.terminalCapacities.set(elementId, capacity);
    this.recomputeFlow();
    this.syncLabels();
    if (changed) this.markDirty();
    // Not part of PlacedStamp, so applyToSelectedStamps' own emit doesn't cover it — without this,
    // the Properties panel's now-directly-bound Capacity field (StampInfo.capacity) would keep
    // showing the value from the last unrelated selection change instead of what was just typed.
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /**
   * Links (or re-links) which of an element's own ports belong to one port group — e.g.
   * an AHU's supply and return ports. The group joins those ports only for segments of
   * ONE network type. Segments of different network types at these ports stay separate
   * networks, so a segment drawn between supply and return does not join them (core's
   * PortGroup doc comment). An empty portIds clears any existing group for this
   * element. A single portId is stored as-is (a one-port "group" behaves
   * identically to no group in nodeKeyOf) rather than silently dropped —
   * dropping it would make checking one port in the UI immediately revert to
   * unchecked while the user is still picking a second one.
   */
  setPortGroup(elementId: string, portIds: string[]): void {
    const groups = this.doc.portGroups;
    const existingIndex = groups.findIndex((g) => g.elementId === elementId);
    if (existingIndex !== -1) groups.splice(existingIndex, 1);
    if (portIds.length > 0) groups.push({ elementId, portIds });
    this.emitter.emit('drawingChanged', this.getDrawingSummary());
    this.recomputeFlow();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /**
   * Sets the routing target of one port of the given stamps, or removes it for `null` (auto-routing.md §4.4):
   * one undo step. Adopts the network type, and marks an auto-placed stamp as moved, so a new run of
   * Auto-place keeps the change. A stamp without the port, or with that target already, is left unchanged.
   */
  setRoutingTarget(stampIds: readonly string[], portId: string, networkTypeId: string | null): void {
    const state = this.doc.drawingHistory.getState();
    const ids = stampIds.filter((id) => {
      const data = state.stamps[id];
      return data !== undefined && getStampPorts(data).some((port) => port.id === portId) && (routingTargetOf(data, portId) ?? null) !== networkTypeId;
    });
    if (ids.length === 0) return;
    if (networkTypeId !== null) this.adoptNetworkTypes([networkTypeId]);
    const tx = new Transaction(this.doc.drawingHistory, networkTypeId === null ? 'Remove routing target' : 'Set routing target');
    tx.update((s) => {
      const stamps = { ...s.stamps };
      for (const id of ids) {
        const data = stamps[id];
        if (!data) continue;
        const { routingTargets: _old, ...rest } = data;
        const targets = withRoutingTarget(data.routingTargets, portId, networkTypeId);
        stamps[id] = markAutoPlacedMoved(targets ? { ...rest, routingTargets: targets } : rest);
      }
      return { ...s, stamps };
    });
    tx.commit();
    this.syncDrawingLayer();
    this.redrawOverlay();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /** One custom-property value on a placed Terminal/Equipment (Global Properties dialog, Properties panel). */
  setStampProperty(elementId: string, name: string, value: string | number): void {
    if (!this.doc.drawingHistory.getState().stamps[elementId]) return;
    const tx = new Transaction(this.doc.drawingHistory, `Set ${elementId} property ${name}`);
    tx.update((state) => {
      const data = state.stamps[elementId];
      if (!data) return state;
      return { ...state, stamps: { ...state.stamps, [elementId]: markAutoPlacedMoved({ ...data, properties: { ...data.properties, [name]: value } }) } };
    });
    tx.commit();
    this.markDirty();
    this.syncLabels();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /**
   * Applies a Global Properties definitions change to every already-placed
   * stamp of the given category (or, for 'circuit', to every circuit): a newly added definition gets its default
   * value, a removed one is dropped. `renamed` maps an old name to its new
   * name; the value moves to the new name. The definitions have no stable id,
   * so without it a rename would look like a remove plus an add and reset
   * every value to the default.
   */
  applyCustomPropertyCascade(
    category: StampCategory | 'circuit' | 'room',
    previous: CustomPropertyDefinition[],
    next: CustomPropertyDefinition[],
    renamed: Record<string, string> = {},
  ): void {
    const renames = Object.entries(renamed);
    const renamedTo = new Set(Object.values(renamed));
    const previousNames = new Set(previous.map((d) => d.name));
    const nextNames = new Set(next.map((d) => d.name));
    const removedNames = previous.filter((d) => !nextNames.has(d.name) && !(d.name in renamed)).map((d) => d.name);
    const addedDefs = next.filter((d) => !previousNames.has(d.name) && !renamedTo.has(d.name));
    if (removedNames.length === 0 && addedDefs.length === 0 && renames.length === 0) return;
    const tx = new Transaction(this.doc.drawingHistory, `Update ${category} properties`);
    tx.update((state) => {
      const applyTo = (properties: CustomPropertyValues | undefined): CustomPropertyValues => {
        const next = { ...properties };
        for (const name of removedNames) delete next[name];
        for (const [from, to] of renames) {
          delete next[from];
          delete next[to];
        }
        // Read from `properties`, not `next`, so a swap (a to b, b to a) moves both values.
        for (const [from, to] of renames) if (properties && from in properties) next[to] = properties[from];
        for (const def of addedDefs) next[def.name] = coerceDefaultValue(def);
        return next;
      };
      if (category === 'circuit') {
        const circuits = { ...state.circuits };
        for (const [id, circuit] of Object.entries(circuits)) circuits[id] = { ...circuit, properties: applyTo(circuit.properties) };
        return { ...state, circuits };
      }
      if (category === 'room') {
        const rooms = { ...state.rooms };
        for (const [id, room] of Object.entries(rooms)) rooms[id] = { ...room, properties: applyTo(room.properties) };
        return { ...state, rooms };
      }
      const stamps = { ...state.stamps };
      for (const [id, data] of Object.entries(stamps)) {
        if (data.category !== category) continue;
        stamps[id] = { ...data, properties: applyTo(data.properties) };
      }
      return { ...state, stamps };
    });
    tx.commit();
    if (category === 'circuit') {
      this.notifyCircuitsChanged();
      return;
    }
    if (category === 'room') {
      this.notifyRoomsChanged();
      return;
    }
    this.markDirty();
    this.syncLabels();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /**
   * Runs the capacity-accumulation flow solve (core/flow.ts) over every
   * derived network and stores one FlowResult per network — see
   * recomputeFlow, which this and every topology/capacity-changing method
   * call automatically so lastFlowResult (and the segment/fitting Capacity
   * readouts derived from it) never goes stale without needing a manual
   * "Solve flow" click. This method itself is only the button's action now:
   * it also turns the on-canvas arrow overlay on for the current selection
   * (see flowOverlayActive/syncFlowLabels) — a deliberate, backup/test
   * visualization, not the thing that makes the numbers correct.
   */
  computeFlow(): FlowResult[] {
    this.doc.flowOverlayActive = true;
    return this.recomputeFlow();
  }

  /** The actual solve, run after every mutation that can change flow (see call sites: syncDrawingLayer, setTerminalCapacity, setCapacityForSelection). Always keeps lastFlowResult live; only touches the visible overlay via syncFlowLabels, which no-ops unless flowOverlayActive. Every network type uses the highest rule when it has no source (D-B-100). */
  private recomputeFlow(): FlowResult[] {
    const state = this.doc.drawingHistory.getState();
    const segments = Object.values(state.segments);
    const fittings = Object.values(state.fittings);
    const networks = computeNetworks({ segments, fittings, portGroups: this.doc.portGroups });
    const capacities = Object.fromEntries(this.doc.terminalCapacities);
    const elementCategories = Object.fromEntries(Object.values(state.stamps).map((stamp) => [stamp.id, stamp.category]));
    this.doc.lastFlowResult = networks.map((network: Network) =>
      solveFlow({
        network,
        segments,
        fittings,
        portGroups: this.doc.portGroups,
        terminalCapacities: capacities,
        elementCategories,
        highestWhenNoSource: true,
        ...riserSolveOptionsFor(network, this.riserFlowInputs, this.riserMarks),
      }),
    );
    this.syncFlowLabels();
    this.emitter.emit('flowSolved', this.doc.lastFlowResult);
    return this.doc.lastFlowResult;
  }

  /**
   * Rebuilds the on-canvas flow overlay from the last solve: a capacity
   * number plus a small direction arrowhead at each resolved segment's
   * midpoint, restricted to whichever network(s) contain a currently
   * selected segment. Empty whenever flowOverlayActive is false or no
   * segment is selected — see computeFlow (turns it on) and redrawOverlay
   * (turns it back off the moment the selection no longer includes a
   * segment, i.e. on deselect).
   */
  private syncFlowLabels(): void {
    for (const child of this.doc.flowLabelLayer.removeChildren()) child.destroy();
    if (!this.doc.flowOverlayActive) return;
    const results = this.doc.lastFlowResult;
    if (!results) return;
    const state = this.doc.drawingHistory.getState();
    const selectedSegmentIds = [...this.doc.selectedIds].filter((id) => state.segments[id]);
    if (selectedSegmentIds.length === 0) return;
    const relevantResults = results.filter((result) => selectedSegmentIds.some((id) => id in result.segmentCapacity));
    const arrows = new Graphics();
    const inferredHeads = new Graphics();
    let drewArrowhead = false;
    let drewInferredHead = false;

    for (const result of relevantResults) {
      for (const [segmentId, capacity] of Object.entries(result.segmentCapacity)) {
        if (capacity === null) continue;
        const segment = state.segments[segmentId];
        if (!segment || segment.geometry.length < 2) continue;
        const a = segment.geometry[0];
        const b = segment.geometry[segment.geometry.length - 1];
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        // segmentDirection's 'AtoB' means flow runs endpointA -> endpointB, i.e.
        // geometry[0] -> geometry[last] (see network.ts's Segment doc comment). It always
        // points toward the source; the flow sense of the network type decides what the
        // arrowhead shows (supply: away from the source, return: toward it).
        const sense = segmentFlowSense(this.doc.networkTypes, segment.networkTypeId);
        const ends = flowArrowEnds(result.segmentDirection[segmentId] ?? null, a, b, sense);
        if (ends) {
          const angle = Math.atan2(ends.to.y - ends.from.y, ends.to.x - ends.from.x);

          if (result.directionInferred === true) {
            const leftAngle = angle + ARROWHEAD_ANGLE_RAD;
            const rightAngle = angle - ARROWHEAD_ANGLE_RAD;
            inferredHeads
              .moveTo(mid.x, mid.y)
              .lineTo(mid.x - FLOW_ARROWHEAD_LENGTH_PT * Math.cos(leftAngle), mid.y - FLOW_ARROWHEAD_LENGTH_PT * Math.sin(leftAngle))
              .lineTo(mid.x - FLOW_ARROWHEAD_LENGTH_PT * Math.cos(rightAngle), mid.y - FLOW_ARROWHEAD_LENGTH_PT * Math.sin(rightAngle))
              .closePath()
              .fill({ color: RISER_ARROW_INFERRED_STYLE.headFill, alpha: RISER_ARROW_INFERRED_STYLE.headFillAlpha })
              .stroke({ width: 2, color: FLOW_LABEL_COLOR });
            drewInferredHead = true;
          } else {
            for (const sign of [-1, 1]) {
              const headAngle = angle + sign * ARROWHEAD_ANGLE_RAD;
              arrows.moveTo(mid.x, mid.y);
              arrows.lineTo(mid.x - FLOW_ARROWHEAD_LENGTH_PT * Math.cos(headAngle), mid.y - FLOW_ARROWHEAD_LENGTH_PT * Math.sin(headAngle));
            }
            drewArrowhead = true;
          }
        }

        const text = new Text({ text: String(capacity), style: { fontSize: 11, fill: FLOW_LABEL_COLOR } });
        text.anchor.set(0.5, 1);
        text.position.set(mid.x, mid.y - 8);
        this.doc.flowLabelLayer.addChild(text);
      }
    }

    if (drewArrowhead) {
      arrows.stroke({ width: 2, color: FLOW_LABEL_COLOR });
      this.doc.flowLabelLayer.addChild(arrows);
    } else {
      arrows.destroy();
    }

    if (drewInferredHead) {
      this.doc.flowLabelLayer.addChild(inferredHeads);
    } else {
      inferredHeads.destroy();
    }
  }

  /** Every room of the active document, all pages. */
  listRooms(): Room[] {
    return Object.values(this.doc.drawingHistory.getState().rooms);
  }

  /** Redraws the room overlay: the rooms of the current page, unless hidden. */
  private syncRoomLayer(): void {
    const preview = this.roomPreview;
    const rooms = this.roomsVisible ? this.listRooms().filter((r) => r.pageIndex === this.doc.pageIndex).map((r) => (preview && r.id === preview.id ? { ...r, polygon: preview.polygon } : r)) : [];
    const textResolution = this.roomTextResolutionForZoom();
    this.roomTextResolution = textResolution;
    drawRooms(this.doc.roomLayer, rooms, this.doc.calibration, this.selectedRoomIds, this.tool === 'edit-room' ? ROOM_HANDLE_RADIUS_PX / this.world.scale.x : 0, this.selectedRoomVertices, textResolution);
  }

  /** The label text is a texture in world units: its resolution follows the zoom so it stays sharp when zoomed in. */
  private roomTextResolutionForZoom(): number {
    return Math.min(ROOM_TEXT_MAX_RESOLUTION, Math.max(1, Math.ceil(this.app.renderer.resolution * this.world.scale.x * 2) / 2));
  }

  /** A zoom step changes only the label resolution (in steps of 0.5) and the edit-room handle size, so the rooms are not rebuilt for each wheel step. */
  private zoomRoomLayer(): void {
    if (this.tool === 'edit-room') return this.syncRoomLayer();
    const textResolution = this.roomTextResolutionForZoom();
    if (textResolution === this.roomTextResolution) return;
    this.roomTextResolution = textResolution;
    for (const child of this.doc.roomLayer.children) if (child instanceof Text) child.resolution = textResolution;
  }

  /** Detection settings from the UI: door gap width in mm. Used by detectRooms and click-to-fill. */
  setRoomSettings(settings: { gapMm?: number }): void {
    this.roomSettings = { ...settings };
  }

  /** Sets the user library of room types. Rooms keep their type until matchRoomTypesAgain runs. A type that leaves the library while rooms of an open document use it is kept as that document's copy, so those rooms still show it. */
  setRoomTypeLibrary(types: readonly RoomType[]): void {
    const kept = new Set(types.map((t) => t.id));
    for (const doc of this.documents) {
      const used = new Set(Object.values(doc.drawingHistory.getState().rooms).flatMap((r) => (r.roomTypeId ? [r.roomTypeId] : [])));
      for (const type of this.roomTypeLibrary) {
        if (kept.has(type.id) || !used.has(type.id) || doc.roomTypes.some((t) => t.id === type.id)) continue;
        doc.roomTypes.push(type);
      }
    }
    this.roomTypeLibrary = types.map((t) => ({ ...t, keywords: [...t.keywords] }));
  }

  /** The room types to offer: the user library, then the types of the active document's file that the library lacks (`inLibrary: false`). */
  getRoomTypes(): (RoomType & { inLibrary: boolean })[] {
    const libraryIds = new Set(this.roomTypeLibrary.map((t) => t.id));
    return [...this.roomTypeLibrary.map((t) => ({ ...t, inLibrary: true })), ...this.doc.roomTypes.filter((t) => !libraryIds.has(t.id)).map((t) => ({ ...t, inLibrary: false }))];
  }

  /** A room type by id: the user library first, then the copy in the document's file. */
  private resolveRoomType(doc: SketchDocument, id: string): RoomType | undefined {
    return this.roomTypeLibrary.find((t) => t.id === id) ?? doc.roomTypes.find((t) => t.id === id);
  }

  /** The ids of the own needs that the room types of the document's rooms use. */
  private usedRoomNeedIds(doc: SketchDocument): Set<string> {
    const types = this.usedRoomTypes(doc, Object.values(doc.drawingHistory.getState().rooms));
    return new Set(types.flatMap((t) => Object.keys(t.demands ?? {})));
  }

  /** Sets the own needs of the user library (room-type-calculations.md §3.4). An own need that leaves the library while a room type of an open document uses it is kept as that document's copy. */
  setRoomNeedLibrary(needs: readonly RoomNeed[]): void {
    const kept = new Set(needs.map((n) => n.id));
    for (const doc of this.documents) {
      const used = this.usedRoomNeedIds(doc);
      for (const need of this.roomNeedLibrary) {
        if (kept.has(need.id) || !used.has(need.id) || doc.roomNeeds.some((n) => n.id === need.id)) continue;
        doc.roomNeeds.push(need);
      }
    }
    this.roomNeedLibrary = needs.map((n) => ({ ...n }));
  }

  /** The needs to offer: the built-in needs, the own needs of the user library, then the own needs of the active document's file that the library lacks (`inLibrary: false`). */
  getRoomNeeds(): (RoomNeed & { inLibrary: boolean })[] {
    const libraryIds = new Set(this.roomNeedLibrary.map((n) => n.id));
    return [
      ...BUILT_IN_NEEDS.map((n) => ({ ...n, inLibrary: true })),
      ...this.roomNeedLibrary.map((n) => ({ ...n, inLibrary: true })),
      ...this.doc.roomNeeds.filter((n) => !libraryIds.has(n.id)).map((n) => ({ ...n, inLibrary: false })),
    ];
  }

  /**
   * Sets the room type of rooms as ONE undo step. A type id or null ("no type") is the user's
   * choice: name matching does not change it, and the room is locked. 'auto' gives the room back
   * to name matching. Returns false when no room changed.
   */
  setRoomType(ids: readonly string[], choice: string | null | 'auto'): boolean {
    const rooms = this.doc.drawingHistory.getState().rooms;
    const before = ids.map((id) => rooms[id]).filter((r): r is Room => r !== undefined);
    const after = before.map((room) =>
      choice === 'auto'
        ? applyRoomTypeMatch(updateRoomFields(room, { roomTypeSource: 'matched' }), this.roomTypeLibrary)
        : updateRoomFields(room, { roomTypeId: choice ?? undefined, roomTypeSource: 'user' }),
    );
    const changed = after.filter((r, i) => JSON.stringify(r) !== JSON.stringify(before[i]));
    if (changed.length === 0) return false;
    const changedIds = new Set(changed.map((r) => r.id));
    this.doc.drawingHistory.execute(replaceRoomsCommand(changed.length === 1 ? `Set room type of ${changed[0]!.id}` : `Set room type of ${changed.length} rooms`, before.filter((r) => changedIds.has(r.id)), changed));
    this.notifyRoomsChanged();
    return true;
  }

  /** Runs name matching again on every room of the active document whose type the user did not choose, as ONE undo step. Returns how many rooms changed. */
  matchRoomTypesAgain(): number {
    const rooms = Object.values(this.doc.drawingHistory.getState().rooms);
    const pairs = rooms.map((room) => [room, applyRoomTypeMatch(room, this.roomTypeLibrary)] as const).filter(([before, after]) => before !== after);
    if (pairs.length === 0) return 0;
    this.doc.drawingHistory.execute(replaceRoomsCommand(`Match room types of ${pairs.length} rooms`, pairs.map(([before]) => before), pairs.map(([, after]) => after)));
    this.notifyRoomsChanged();
    return pairs.length;
  }

  /** Sets the user's global ceiling height (Settings), mm. A value that is not a positive number is ignored. */
  setGlobalCeilingHeight(mm: number): void {
    if (!isValidCeilingHeightMm(mm) || mm === this.globalCeilingHeightMm) return;
    this.globalCeilingHeightMm = mm;
    this.emitter.emit('roomsChanged');
  }

  /** The levels of the ceiling height chain above the room, for the active document. */
  getCeilingHeights(): CeilingHeightContext & { roomTypeMm: Record<string, number> } {
    return { globalMm: this.globalCeilingHeightMm, ...(this.doc.ceilingHeightMm !== undefined ? { pdfMm: this.doc.ceilingHeightMm } : {}), roomTypeMm: { ...this.doc.roomTypeCeilingHeightsMm } };
  }

  /** Sets the ceiling height of the active document, mm; null removes it (the global value applies). Not undoable, like the calibration. */
  setDrawingCeilingHeight(mm: number | null): void {
    if (mm !== null && !isValidCeilingHeightMm(mm)) return;
    const next = mm ?? undefined;
    if (next === this.doc.ceilingHeightMm) return;
    this.doc.ceilingHeightMm = next;
    this.notifyRoomsChanged();
  }

  /** Sets the ceiling height of a room type in the active document, mm; null removes it (the drawing value applies). Not undoable. */
  setRoomTypeCeilingHeight(roomTypeId: string, mm: number | null): void {
    if (mm !== null && !isValidCeilingHeightMm(mm)) return;
    const heights = this.doc.roomTypeCeilingHeightsMm;
    if ((heights[roomTypeId] ?? null) === mm) return;
    if (mm === null) delete heights[roomTypeId];
    else heights[roomTypeId] = mm;
    this.notifyRoomsChanged();
  }

  /** The values of a room of the active document: area, perimeter, length and width, ceiling height with its level, volume and people. A value that needs the scale is null when the room's page is not calibrated. */
  getRoomValues(room: Room): RoomValues {
    const type = room.roomTypeId !== undefined ? this.resolveRoomType(this.doc, room.roomTypeId) : undefined;
    return computeRoomValues(room, this.getCalibration(room.pageIndex), this.getCeilingHeights(), type);
  }

  /** Sets the ceiling height or the number of people of rooms as ONE undo step. A value undefined removes the room's own value. The rooms are locked. Returns false when no room changed. */
  setRoomValues(ids: readonly string[], patch: Pick<RoomPatch, 'ceilingHeightMm' | 'people'>): boolean {
    const rooms = this.doc.drawingHistory.getState().rooms;
    const before = ids.map((id) => rooms[id]).filter((r): r is Room => r !== undefined);
    const after = before.map((room) => updateRoomFields(room, patch));
    const changed = after.filter((r, i) => JSON.stringify(r) !== JSON.stringify(before[i]));
    if (changed.length === 0) return false;
    const changedIds = new Set(changed.map((r) => r.id));
    this.doc.drawingHistory.execute(replaceRoomsCommand(changed.length === 1 ? `Set values of ${changed[0]!.id}` : `Set values of ${changed.length} rooms`, before.filter((r) => changedIds.has(r.id)), changed));
    this.notifyRoomsChanged();
    return true;
  }

  /** The selected rooms of the edit-room tool, in the order of listRooms. */
  getSelectedRooms(): Room[] {
    return this.listRooms().filter((r) => this.selectedRoomIds.has(r.id));
  }

  selectRooms(ids: readonly string[]): void {
    this.selectedRoomIds = new Set(ids);
    this.selectedRoomVertices = [];
    this.emitter.emit('roomSelectionChanged');
  }

  clearRoomSelection(): void {
    if (this.selectedRoomIds.size === 0) return;
    this.selectRooms([]);
  }

  /** Removes the selected ids whose element is on another page, or is not in the drawing state. Emits 'selectionChanged' only when the selection changed. */
  private clearOtherPageSelection(): void {
    const state = this.doc.drawingHistory.getState();
    const page = this.doc.pageIndex;
    const kept = [...this.doc.selectedIds].filter((id) => {
      const element = state.stamps[id] ?? state.segments[id] ?? state.fittings[id] ?? state.annotations[id];
      return element !== undefined && (element.pageIndex ?? 0) === page;
    });
    if (kept.length === this.doc.selectedIds.size) return;
    this.doc.selectedIds = new Set(kept);
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /** Selects the smallest room of the current page under the point; Shift toggles it in the selection; a click on nothing clears the selection (unless Shift). */
  selectRoomAtPoint(point: Vec2, additive: boolean): void {
    const hit = roomsAtPoint(this.listRooms(), point, this.doc.pageIndex)[0];
    if (!hit) {
      if (!additive) this.clearRoomSelection();
      return;
    }
    const next = new Set(additive ? this.selectedRoomIds : []);
    if (additive && next.has(hit.id)) next.delete(hit.id);
    else next.add(hit.id);
    this.selectRooms([...next]);
  }

  /** Stores a hand-edited outline. The vertex selection stays only while the stored rings keep the size of the edited ones (the overlap rule can trim the outline). */
  private commitRoomPolygon(id: string, polygon: RoomPolygon): void {
    this.updateRoom(id, { polygon });
    const stored = this.doc.drawingHistory.getState().rooms[id]?.polygon;
    const sizes = (p: RoomPolygon) => [p.outer.length, ...p.holes.map((h) => h.length)].join(',');
    if (!stored || sizes(stored) !== sizes(polygon)) this.setRoomVertexSelection([]);
  }

  setRoomVertexSelection(refs: readonly VertexRef[]): void {
    this.selectedRoomVertices = [...refs];
    this.syncRoomLayer();
  }

  selectedRoomNear(world: Vec2): string | null {
    const room = this.singleSelectedRoom();
    if (!room) return null;
    const b = roomBounds(room);
    const margin = ROOM_BOX_NEAR_PX / this.world.scale.x;
    return world.x >= b.minX - margin && world.x <= b.maxX + margin && world.y >= b.minY - margin && world.y <= b.maxY + margin ? room.id : null;
  }

  selectRoomVerticesInBox(roomId: string, min: Vec2, max: Vec2, additive: boolean): void {
    const room = this.doc.drawingHistory.getState().rooms[roomId];
    if (!room) return;
    const found = verticesInBox(room.polygon, min, max);
    const kept = additive ? this.selectedRoomVertices : [];
    const merged = [...kept, ...found.filter((f) => !kept.some((k) => k.ring === f.ring && k.index === f.index))];
    this.setRoomVertexSelection(merged);
  }

  /**
   * Removes the selected vertices of the selected room as one undo step. Every ring keeps at least
   * 3 vertices: otherwise nothing changes and a notice tells why. Returns true when it acted on a
   * vertex selection, so the Delete key does not fall through to deleting the room.
   */
  deleteSelectedRoomVertices(): boolean {
    const room = this.singleSelectedRoom();
    if (!room || this.selectedRoomVertices.length === 0) return false;
    const polygon = removeVertices(room.polygon, this.selectedRoomVertices);
    if (!polygon) {
      this.emitNotice('A room outline needs at least 3 vertices. Keep 3 vertices or more in each outline.', 'warning');
      return true;
    }
    this.selectedRoomVertices = [];
    this.updateRoom(room.id, { polygon });
    this.syncRoomLayer();
    return true;
  }

  private singleSelectedRoom(): Room | null {
    const selected = this.getSelectedRooms();
    return selected.length === 1 && this.tool === 'edit-room' ? selected[0]! : null;
  }

  hitRoomVertex(world: Vec2): { roomId: string; ring: number; index: number; polygon: RoomPolygon } | null {
    const room = this.singleSelectedRoom();
    const hit = room ? nearestVertex(room.polygon, world, (ROOM_HANDLE_RADIUS_PX * 1.6) / this.world.scale.x) : null;
    return room && hit ? { roomId: room.id, ring: hit.ring, index: hit.index, polygon: room.polygon } : null;
  }

  hitRoomEdge(world: Vec2): { roomId: string; ring: number; index: number; point: Vec2; polygon: RoomPolygon } | null {
    const room = this.singleSelectedRoom();
    const hit = room ? nearestEdge(room.polygon, world, (ROOM_EDGE_HIT_PX) / this.world.scale.x) : null;
    return room && hit ? { roomId: room.id, ring: hit.ring, index: hit.index, point: hit.point, polygon: room.polygon } : null;
  }

  private previewRoomPolygon(roomId: string, polygon: RoomPolygon | null): void {
    this.roomPreview = polygon ? { id: roomId, polygon } : null;
    this.syncRoomLayer();
  }

  /**
   * Splits the room on the current page under the cut line a-b in two, as one undo step. The larger
   * piece keeps name and number. Both pieces are locked (the user made the change).
   */
  splitRoomByLine(a: Vec2, b: Vec2): void {
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const room = roomsAtPoint(this.listRooms(), mid, this.doc.pageIndex)[0] ?? roomsAtPoint(this.listRooms(), a, this.doc.pageIndex)[0];
    if (!room) return this.emitNotice('Draw the cut line across a room.', 'warning');
    const pieces = splitPolygon(room.polygon, a, b);
    if (!pieces) return this.emitNotice('This cut does not divide the room. Draw it from wall to wall.', 'warning');
    const [big, small] = polygonAreaPt2(pieces[0]) >= polygonAreaPt2(pieces[1]) ? pieces : [pieces[1], pieces[0]];
    const base = { pageIndex: room.pageIndex, source: room.source, locked: true, open: room.open };
    const added: Room[] = [
      { ...base, id: roomId(this.doc.nextRoomSeq++), polygon: big, name: room.name, number: room.number, ...(room.labelAreaM2 !== undefined ? { labelAreaM2: room.labelAreaM2 } : {}), ...(room.details ? { details: room.details } : {}), ...roomTypeFields(room), ...ceilingHeightField(room) },
      { ...base, id: roomId(this.doc.nextRoomSeq++), polygon: small, name: null, number: null, ...ceilingHeightField(room) },
    ];
    this.doc.drawingHistory.execute(replaceRoomsCommand('Split room', [room], added));
    this.notifyRoomsChanged();
    this.selectRooms(added.map((r) => r.id));
  }

  /**
   * Merges two selected rooms into one (raster closing over the wall between them), as one undo
   * step. The larger room keeps name and number. Returns false with a notice when it cannot merge.
   */
  mergeSelectedRooms(): boolean {
    const selected = this.getSelectedRooms();
    if (selected.length !== 2) {
      this.emitNotice('Select two rooms to merge.', 'warning');
      return false;
    }
    const calibration = this.doc.calibration;
    if (!calibration) {
      this.emitNotice('Calibrate the drawing first: merging needs the scale.', 'warning');
      return false;
    }
    const [first, second] = selected as [Room, Room];
    if (first.pageIndex !== second.pageIndex) return false;
    const polygon = mergePolygons(first.polygon, second.polygon, 1 / calibration.pageUnitsPerRealUnit);
    if (!polygon) {
      this.emitNotice('The two rooms do not touch. Only rooms with a wall between them can merge.', 'warning');
      return false;
    }
    const [big, small] = polygonAreaPt2(first.polygon) >= polygonAreaPt2(second.polygon) ? [first, second] : [second, first];
    const named = big.name !== null || small.name === null ? big : small;
    const merged: Room = {
      id: roomId(this.doc.nextRoomSeq++),
      pageIndex: big.pageIndex,
      polygon,
      name: big.name ?? small.name,
      number: big.number ?? small.number,
      source: big.source,
      locked: true,
      open: false,
      ...roomTypeFields(named),
      ...ceilingHeightField(named),
    };
    const plan = this.planRoomOverlaps(merged.pageIndex, [merged], [first.id, second.id]);
    const final = plan?.add[0] ?? merged;
    const rooms = this.doc.drawingHistory.getState().rooms;
    const updated = plan?.update ?? [];
    this.doc.drawingHistory.execute(replaceRoomsCommand('Merge rooms', [first, second, ...updated.map((r) => rooms[r.id]!)], [final, ...updated]));
    this.notifyRoomsChanged();
    this.selectRooms([final.id]);
    return true;
  }

  /** Deletes the selected rooms as one undo step. */
  deleteSelectedRooms(): void {
    this.deleteRooms([...this.selectedRoomIds]);
  }

  private pruneRoomSelection(): void {
    if (this.selectedRoomIds.size === 0) return;
    const existing = new Set(this.listRooms().map((r) => r.id));
    const kept = [...this.selectedRoomIds].filter((id) => existing.has(id));
    if (kept.length !== this.selectedRoomIds.size) this.selectRooms(kept);
    else this.emitter.emit('roomSelectionChanged');
  }

  isRoomsVisible(): boolean {
    return this.roomsVisible;
  }

  setRoomsVisible(visible: boolean): void {
    this.roomsVisible = visible;
    this.syncRoomLayer();
    this.emitter.emit('roomsVisibleChanged', visible);
  }

  getWallDebugState(): WallDebugState {
    const data = this.wallDebugData;
    return { visible: this.wallDebugVisible, busy: this.wallDebugBusy, message: this.wallDebugMessage, counts: data ? { ...data.counts } : null, hidden: [...this.wallDebugHidden], pageIndex: data ? data.pageIndex : null };
  }

  /**
   * Shows or hides the wall-line debug overlay: every vector line of the current page, coloured by
   * the wall filter rule that kept or dropped it (the same filter and parameters as Detect rooms and
   * Fill room). The filter runs on the main thread (0.1 to 3 s on large pages). Needs a PDF and a calibration.
   */
  setWallDebugVisible(visible: boolean): void {
    this.wallDebugVisible = visible;
    void this.refreshWallDebug();
  }

  /** Hides the colour groups in `groups` and shows the others. Hidden lines are also skipped by the hover lookup. */
  setWallDebugHidden(groups: readonly WallDebugGroup[]): void {
    this.wallDebugHidden = new Set(groups);
    setWallDebugGroupVisibility(this.wallDebugLayer, this.wallDebugHidden);
    this.setWallDebugHover(null, null);
    this.emitter.emit('wallDebugChanged', this.getWallDebugState());
  }

  setRouteAreaRoomTypes(ids: readonly string[]): void {
    this.routeAreaRoomTypes = [...ids];
    this.routeAreaCache = null;
    this.cancelRouteAreaWait();
    if (this.routeAreaVisible) this.redrawRouteArea(true);
  }

  getRouteAreaRoomTypes(): string[] {
    return [...this.routeAreaRoomTypes];
  }

  getRouteArea(): RouteAreaView {
    const pageIndex = this.doc.pageIndex;
    const cal = this.getCalibration();
    const factor = cal ? 1 / cal.pageUnitsPerRealUnit : null;
    const rooms = this.doc.drawingHistory.getState().rooms;
    const types = JSON.stringify(this.routeAreaRoomTypes);
    const cache = this.routeAreaCache;
    if (cache && cache.rooms === rooms && cache.types === types && cache.pageIndex === pageIndex && cache.factor === factor) return cache.view;
    const area = computeRouteArea(Object.values(rooms), { roomTypeIds: this.routeAreaRoomTypes, mmPerPt: factor, pageIndex });
    const view = { area, warnings: routeAreaWarnings(area) };
    this.routeAreaCache = { rooms, types, pageIndex, factor, view };
    return view;
  }

  setRouteAreaVisible(visible: boolean): void {
    if (visible === this.routeAreaVisible) return;
    this.routeAreaVisible = visible;
    if (!visible) this.cancelRouteAreaWait();
    this.redrawRouteArea(visible);
    this.emitter.emit('routeAreaVisibleChanged', visible);
  }

  isRouteAreaVisible(): boolean {
    return this.routeAreaVisible;
  }

  isRouteAreaPending(): boolean {
    return this.routeAreaPending;
  }

  private redrawRouteArea(emit: boolean): void {
    if (!this.routeAreaVisible) {
      drawRouteArea(this.routeAreaLayer, null, [], 1 / this.world.scale.x);
      this.routeAreaDrawn = null;
      return;
    }
    const view = this.getRouteArea();
    const rooms = this.listRooms();
    drawRouteArea(this.routeAreaLayer, view, rooms, 1 / this.world.scale.x);
    this.routeAreaDrawn = { view, rooms };
    if (emit) this.emitter.emit('routeAreaChanged', view);
  }

  private cancelRouteAreaWait(): void {
    if (this.routeAreaTimer !== null) clearTimeout(this.routeAreaTimer);
    this.routeAreaTimer = null;
    if (this.routeAreaPending) {
      this.routeAreaPending = false;
      this.emitter.emit('routeAreaPendingChanged', false);
    }
  }

  private async refreshWallDebug(): Promise<void> {
    const token = ++this.wallDebugToken;
    const doc = this.doc;
    const handle = doc.pdfHandle;
    const calibration = doc.calibration;
    this.wallDebugData = null;
    this.wallDebugMessage = null;
    this.setWallDebugHover(null, null);
    drawWallDebug(this.wallDebugLayer, null, this.wallDebugHidden);
    if (this.wallDebugVisible && !handle) this.wallDebugMessage = 'Open a PDF first.';
    else if (this.wallDebugVisible && !calibration) this.wallDebugMessage = 'Calibrate the drawing first: the wall filter needs the scale.';
    if (!this.wallDebugVisible || !handle || !calibration) {
      this.wallDebugBusy = false;
      this.emitter.emit('wallDebugChanged', this.getWallDebugState());
      return;
    }
    this.wallDebugBusy = true;
    this.emitter.emit('wallDebugChanged', this.getWallDebugState());
    try {
      const pageIndex = doc.pageIndex;
      const info = handle.getPageInfo(pageIndex);
      const swap = info.rotationDegrees === 90 || info.rotationDegrees === 270;
      const bounds: [number, number, number, number] = [0, 0, swap ? info.heightPt : info.widthPt, swap ? info.widthPt : info.heightPt];
      const vectors = await handle.getVectorPaths(pageIndex);
      if (token !== this.wallDebugToken) return;
      const mmPerPt = 1 / calibration.pageUnitsPerRealUnit;
      const input = { segments: vectors.segments, segmentCount: vectors.segmentCount, bounds };
      const { reason } = filterWallSegments(input, mmPerPt, this.roomSettings.gapMm !== undefined ? { gapMm: this.roomSettings.gapMm } : {});
      this.wallDebugData = new WallDebugData(doc.fileName, pageIndex, vectors.segments, vectors.segmentCount, reason, mmPerPt, bounds);
      drawWallDebug(this.wallDebugLayer, this.wallDebugData, this.wallDebugHidden);
      if (vectors.truncated) this.wallDebugMessage = 'The page has more lines than the extraction limit: not every line is shown.';
    } catch (err) {
      if (token !== this.wallDebugToken) return;
      this.wallDebugMessage = `Wall lines failed: ${(err as Error).message}`;
    }
    this.wallDebugBusy = false;
    this.emitter.emit('wallDebugChanged', this.getWallDebugState());
  }

  private hoverWallLine(world: Vec2, screen: Vec2): void {
    const data = this.wallDebugData;
    if (!data || data.pageIndex !== this.doc.pageIndex) return;
    const index = data.nearest(world.x, world.y, WALL_DEBUG_HOVER_PX / this.world.scale.x, this.wallDebugHidden);
    this.setWallDebugHover(index, index === null ? null : screen);
  }

  private setWallDebugHover(index: number | null, screen: Vec2 | null): void {
    if (index === this.wallDebugHover && index === null) return;
    const changed = index !== this.wallDebugHover;
    this.wallDebugHover = index;
    if (changed) drawWallDebugHighlight(this.wallDebugLayer, this.wallDebugData, index, WALL_DEBUG_HIGHLIGHT_PX / this.world.scale.x);
    this.emitter.emit('wallLineHover', index !== null && this.wallDebugData ? this.wallDebugData.info(index) : null, screen);
  }

  /**
   * Detects the rooms of the current page in the worker behind `client`: one room per room label
   * with a name in the PDF text (label-driven detection, core's detectLabelledRooms). Regions
   * without a label are not rooms. The result is stored as ONE undo step (locked and hand-made
   * rooms stay). Needs a PDF and a calibration. `signal` cancels the job (rejects with RoomDetectionCancelled).
   */
  async detectRooms(
    client: RoomDetectionClient,
    options: { params?: Partial<RoomDetectionParams>; onProgress?: (fraction: number, phase: DetectAllPhase) => void; signal?: AbortSignal } = {},
  ): Promise<{ added: number; removed: number; adjusted: number; found: number; labels: number; missing: number; review: number } | null> {
    const doc = this.doc;
    const handle = doc.pdfHandle;
    const calibration = doc.calibration;
    if (!handle) {
      this.emitNotice('Open a PDF first.', 'warning');
      return null;
    }
    if (!calibration) {
      this.emitNotice('Calibrate the drawing first: room areas need the scale.', 'warning');
      return null;
    }
    const pageIndex = doc.pageIndex;
    const labels = readRoomLabelsFromText(await handle.getTextRuns(pageIndex)).filter((l) => l.name !== null);
    if (labels.length === 0) {
      this.emitNotice('No room names found in the text of this page. Use Fill room to place rooms by hand.', 'warning');
      return null;
    }
    const info = handle.getPageInfo(pageIndex);
    const swap = info.rotationDegrees === 90 || info.rotationDegrees === 270;
    const bounds: [number, number, number, number] = [0, 0, swap ? info.heightPt : info.widthPt, swap ? info.widthPt : info.heightPt];
    const data = await handle.getVectorPaths(pageIndex);
    const job = client.detectLabelled(
      {
        segments: data.segments,
        segmentCount: data.segmentCount,
        bounds,
        mmPerPt: 1 / calibration.pageUnitsPerRealUnit,
        params: { ...(this.roomSettings.gapMm !== undefined ? { gapMm: this.roomSettings.gapMm } : {}), ...options.params },
        targets: labels.map((l) => ({ anchor: l.anchor, printedM2: l.areaM2, bounds: l.bounds })),
      },
      { onProgress: options.onProgress },
    );
    const abort = (): void => job.cancel();
    options.signal?.addEventListener('abort', abort);
    try {
      const result = await job.promise;
      if (this.doc !== doc || this.doc.pageIndex !== pageIndex) {
        this.emitNotice('The page changed while rooms were detected. The result was dropped.', 'warning');
        return null;
      }
      const inputs: RoomInput[] = result.rooms.map((lr) => {
        const label = labels[lr.target]!;
        const others = [...lr.sharedWith].map((t) => labels[t]!).map((l) => [l.number, l.name].filter(Boolean).join(' '));
        return {
          pageIndex,
          polygon: lr.polygon,
          name: label.name,
          number: label.number,
          source: 'detected',
          locked: false,
          open: lr.open,
          confidence: lr.confidence,
          ...(label.areaM2 !== null ? { labelAreaM2: label.areaM2 } : {}),
          ...(label.details.length > 0 ? { details: label.details } : {}),
          ...(others.length > 0 ? { otherLabels: others } : {}),
        };
      });
      const { added, removed, adjusted, dropped } = this.applyDetectedRooms(pageIndex, inputs);
      const review = inputs.filter((r) => r.open || (r.labelAreaM2 !== undefined && roomAreaWarning(r, calibration) !== null)).length;
      return { added, removed, adjusted, found: added, labels: labels.length, missing: result.missing.length + dropped, review };
    } finally {
      options.signal?.removeEventListener('abort', abort);
    }
  }

  /** Page vectors and the wall filter cache for click-to-fill: the filter runs once per page, later clicks reuse it. */
  private roomFillCache: { doc: SketchDocument; pageIndex: number; input: WallCandidateSegments; cache: RoomDetectionCache } | null = null;
  private roomFillBusy = false;

  /**
   * Click-to-fill: makes one room of the closed area around `point` (one undo step, name and
   * number read from the PDF text). Runs on the main thread: the first click on a page also runs
   * the wall filter (0.1 to 3 s), later clicks on the page are fast. A click inside an existing
   * room only raises a notice.
   */
  fillRoomAtPoint(point: Vec2): void {
    void this.fillRoomAtPointAsync(point);
  }

  private async fillRoomAtPointAsync(point: Vec2): Promise<void> {
    if (this.roomFillBusy) return;
    const doc = this.doc;
    const handle = doc.pdfHandle;
    if (!handle) return this.emitNotice('Open a PDF first.', 'warning');
    const calibration = doc.calibration;
    if (!calibration) return this.emitNotice('Calibrate the drawing first: room areas need the scale.', 'warning');
    const pageIndex = doc.pageIndex;
    const existing = roomsAtPoint(this.listRooms(), point, pageIndex)[0];
    if (existing) this.selectRooms([existing.id]);
    if (existing) return this.emitNotice(`There is already a room here${existing.name ? `: ${existing.name}` : ''}.`, 'info');
    this.roomFillBusy = true;
    try {
      let cached = this.roomFillCache;
      if (!cached || cached.doc !== doc || cached.pageIndex !== pageIndex) {
        const info = handle.getPageInfo(pageIndex);
        const swap = info.rotationDegrees === 90 || info.rotationDegrees === 270;
        const data = await handle.getVectorPaths(pageIndex);
        const bounds: [number, number, number, number] = [0, 0, swap ? info.heightPt : info.widthPt, swap ? info.widthPt : info.heightPt];
        cached = this.roomFillCache = { doc, pageIndex, input: { segments: data.segments, segmentCount: data.segmentCount, bounds }, cache: {} };
      }
      // A label inside a room that is already placed belongs to that room: it neither names nor sizes the new room.
      const labels = readRoomLabelsFromText(await handle.getTextRuns(pageIndex)).filter((l) => roomsAtPoint(this.listRooms(), l.anchor, pageIndex).length === 0);
      const { fill, method, confidence } = detectRoomAtWithLabels(cached.input, point, 1 / calibration.pageUnitsPerRealUnit, labels, this.roomSettings.gapMm !== undefined ? { gapMm: this.roomSettings.gapMm } : {}, cached.cache);
      if (this.doc !== doc || this.doc.pageIndex !== pageIndex) return;
      // No closed walls around the click (the fill leaks out, or finds no free space there): a default
      // rectangle the user can drag into shape replaces the fill.
      const leaks = fill.flags.fillEmpty || (fill.flags.touchesRoiBorder && method === 'plain') || !polygonContainsPoint(fill.polygon, point);
      const half = CLICK_FILL_DEFAULT_ROOM_MM / 2 / (1 / calibration.pageUnitsPerRealUnit);
      const outline = leaks ? rectPolygon(point.x - half, point.y - half, point.x + half, point.y + half) : fill.polygon;
      // Click-to-fill never takes area from a room that is already placed: the outline loses the parts that other
      // rooms cover, and the new room is the piece under the click.
      const others = this.listRooms().filter((r) => r.pageIndex === pageIndex).map((r) => r.polygon);
      const pieces = others.length > 0 ? polygonDifference(outline, others) : [outline];
      const piece = pieces.find((p) => polygonContainsPoint(p, point));
      if (!piece) return this.emitNotice('Other rooms already cover this area.', 'warning');
      const fromFill = roomFromFill({ ...fill, polygon: piece }, pageIndex, 'click');
      const [labelled] = leaks ? [{ ...fromFill, open: true }] : withRoomLabels([{ ...fromFill, confidence: confidence, ...(method === 'bounded' ? { open: true } : {}) }], labels, calibration);
      const room = this.addRoom(labelled!, { keepOthers: true });
      if (!room) return this.emitNotice('Other rooms already cover this area.', 'warning');
      // The new room is selected, so its number and name can be typed in the Properties panel.
      this.selectRooms([room.id]);
      const area = roomAreaM2(room, calibration).toFixed(1);
      if (leaks) this.emitNotice(`No closed walls here: a room of ${area} m² was placed. Use Edit rooms to drag its corners into place.`, 'warning');
      else this.emitNotice(room.open ? `Room of ${area} m² added, but the area looks open. Check the outline.` : `Room${room.name ? ` ${room.name}` : ''} of ${area} m² added.`, room.open ? 'warning' : 'info');
    } catch (err) {
      this.emitNotice(`Room fill failed: ${(err as Error).message}`, 'warning');
    } finally {
      this.roomFillBusy = false;
    }
  }

  private notifyRoomsChanged(): void {
    this.markDirty();
    this.emitter.emit('roomsChanged');
  }

  /**
   * Reads room names and numbers from the PDF text of one page and copies them into freshly
   * detected rooms (core's withRoomLabels). Without a PDF the rooms come back unchanged;
   * without a calibration the label areas are not checked against the polygons.
   */
  async labelRooms(rooms: readonly RoomInput[], pageIndex: number = this.doc.pageIndex): Promise<RoomInput[]> {
    const handle = this.doc.pdfHandle;
    if (!handle || rooms.length === 0) return [...rooms];
    const labels = readRoomLabelsFromText(await handle.getTextRuns(pageIndex));
    return withRoomLabels(rooms, labels, this.getCalibration(pageIndex));
  }

  /**
   * Overlap plan for rooms that join a page. Rooms never overlap: the room with the higher priority
   * (locked or hand-made, then the detection confidence) keeps a shared area, an earlier room wins a
   * tie. Rooms in `ignore` are left out. Null without a calibration.
   */
  private planRoomOverlaps(pageIndex: number, incoming: readonly Room[], ignore: readonly string[] = []): RoomOverlapPlan | null {
    const calibration = this.getCalibration(pageIndex);
    if (!calibration) return null;
    const skip = new Set([...ignore, ...incoming.map((r) => r.id)]);
    const existing = Object.values(this.doc.drawingHistory.getState().rooms).filter((r) => r.pageIndex === pageIndex && !skip.has(r.id));
    return planRoomOverlaps(existing, incoming, 1 / calibration.pageUnitsPerRealUnit);
  }

  private noteAdjusted(count: number): void {
    if (count > 0) this.emitNotice(count === 1 ? 'One neighbouring room was adjusted so rooms do not overlap.' : `${count} neighbouring rooms were adjusted so rooms do not overlap.`, 'info');
  }

  /**
   * Adds one room (a click-to-fill result or a hand-drawn polygon) as one undo step. Rooms never
   * overlap: the new room is trimmed by rooms that rank higher, and rooms that rank lower are trimmed
   * by it (same undo step). Returns null when other rooms already cover the whole polygon.
   * With `keepOthers` the polygon is stored as it is and no other room changes: the caller has cut it free.
   */
  addRoom(input: RoomInput, options: { keepOthers?: boolean } = {}): Room | null {
    const room: Room = applyRoomTypeMatch({ ...input, id: roomId(this.doc.nextRoomSeq++) }, this.roomTypeLibrary);
    const plan = options.keepOthers ? null : this.planRoomOverlaps(room.pageIndex, [room]);
    if (plan && plan.dropped.length > 0) return null;
    const final = plan?.add[0] ?? room;
    const updated = plan?.update ?? [];
    const rooms = this.doc.drawingHistory.getState().rooms;
    this.doc.drawingHistory.execute(replaceRoomsCommand(`Create room ${room.id}`, updated.map((r) => rooms[r.id]!), [final, ...updated]));
    this.notifyRoomsChanged();
    this.noteAdjusted(updated.length);
    return final;
  }

  /**
   * Changes a room's name, number, polygon or flags as one undo step. A change of name, number or
   * polygon locks the room. Other rooms keep their shape: a new polygon loses the parts that other
   * rooms of the page cover (it wraps around them). Returns false for an unknown id, or when the
   * change would leave nothing of the room.
   */
  updateRoom(id: string, patch: RoomPatch): boolean {
    const rooms = this.doc.drawingHistory.getState().rooms;
    const before = rooms[id];
    if (!before) return false;
    let after = updateRoomFields(before, patch);
    if ('name' in patch) after = applyRoomTypeMatch(after, this.roomTypeLibrary);
    if (patch.polygon !== undefined) {
      const wrapped = wrapAroundRooms(after.polygon, this.otherRoomPolygons(id, before.pageIndex));
      if (!wrapped) {
        this.emitNotice('Other rooms already cover this area.', 'warning');
        return false;
      }
      if (wrapped !== after.polygon) after = { ...after, polygon: wrapped };
    }
    this.doc.drawingHistory.execute(updateRoomCommand(before, after));
    this.notifyRoomsChanged();
    return true;
  }

  /** Polygons of the rooms on the page other than `id`. */
  private otherRoomPolygons(id: string, pageIndex: number): RoomPolygon[] {
    return this.listRooms()
      .filter((r) => r.id !== id && r.pageIndex === pageIndex)
      .map((r) => r.polygon);
  }

  /** Dragged vertices that enter another room jump to that room's nearest edge (edit-room tool preview and commit). */
  private pushRoomVerticesOut(roomId: string, polygon: RoomPolygon, refs: readonly VertexRef[]): RoomPolygon {
    const room = this.doc.drawingHistory.getState().rooms[roomId];
    return room ? pushVerticesOut(polygon, refs, this.otherRoomPolygons(roomId, room.pageIndex)) : polygon;
  }

  /** Deletes rooms as one undo step. Unknown ids are ignored. */
  deleteRooms(ids: readonly string[]): void {
    const rooms = this.doc.drawingHistory.getState().rooms;
    const found = ids.map((id) => rooms[id]).filter((r): r is Room => r !== undefined);
    if (found.length === 0) return;
    this.doc.drawingHistory.execute(deleteRoomsCommand(found));
    this.notifyRoomsChanged();
  }

  /**
   * Stores the result of detect-all for one page as ONE undo step: rooms the user made or
   * changed stay, the other detected rooms of the page are replaced (core's mergeDetectedRooms).
   * Returns how many rooms were added and removed.
   */
  applyDetectedRooms(pageIndex: number, detected: readonly RoomInput[]): { added: number; removed: number; adjusted: number; dropped: number } {
    const rooms = this.doc.drawingHistory.getState().rooms;
    const plan = mergeDetectedRooms(Object.values(rooms), detected, pageIndex, () => roomId(this.doc.nextRoomSeq++));
    plan.add = plan.add.map((room) => applyRoomTypeMatch(room, this.roomTypeLibrary));
    if (plan.add.length === 0 && plan.remove.length === 0) return { added: 0, removed: 0, adjusted: 0, dropped: 0 };
    const removed = plan.remove.map((id) => rooms[id]!);
    // The new rooms and the rooms that stay must not overlap: the more confident room keeps a shared area.
    const overlap = this.planRoomOverlaps(pageIndex, plan.add, plan.remove);
    const add = overlap?.add ?? plan.add;
    const updated = overlap?.update ?? [];
    this.doc.drawingHistory.execute(replaceRoomsCommand(`Detect rooms on page ${pageIndex + 1}`, [...removed, ...updated.map((r) => rooms[r.id]!)], [...add, ...updated]));
    this.notifyRoomsChanged();
    return { added: add.length, removed: removed.length, adjusted: updated.length, dropped: overlap?.dropped.length ?? 0 };
  }

  exportProject(): ProjectDocument {
    return this.serializeDocument(this.doc);
  }

  /** Like exportProject for any open document, active or not. null when no open document has this id. */
  exportProjectOf(documentId: string): ProjectDocument | null {
    const target = this.documents.find((d) => d.id === documentId);
    return target ? this.serializeDocument(target) : null;
  }

  getProjectUuid(): string | null {
    return this.doc.projectUuid;
  }

  /** Stores the project id that exportToPdf wrote into a saved file. Call it after the write succeeded and before markSaved. Without a projectUuid, keeps the document's id and only records whether the file holds it (opts.inFile, true by default). */
  commitProjectUuid(documentId: string, projectUuid?: string, opts: { inFile?: boolean } = {}): void {
    if (projectUuid !== undefined && !isProjectUuid(projectUuid)) throw new Error('commitProjectUuid: projectUuid is not a lowercase UUID');
    const target = this.documents.find((d) => d.id === documentId);
    if (!target) return;
    if (projectUuid !== undefined) target.projectUuid = projectUuid;
    if (target.projectUuid === null) return;
    target.projectUuidInFile = opts.inFile ?? true;
    this.emitter.emit('documentsChanged', this.getDocuments());
  }

  private serializeDocument(doc: SketchDocument, projectUuidOverride?: string): ProjectDocument {
    const state = doc.drawingHistory.getState();
    const projectUuid = projectUuidOverride ?? doc.projectUuid;
    return serializeProject({
      networkTypes: doc.networkTypes,
      segments: Object.values(state.segments),
      fittings: Object.values(state.fittings),
      stamps: Object.values(state.stamps),
      portGroups: doc.portGroups,
      annotations: Object.values(state.annotations),
      customStampDefinitions: customStampDefinitionsToSave(doc.customStampDefinitions, Object.values(state.stamps)),
      terminalCapacities: Object.fromEntries(doc.terminalCapacities),
      networkSizing: doc.networkSizing.filter((entry) => state.stamps[entry.startStampId] !== undefined).map((entry) => structuredClone(entry)),
      circuits: Object.values(state.circuits),
      panels: Object.values(state.panels),
      panelSections: Object.values(state.panelSections),
      circuitTypes: doc.circuitTypes,
      stampLabelLayouts: doc.stampLabelLayouts,
      schematics: this.liveSchematics(doc),
      schematicProjectFields: doc.schematicProjectFields,
      rooms: Object.values(state.rooms),
      calibrations: Object.fromEntries([...doc.calibrations].map(([pageIndex, calibration]) => [String(pageIndex), calibration])),
      roomTypes: this.usedRoomTypes(doc, Object.values(state.rooms)),
      roomNeeds: this.usedRoomNeeds(doc),
      ...(doc.ceilingHeightMm !== undefined ? { ceilingHeightMm: doc.ceilingHeightMm } : {}),
      ...(projectUuid !== null ? { projectUuid } : {}),
      roomTypeCeilingHeightsMm: { ...doc.roomTypeCeilingHeightsMm },
    }) as unknown as ProjectDocument;
  }

  /** The room types the rooms use, as the user library has them now (or the file's copy when the library lacks one), for the save file. */
  private usedRoomTypes(doc: SketchDocument, rooms: readonly Room[]): RoomType[] {
    const ids = [...new Set(rooms.flatMap((r) => (r.roomTypeId ? [r.roomTypeId] : [])))];
    return ids.flatMap((id) => {
      const type = this.resolveRoomType(doc, id);
      return type ? [type] : [];
    });
  }

  /** The own needs that the saved room types use, as the user library has them now (or the file's copy when the library lacks one), for the save file. */
  private usedRoomNeeds(doc: SketchDocument): RoomNeed[] {
    return [...this.usedRoomNeedIds(doc)].flatMap((id) => {
      const need = this.roomNeedLibrary.find((n) => n.id === id) ?? doc.roomNeeds.find((n) => n.id === id);
      return need ? [need] : [];
    });
  }

  /**
   * Loads a saved project, running it through core's schema migration first
   * (see decisions log 2026-09-06). Throws core's ProjectLoadError on a
   * malformed document — callers should catch it for a user-facing message.
   *
   * Restores segments/fittings/network types, plus every placed stamp that
   * carries a `definitionId` (placed from the stamp palette) — its art is
   * re-fetched via `resolveIconBitmap`, the same layering `StampsPanel` uses,
   * so `SketchScene` never owns a fetch call itself. A stamp with no
   * `definitionId` (an ad hoc uploaded PNG/SVG) has no image bytes saved
   * anywhere, so it cannot be rebuilt and is left out of the restored scene —
   * a disclosed gap, not a silent failure. Omitting `resolveIconBitmap`
   * restores everything except stamps, same as before this method could
   * rebuild sprites (e.g. call sites that don't yet wire the callback).
   *
   * Rebuilding a sprite per stamp awaits an icon fetch, so this method is
   * async — and the active document can change mid-await if the user
   * switches tabs. The target document is captured once up front and every
   * mutation goes through that captured reference, never a fresh `this.doc`
   * read, so a tab switch mid-load can't spill restored state into the wrong
   * document. Scene-wide notifications (redraw, dirty/clean, `projectLoaded`)
   * only fire if that document is still the active one when the load
   * finishes; otherwise the restored state sits ready and is picked up
   * normally via `documentActivated` the next time the user switches back.
   */
  async loadProjectFromJson(raw: unknown, resolveIconBitmap?: IconBitmapResolver): Promise<void> {
    await this.loadProjectInto(this.doc, raw, resolveIconBitmap);
  }

  private async loadProjectInto(target: SketchDocument, raw: unknown, resolveIconBitmap?: IconBitmapResolver): Promise<void> {
    const doc = loadProject(raw as Record<string, unknown>);

    target.drawingHistory.clear();
    target.drawingHistory.setLiveState({
      segments: Object.fromEntries(doc.segments.map((s) => [s.id, s])),
      fittings: Object.fromEntries(doc.fittings.map((f) => [f.id, f])),
      stamps: Object.fromEntries(doc.stamps.map((s) => [s.id, s])),
      annotations: Object.fromEntries(doc.annotations.map((a) => [a.id, a])),
      circuits: Object.fromEntries(doc.circuits.map((c) => [c.id, c])),
      panels: Object.fromEntries(doc.panels.map((p) => [p.id, p])),
      panelSections: Object.fromEntries(doc.panelSections.map((s) => [s.id, s])),
      rooms: Object.fromEntries(doc.rooms.map((r) => [r.id, r])),
    });
    target.networkTypes.splice(0, target.networkTypes.length, ...(doc.networkTypes.length > 0 ? doc.networkTypes : [DEFAULT_NETWORK_TYPE]));
    target.portGroups.splice(0, target.portGroups.length, ...doc.portGroups);
    target.customStampDefinitions.splice(0, target.customStampDefinitions.length, ...doc.customStampDefinitions);
    target.circuitTypes.splice(0, target.circuitTypes.length, ...doc.circuitTypes);
    target.stampLabelLayouts = doc.stampLabelLayouts;
    clearStampLabels(target.labelNodes);
    target.schematics.splice(0, target.schematics.length, ...doc.schematics);
    for (const key of Object.keys(target.schematicProjectFields)) delete target.schematicProjectFields[key];
    Object.assign(target.schematicProjectFields, doc.schematicProjectFields);
    // The file's copies get the checks of the user library: a bad area per person or demand is dropped.
    target.roomTypes.splice(0, target.roomTypes.length, ...(parseRoomTypes(doc.roomTypes) ?? []));
    target.roomNeeds.splice(0, target.roomNeeds.length, ...(parseRoomNeeds(doc.roomNeeds) ?? []));
    target.ceilingHeightMm = doc.ceilingHeightMm;
    const previousProjectUuid = target.projectUuid;
    const previousProjectUuidInFile = target.projectUuidInFile;
    target.projectUuid = ensureProjectUuid(doc.projectUuid ?? null, () => crypto.randomUUID());
    target.projectUuidInFile = typeof doc.projectUuid === 'string';
    for (const key of Object.keys(target.roomTypeCeilingHeightsMm)) delete target.roomTypeCeilingHeightsMm[key];
    Object.assign(target.roomTypeCeilingHeightsMm, doc.roomTypeCeilingHeightsMm);
    target.calibrations.clear();
    for (const [pageIndex, calibration] of Object.entries(doc.calibrations)) target.calibrations.set(Number(pageIndex), calibration);
    target.terminalCapacities.clear();
    for (const [elementId, capacity] of Object.entries(doc.terminalCapacities)) {
      target.terminalCapacities.set(elementId, capacity);
    }
    target.networkSizing = (doc.networkSizing ?? []).map((entry) => structuredClone(entry));
    // The solve itself isn't persisted (see ProjectDocument's terminalCapacities doc
    // comment) — clear the stale overlay from before the load. If target is the
    // active document, syncDrawingLayer below immediately recomputes it fresh
    // against the just-loaded topology (see recomputeFlow); otherwise it stays
    // cleared until that document is activated or next edited.
    target.lastFlowResult = null;
    target.flowOverlayActive = false;
    for (const child of target.flowLabelLayer.removeChildren()) child.destroy();

    let maxRoomSeq = 0;
    for (const room of doc.rooms) {
      const numericSuffix = /^room-(\d+)$/.exec(room.id)?.[1];
      if (numericSuffix) maxRoomSeq = Math.max(maxRoomSeq, Number(numericSuffix));
    }
    target.nextRoomSeq = Math.max(target.nextRoomSeq, maxRoomSeq + 1);

    let maxAnnotationSeq = 0;
    for (const annotation of doc.annotations) {
      const numericSuffix = /^annotation-(\d+)$/.exec(annotation.id)?.[1];
      if (numericSuffix) maxAnnotationSeq = Math.max(maxAnnotationSeq, Number(numericSuffix));
    }
    target.nextAnnotationSeq = Math.max(target.nextAnnotationSeq, maxAnnotationSeq + 1);

    let maxSegmentSeq = 0;
    for (const segment of doc.segments) {
      const numericSuffix = /^segment-(\d+)$/.exec(segment.id)?.[1];
      if (numericSuffix) maxSegmentSeq = Math.max(maxSegmentSeq, Number(numericSuffix));
    }
    target.nextSegmentSeq = Math.max(target.nextSegmentSeq, maxSegmentSeq + 1);

    let maxFittingSeq = 0;
    for (const fitting of doc.fittings) {
      const numericSuffix = /^fitting-(\d+)$/.exec(fitting.id)?.[1];
      if (numericSuffix) maxFittingSeq = Math.max(maxFittingSeq, Number(numericSuffix));
    }
    target.nextFittingSeq = Math.max(target.nextFittingSeq, maxFittingSeq + 1);

    let maxCircuitSeq = 0;
    for (const circuit of doc.circuits) {
      const numericSuffix = /^circuit-(\d+)$/.exec(circuit.id)?.[1];
      if (numericSuffix) maxCircuitSeq = Math.max(maxCircuitSeq, Number(numericSuffix));
    }
    target.nextCircuitSeq = Math.max(target.nextCircuitSeq, maxCircuitSeq + 1);

    let maxPanelSeq = 0;
    for (const panel of doc.panels) {
      const numericSuffix = /^panel-(\d+)$/.exec(panel.id)?.[1];
      if (numericSuffix) maxPanelSeq = Math.max(maxPanelSeq, Number(numericSuffix));
    }
    target.nextPanelSeq = Math.max(target.nextPanelSeq, maxPanelSeq + 1);

    let maxPanelSectionSeq = 0;
    for (const section of doc.panelSections) {
      const numericSuffix = /^panel-section-(\d+)$/.exec(section.id)?.[1];
      if (numericSuffix) maxPanelSectionSeq = Math.max(maxPanelSectionSeq, Number(numericSuffix));
    }
    target.nextPanelSectionSeq = Math.max(target.nextPanelSectionSeq, maxPanelSectionSeq + 1);

    let maxPanelAccessorySeq = 0;
    for (const panel of doc.panels) {
      for (const accessory of panel.accessories) {
        const numericSuffix = /^panel-accessory-(\d+)$/.exec(accessory.id)?.[1];
        if (numericSuffix) maxPanelAccessorySeq = Math.max(maxPanelAccessorySeq, Number(numericSuffix));
      }
    }
    target.nextPanelAccessorySeq = Math.max(target.nextPanelAccessorySeq, maxPanelAccessorySeq + 1);

    destroyStampEntries(target.stamps.values(), this.stampTexturesUsedOutside(target));
    target.stamps.clear();
    target.stampsLayer.removeChildren();

    let maxStampSeq = 0;
    // One texture per stamp definition, shared by every stamp placed from it (as setDefinitionArtwork does).
    const texturesByDefinition = new Map<string, Texture>();
    for (const stampData of doc.stamps) {
      const numericSuffix = /^stamp-(\d+)$/.exec(stampData.id)?.[1];
      if (numericSuffix) maxStampSeq = Math.max(maxStampSeq, Number(numericSuffix));

      if (!stampData.definitionId || !resolveIconBitmap) continue; // ad hoc upload, or no resolver wired — leave it out, see doc comment above
      const definition = getStampDefinition(stampData.definitionId, target.customStampDefinitions);
      if (!definition) continue; // stamp library changed since this project was saved

      let texture = texturesByDefinition.get(definition.id);
      if (!texture) {
        texture = textureFromImageBitmap(await resolveIconBitmap(definition));
        texturesByDefinition.set(definition.id, texture);
      }
      const sprite = new Sprite(texture);
      sprite.anchor.set(0.5); // matches placeStamp's pivot convention
      const baseScale = computeStampBaseScale(stampData.nativeWidth, stampData.nativeHeight, texture);
      applyTransformToSprite(sprite, stampData.transform, baseScale);
      applyStampColor(sprite, texture, stampData.color);
      target.stamps.set(stampData.id, { sprite, baseScale, baseTexture: texture });
      target.stampsLayer.addChild(sprite);
    }
    target.nextStampSeq = Math.max(target.nextStampSeq, maxStampSeq + 1);
    target.isDirty = false;

    if (target === this.doc) {
      this.syncDrawingLayer();
      this.redrawOverlay();
      this.emitter.emit('documentsChanged', this.getDocuments());
      this.emitter.emit('projectLoaded');
      this.emitter.emit('roomsChanged');
    } else if (target.projectUuid !== previousProjectUuid || target.projectUuidInFile !== previousProjectUuidInFile) {
      this.emitter.emit('documentsChanged', this.getDocuments());
    }
  }

  /**
   * Writes the current domain model into a PDF, both as the authoritative
   * project JSON (a document-level embedded file, so a single .pdf carries
   * the whole project) and as real, editable PDF annotation objects for
   * segments/fittings/stamps — kept in sync with the domain model rather
   * than recreated wholesale on every save (see core/pdfSync.ts's
   * planPdfSync). A domain object's own id is used verbatim as its
   * annotation's id, so it can be correlated again on the next open with no
   * separate mapping table (decisions log 2026-09-06).
   *
   * Writes the document that owns `handle`, whichever document is active —
   * stamp extraction yields to the browser, so the user can switch tabs
   * mid-save. Does not clear the unsaved-changes marker: pass the returned
   * receipt to markSaved once the bytes are actually on disk.
   *
   * opts.projectUuid writes that id into the file without committing it; see commitProjectUuid.
   */
  async exportToPdf(handle: PdfDocumentHandle, opts: { projectUuid?: string } = {}): Promise<PdfExportReceipt> {
    const doc = this.documentOwning(handle);
    const domainEntries = this.domainSyncEntries(doc);
    const observed = await this.observedAnnotations(handle, doc);
    const plan = planPdfSync(domainEntries, observed, doc.pdfSyncIds);

    for (const id of plan.toDelete) {
      await handle.deleteAnnotation(id);
      doc.pdfSyncIds.delete(id);
    }
    for (const id of plan.toUpdate) {
      // The interface has no "update in place" — an update is a delete then
      // recreate under the same id.
      await handle.deleteAnnotation(id);
      await this.writeAnnotationForId(handle, id, doc);
    }
    for (const id of plan.toCreate) {
      await this.writeAnnotationForId(handle, id, doc);
      doc.pdfSyncIds.add(id);
    }

    const editSeq = doc.editSeq;
    await handle.setEmbeddedFile(EMBEDDED_PROJECT_FILENAME, new TextEncoder().encode(JSON.stringify(this.serializeDocument(doc, opts.projectUuid))));
    return { documentId: doc.id, editSeq };
  }

  /**
   * Opens a PDF: loads its embedded project JSON (if any) as the domain
   * model, then compares that domain model against what the PDF's own
   * annotations actually show right now. MepApp's confirmed reconciliation
   * policy (2026-09-06) is to flag drift/missing annotations and let the
   * user choose what to do — this method never silently overwrites either
   * side; the caller decides how to act on the returned report (e.g. an "N
   * annotations changed since last save" review panel).
   */
  async loadFromPdf(handle: PdfDocumentHandle, resolveIconBitmap?: IconBitmapResolver): Promise<ReconciliationReport> {
    const doc = this.documentOwning(handle);
    const embedded = await handle.getEmbeddedFile(EMBEDDED_PROJECT_FILENAME);
    if (embedded) {
      await this.loadProjectInto(doc, JSON.parse(new TextDecoder().decode(embedded)), resolveIconBitmap);
    }
    const previousProjectUuid = doc.projectUuid;
    const previousProjectUuidInFile = doc.projectUuidInFile;
    doc.projectUuid = ensureProjectUuid(doc.projectUuid, () => crypto.randomUUID());
    if (!embedded) doc.projectUuidInFile = false;
    if (doc.projectUuid !== previousProjectUuid || doc.projectUuidInFile !== previousProjectUuidInFile) {
      this.emitter.emit('documentsChanged', this.getDocuments());
    }

    const domainEntries = this.domainSyncEntries(doc);
    const observed = await this.observedAnnotations(handle, doc);
    const report = reconcilePdfSync(domainEntries, observed);

    doc.pdfSyncIds = new Set([...report.matchedIds, ...report.drifted.map((d) => d.id)]);
    return report;
  }

  /** The open document whose PDF is `handle` — exportToPdf/loadFromPdf span awaits, so they pin their document up front instead of reading the active one. */
  private documentOwning(handle: PdfDocumentHandle): SketchDocument {
    const owner = this.documents.find((d) => d.pdfHandle === handle);
    if (!owner) throw new Error('This PDF is not open in any document.');
    return owner;
  }

  /** The observed annotations of every page a domain element uses (plus page 0), so an annotation on page 2 is matched by id instead of planned as a new create. */
  private async observedAnnotations(handle: PdfDocumentHandle, doc: SketchDocument): Promise<SyncedGeometry[]> {
    const state = doc.drawingHistory.getState();
    const pages = [
      ...Object.values(state.segments).map((segment) => segment.pageIndex),
      ...Object.values(state.stamps).map((data) => data.pageIndex),
      ...Object.values(state.annotations).map((annotation) => annotation.pageIndex),
    ];
    const observed: SyncedGeometry[] = [];
    for (const page of syncPages(pages, handle.getPageCount())) {
      const annotations = await handle.listAnnotations(page);
      observed.push(...annotations.map(annotationSyncEntry).filter((e): e is SyncedGeometry => e !== null));
    }
    return observed;
  }

  /** Fittings are deliberately excluded — they're editing-view-only (visible for the chain being drawn or selected, see computeVisibleFittingIds) and never written into the exported PDF. */
  private domainSyncEntries(doc: SketchDocument): SyncedGeometry[] {
    const state = doc.drawingHistory.getState();
    const entries: SyncedGeometry[] = [];
    for (const segment of Object.values(state.segments)) {
      const [a, b] = segment.geometry;
      if (!a || !b) continue;
      entries.push({ id: segment.id, geometry: { ax: round(a.x), ay: round(a.y), bx: round(b.x), by: round(b.y) } });
    }
    for (const data of Object.values(state.stamps)) {
      const bounds = this.stampWorldBounds(data);
      entries.push({
        id: data.id,
        geometry: { x: round(bounds.minX), y: round(bounds.minY), rotationDegrees: round(data.transform.rotationDegrees) },
      });
    }
    for (const annotation of Object.values(state.annotations)) {
      entries.push({ id: annotation.id, geometry: domainAnnotationGeometry(annotation.geometry) });
    }
    return entries;
  }

  private stampWorldBounds(data: PlacedStamp): { minX: number; minY: number; maxX: number; maxY: number } {
    const halfWidth = (data.nativeWidth / 2) * data.transform.scale.x;
    const halfHeight = (data.nativeHeight / 2) * data.transform.scale.y;
    const corners = [
      { x: -halfWidth, y: -halfHeight },
      { x: halfWidth, y: -halfHeight },
      { x: halfWidth, y: halfHeight },
      { x: -halfWidth, y: halfHeight },
    ].map((local) => {
      const r = rotatePointAround(local, { x: 0, y: 0 }, data.transform.rotationDegrees);
      return { x: r.x + data.transform.position.x, y: r.y + data.transform.position.y };
    });
    return {
      minX: Math.min(...corners.map((c) => c.x)),
      minY: Math.min(...corners.map((c) => c.y)),
      maxX: Math.max(...corners.map((c) => c.x)),
      maxY: Math.max(...corners.map((c) => c.y)),
    };
  }

  private async writeAnnotationForId(handle: PdfDocumentHandle, id: string, doc: SketchDocument): Promise<void> {
    const state = doc.drawingHistory.getState();
    const segment = state.segments[id];
    if (segment) {
      const [a, b] = segment.geometry;
      const visuals = this.resolveNetworkTypeVisuals(segment.networkTypeId, doc);
      const colorRGBA: [number, number, number, number] = [
        ((visuals.color >> 16) & 0xff) / 255,
        ((visuals.color >> 8) & 0xff) / 255,
        (visuals.color & 0xff) / 255,
        1,
      ];
      await handle.addAnnotation({
        id,
        kind: 'line',
        pageIndex: segment.pageIndex,
        geometry: { kind: 'line', from: a, to: b },
        style: { colorRGBA, strokeWidthPt: visuals.lineWidthPt },
      });
      return;
    }
    const stampEntry = doc.stamps.get(id);
    const stampData = state.stamps[id];
    if (stampEntry && stampData) {
      // Extracting the live sprite directly comes back fully blank whenever
      // it's placed away from world origin: PixiJS's extract sizes the output
      // to the target's local (untranslated) bounds but still renders it
      // through its full world transform, so the placed sprite's actual
      // pixels land outside that small viewport and nothing is captured.
      // A same-texture/rotation/scale clone left at position (0,0) — never
      // added to any container — sidesteps the translation issue, but extract
      // treats its `target` as a render-group root, and a root's OWN local
      // transform (rotation/scale included, not just position) is never
      // applied to itself — only to descendants (see getLocalBounds's isRoot
      // branch). So a rotated extractionSprite passed directly as `target`
      // extracts un-rotated at native pixel size, which is exactly what a
      // rotated stamp did: right image, wrong orientation and aspect ratio.
      // Nesting it one level inside a bare Container root sidesteps that too
      // — the rotation/scale now lives on a non-root descendant, so both the
      // bounds calc and the actual render pick it up. The extracted PNG still
      // reflects rotation baked into its pixels — the adapter does not
      // rotate pngBytes itself (see AnnotationGeometry's 'stamp' doc comment
      // in @mepapp/pdf-engine).
      // stampEntry.sprite.scale bakes in computeStampBaseScale's 300-DPI-source
      // -> PDF-point conversion (~0.24) — copying it here would extract the PNG
      // at that same shrunk pixel density, discarding the source art's real
      // resolution before it ever reaches the PDF (see round-trip
      // investigation, issue 1: stamps came out pixelated at ~72 DPI
      // equivalent). Using only transform.scale (the user's own resize factor,
      // 1 unless they've dragged a resize handle) keeps the extraction at the
      // source texture's native pixel density regardless of its physical
      // placement size — the annotation's Rect (from stampWorldBounds below)
      // is what carries the physical size into the PDF.
      const pageInfo = handle.getPageInfo(stampData.pageIndex);
      const extractionSprite = new Sprite(stampEntry.sprite.texture);
      extractionSprite.anchor.set(0.5);
      // Also compensates for the destination page's own /Rotate (see issue 3:
      // Test_doc.pdf's stamp came out deformed/misrotated) — the stamp image
      // is drawn into the page's unrotated space, and a viewer then turns the
      // whole page by /Rotate for display, so the baked-in pixels are turned
      // back by that same amount here.
      extractionSprite.rotation = stampEntry.sprite.rotation - (pageInfo.rotationDegrees * Math.PI) / 180;
      extractionSprite.scale.set(stampData.transform.scale.x, stampData.transform.scale.y);
      const extractionRoot = new Container();
      extractionRoot.addChild(extractionSprite);
      const pngBytes = dataUrlToBytes(await this.app.renderer.extract.base64({ target: extractionRoot, format: 'png' }));
      extractionRoot.destroy(); // the shared texture is owned by stampEntry.sprite, not extractionSprite — never { children: true, texture: true } here
      const bounds = this.stampWorldBounds(stampData);
      await handle.addAnnotation({
        id,
        kind: 'stamp',
        pageIndex: stampData.pageIndex,
        geometry: {
          kind: 'stamp',
          position: { x: bounds.minX, y: bounds.minY },
          widthPt: bounds.maxX - bounds.minX,
          heightPt: bounds.maxY - bounds.minY,
          rotationDegrees: stampData.transform.rotationDegrees,
          pngBytes,
        },
      });
      return;
    }
    const annotation = state.annotations[id];
    if (annotation) {
      await handle.addAnnotation({ id, kind: annotation.geometry.kind, pageIndex: annotation.pageIndex, geometry: annotation.geometry });
    }
  }

  /**
   * Benchmark-only: fills the scene with `count` placeholder rectangles (a
   * shared 1x1 white texture, tinted, no real stamp art) scattered across
   * [0,areaWidth] x [0,areaHeight]. Exists to drive Step 3's frame-rate/
   * object-count load test without needing 3000 real stamp images — see the
   * Stack Study plan, which explicitly allows placeholder shapes here since
   * this step measures redraw cost, not rendering fidelity. Never called from
   * normal UI code.
   */
  debugPopulateForBenchmark(count: number, areaWidth: number, areaHeight: number): void {
    // Bypasses the undo history entirely (a direct setLiveState merge, not N execute() calls) — this is placeholder load for a redraw-cost benchmark, not a real placement, and was never undoable before stamps moved into DrawingState either.
    const newStamps: Record<string, PlacedStamp> = {};
    for (let i = 0; i < count; i++) {
      const id = `bench-${this.doc.nextStampSeq++}`;
      const nativeWidth = 40 + Math.random() * 40;
      const nativeHeight = 40 + Math.random() * 40;
      const data: PlacedStamp = {
        id,
        category: 'terminal', // arbitrary — this is placeholder art for a redraw-cost benchmark, not a real placement
        transform: {
          position: { x: Math.random() * areaWidth, y: Math.random() * areaHeight },
          rotationDegrees: Math.random() * 360,
          scale: { x: 1, y: 1 },
        },
        nativeWidth,
        nativeHeight,
        ports: [],
        pageIndex: this.doc.pageIndex,
      };
      newStamps[id] = data;
      const sprite = new Sprite(Texture.WHITE);
      sprite.anchor.set(0.5);
      sprite.tint = Math.floor(Math.random() * 0xffffff);
      const baseScale = { x: nativeWidth, y: nativeHeight }; // Texture.WHITE is 1x1
      applyTransformToSprite(sprite, data.transform, baseScale);
      this.doc.stamps.set(id, { sprite, baseScale, baseTexture: Texture.WHITE });
      this.doc.stampsLayer.addChild(sprite);
    }
    const state = this.doc.drawingHistory.getState();
    this.doc.drawingHistory.setLiveState({ ...state, stamps: { ...state.stamps, ...newStamps } });
  }

  /** Programmatic rotate (e.g. a "rotate 90°" button) — same absolute-recompute path as drag rotation. */
  /**
   * Instant (non-drag) rotate-by-delta for the current selection — the
   * rail's Rotate flyout button. Was stamp-only until this covered
   * annotations too: this.getSelection() only ever returns stamps (kept
   * stamp-only by design, see the Properties panel's read model), so this
   * previously silently no-opped for an annotation-only selection even
   * though the drag-rotate handle (onPointerMove's 'rotate-selection' case)
   * already rotated annotations correctly. Mirrors that gesture's pivot
   * (the selection's own bounds centroid) and Transaction usage, just
   * committed in one shot instead of per pointermove frame.
   */
  rotateSelectionBy(deltaDegrees: number): void {
    if (this.doc.selectedIds.size === 0) return;
    const state = this.doc.drawingHistory.getState();
    const selectedRefs: SelectableRef[] = [...this.doc.selectedIds].map((id) => this.selectableRefForId(id, state));
    const pivotPoints = selectedRefs
      .map((ref) => this.resolveSelectableBoundsWorld(ref, state))
      .filter((b): b is NonNullable<typeof b> => b !== null)
      .map((b) => ({ x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 }));
    if (pivotPoints.length === 0) return;
    const pivot = centroid(pivotPoints);

    const stampSnapshot = this.getSelection().map((s) => ({ id: s.id, transform: s.transform }));
    const rotated = stampSnapshot.length > 0 ? multiRotate(stampSnapshot.map((s) => s.transform), deltaDegrees) : [];
    const annotationIds = [...this.doc.selectedIds].filter((id) => state.annotations[id]);

    if (stampSnapshot.length > 0 || annotationIds.length > 0) {
      const tx = new Transaction(this.doc.drawingHistory, 'Rotate selection');
      tx.update((s) => {
        const stamps = { ...s.stamps };
        const rotatedIds: string[] = [];
        stampSnapshot.forEach((item, i) => {
          if (!stamps[item.id]) return;
          stamps[item.id] = markAutoPlacedMoved({ ...stamps[item.id], transform: rotated[i] });
          rotatedIds.push(item.id);
        });
        const annotations = { ...s.annotations };
        for (const id of annotationIds) {
          annotations[id] = { ...annotations[id], geometry: rotateAnnotationGeometry(annotations[id].geometry, pivot, deltaDegrees) };
        }
        return this.applyConnectivityCascade({ ...s, stamps, annotations }, this.stampPortConnectionPoints(rotatedIds, stamps));
      });
      tx.commit();
      this.syncDrawingLayer();
    }

    this.redrawOverlay();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /** Typed-degree entry: free-form, no snapping, single-selection only. */
  setSelectedRotationDegrees(degrees: number): void {
    if (this.doc.selectedIds.size !== 1) return;
    const [id] = this.doc.selectedIds;
    const current = this.doc.drawingHistory.getState().stamps[id]?.transform;
    if (!current) return;
    this.applyStampTransform(id, { ...current, rotationDegrees: normalizeDegrees(degrees) }, `Rotate stamp ${id}`);
    this.redrawOverlay();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /** Typed-position entry (Properties panel X/Y fields): single-selection only, same pattern as setSelectedRotationDegrees. */
  setSelectedPosition(position: Vec2): void {
    if (this.doc.selectedIds.size !== 1) return;
    const [id] = this.doc.selectedIds;
    const current = this.doc.drawingHistory.getState().stamps[id]?.transform;
    if (!current) return;
    this.applyStampTransform(id, { ...current, position }, `Move stamp ${id}`);
    this.redrawOverlay();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /**
   * Shared plumbing for a selection-wide stamp field edit (Properties panel,
   * single or multi-select) — patches every currently-selected stamp with
   * `mutate`, as one undo step. No-ops if the selection has no stamps.
   */
  private applyToSelectedStamps(mutate: (data: PlacedStamp) => PlacedStamp, description: string): void {
    const state = this.doc.drawingHistory.getState();
    const stampIds = [...this.doc.selectedIds].filter((id) => state.stamps[id]);
    if (stampIds.length === 0) return;
    const tx = new Transaction(this.doc.drawingHistory, description);
    tx.update((s) => {
      const stamps = { ...s.stamps };
      for (const id of stampIds) stamps[id] = markAutoPlacedMoved(mutate(stamps[id]));
      return this.applyConnectivityCascade({ ...s, stamps }, this.stampPortConnectionPoints(stampIds, stamps));
    });
    tx.commit();
    this.syncDrawingLayer();
    this.redrawOverlay();
    this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /** Absolute rotation set across the whole selection (Properties panel's typed Rotation field) — distinct from rotateSelectionBy's delta/orbit-around-centroid behavior used by the ±90° nudge buttons. */
  setRotationForSelection(degrees: number): void {
    const normalized = normalizeDegrees(degrees);
    this.applyToSelectedStamps((d) => ({ ...d, transform: { ...d.transform, rotationDegrees: normalized } }), 'Set rotation');
  }

  /** Per-instance tint across the whole selection — see PlacedStamp.color. */
  setColorForSelection(color: string): void {
    this.applyToSelectedStamps((d) => ({ ...d, color }), 'Set color');
  }

  /** Uniform scale factor (1 = 100%) across the whole selection — see PlacedStamp/Transform2D.scale. */
  setScaleForSelection(factor: number): void {
    this.applyToSelectedStamps((d) => ({ ...d, transform: { ...d.transform, scale: { x: factor, y: factor } } }), 'Set scale');
  }

  /** Same custom-property write as setStampProperty, generalized across the whole selection. */
  setStampPropertyForSelection(name: string, value: string | number): void {
    this.applyToSelectedStamps((d) => ({ ...d, properties: { ...d.properties, [name]: value } }), 'Set property');
  }

  /** Same (non-undoable — see setTerminalCapacity) capacity write, generalized across the whole selection. Marks dirty when a value changes. */
  setCapacityForSelection(capacity: number): void {
    const state = this.doc.drawingHistory.getState();
    let changed = false;
    for (const id of this.doc.selectedIds) {
      if (!state.stamps[id]) continue;
      if ((this.doc.terminalCapacities.get(id) ?? 0) !== capacity) changed = true;
      this.doc.terminalCapacities.set(id, capacity);
    }
    this.recomputeFlow();
    this.syncLabels();
    if (changed) this.markDirty();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /** The stamps with a capacity that have this network type: a segment on a port, or a routing target (an unrouted auto-placed stamp). `convertible`: stamps whose only type is this one. `mixed`: stamps that also have another type (not converted). */
  countCapacitiesOfType(typeId: string): { convertible: number; mixed: number } {
    const { convertible, mixed } = classifyCapacityElements(typeId, this.capacityElements());
    return { convertible: convertible.length, mixed: mixed.length };
  }

  /** Converts those capacities from one flow unit to another of the same kind. Returns the number converted. Writes nothing when the kinds differ. Not undoable, like setTerminalCapacity. */
  convertCapacitiesOfType(typeId: string, from: FlowUnitId, to: FlowUnitId): number {
    if (convertFlow(1, from, to) === null) return 0;
    let converted = 0;
    for (const elementId of classifyCapacityElements(typeId, this.capacityElements()).convertible) {
      const value = this.doc.terminalCapacities.get(elementId);
      if (value === undefined) continue;
      const next = convertFlow(value, from, to);
      if (next === null) continue;
      this.doc.terminalCapacities.set(elementId, next);
      converted++;
    }
    if (converted > 0) {
      this.recomputeFlow();
      this.syncLabels();
      this.markDirty();
      this.emitter.emit('selectionChanged', this.getSelection());
    }
    return converted;
  }

  /** The stamps with a stored capacity, each with the network type ids of its port segments and of its routing targets. */
  private capacityElements(): CapacityElement[] {
    const state = this.doc.drawingHistory.getState();
    const typesByElement = new Map<string, Set<string>>();
    const add = (elementId: string, typeId: string) => {
      const types = typesByElement.get(elementId) ?? new Set<string>();
      types.add(typeId);
      typesByElement.set(elementId, types);
    };
    for (const segment of Object.values(state.segments)) {
      for (const end of [segment.endpointA, segment.endpointB]) {
        if (end.kind === 'port') add(end.elementId, segment.networkTypeId);
      }
    }
    for (const stamp of Object.values(state.stamps)) {
      for (const typeId of Object.values(stamp.routingTargets ?? {})) add(stamp.id, typeId);
    }
    return [...typesByElement]
      .filter(([elementId]) => this.doc.terminalCapacities.has(elementId))
      .map(([id, types]) => ({ id, typeIds: types }));
  }

  /** Current world scale (1 = 100%) — the status bar's zoom readout. */
  getZoom(): number {
    return this.world.scale.x;
  }

  /** One-shot (non-drag) committed transform change for a single stamp — setSelectedRotationDegrees/setSelectedPosition's shared plumbing. Live drag preview (onPointerMove's move-selection/rotate-selection cases) folds its own per-frame stamp updates into its own Transaction instead, since those cover many items across many frames rather than one committed step. */
  private applyStampTransform(id: string, transform: Transform2D, description: string): void {
    const tx = new Transaction(this.doc.drawingHistory, description);
    tx.update((state) => {
      const data = state.stamps[id];
      if (!data) return state;
      const stamps = { ...state.stamps, [id]: markAutoPlacedMoved({ ...data, transform }) };
      return this.applyConnectivityCascade({ ...state, stamps }, this.stampPortConnectionPoints([id], stamps));
    });
    tx.commit();
    this.syncDrawingLayer();
  }

  /** Every connection point a stamp's own ports offer, for the given ids — the render layer's equivalent of "which nodes did this mutation touch," fed straight into recomputeAttachedSegments below. A stamp with no ports yet (pre-Phase 5) simply contributes nothing. */
  private stampPortConnectionPoints(ids: Iterable<string>, stamps: Record<string, PlacedStamp>): ConnectionPoint[] {
    const points: ConnectionPoint[] = [];
    for (const id of ids) {
      const data = stamps[id];
      if (!data) continue;
      for (const port of getStampPorts(data)) points.push({ kind: 'port', elementId: id, portId: port.id });
    }
    return points;
  }

  /**
   * Shared by every stamp/fitting mutation path that can move a connected
   * node — recomputes attached segment geometry from state's own live
   * fittings/stamps and merges the result in, or returns state unchanged if
   * nothing moved. The one call every such mutation path goes through,
   * mirroring the old app's single shared re-seat routine (connectivity
   * spec §2.1) instead of a second parallel recompute per node kind —
   * fittings (Phase 1) and now stamps (Phase 3/4) both funnel through here.
   */
  private applyConnectivityCascade(state: DrawingState, changed: ConnectionPoint[]): DrawingState {
    if (changed.length === 0) return state;
    const segmentUpdates = recomputeAttachedSegments(
      { segments: state.segments, fittings: state.fittings, stamps: state.stamps, portGroups: this.doc.portGroups },
      changed,
    );
    return { ...state, segments: { ...state.segments, ...segmentUpdates } };
  }

  private screenToWorld(screen: Vec2): Vec2 {
    return {
      x: (screen.x - this.world.x) / this.world.scale.x,
      y: (screen.y - this.world.y) / this.world.scale.y,
    };
  }

  /** A stamp's true rotated corners, in world space — shared by hit-testing, bounds, and overlay drawing. */
  private stampCornersWorld(data: PlacedStamp): Vec2[] {
    const halfWidth = (data.nativeWidth / 2) * data.transform.scale.x;
    const halfHeight = (data.nativeHeight / 2) * data.transform.scale.y;
    return [
      { x: -halfWidth, y: -halfHeight },
      { x: halfWidth, y: -halfHeight },
      { x: halfWidth, y: halfHeight },
      { x: -halfWidth, y: halfHeight },
    ].map((local) => {
      const r = rotatePointAround(local, { x: 0, y: 0 }, data.transform.rotationDegrees);
      return { x: r.x + data.transform.position.x, y: r.y + data.transform.position.y };
    });
  }

  /**
   * Finds whichever selectable object (a placed stamp or a drawn annotation)
   * sits under worldPoint, topmost first within each layer — stamps checked
   * before annotations, matching their draw order (annotations render above
   * stamps in drawingLayer). A stamp's true rotated extents use
   * pointInRotatedRect (unchanged); each annotation kind gets its own test
   * since, unlike a stamp, most of them aren't a filled rectangle: a thin
   * stroke (line/arrow/freehand/polyline) needs a near-the-stroke test, not
   * a bounding-box one.
   */
  private hitTest(worldPoint: Vec2): SelectableRef | null {
    const state = this.doc.drawingHistory.getState();
    const orderedStamps = onPage(Object.values(state.stamps), this.doc.pageIndex).reverse();
    for (const data of orderedStamps) {
      const halfWidth = (data.nativeWidth / 2) * data.transform.scale.x;
      const halfHeight = (data.nativeHeight / 2) * data.transform.scale.y;
      if (pointInRotatedRect(worldPoint, data.transform, halfWidth, halfHeight)) {
        return { kind: 'stamp', id: data.id };
      }
    }

    const fittingHitRadius = FITTING_MARKER_RADIUS_WORLD + FITTING_HIT_RADIUS_SCREEN_PX / this.world.scale.x;
    const orderedFittings = onPage(Object.values(state.fittings), this.doc.pageIndex).reverse();
    for (const fitting of orderedFittings) {
      if (distance(worldPoint, fitting.position) <= fittingHitRadius) {
        return { kind: 'fitting', id: fitting.id };
      }
    }

    const threshold = ANNOTATION_STROKE_HIT_THRESHOLD_SCREEN_PX / this.world.scale.x;
    const orderedSegments = onPage(Object.values(state.segments), this.doc.pageIndex).reverse();
    for (const segment of orderedSegments) {
      if (pointNearPolyline(worldPoint, segment.geometry, threshold)) {
        return { kind: 'segment', id: segment.id };
      }
    }

    const orderedAnnotations = onPage(Object.values(state.annotations), this.doc.pageIndex).reverse();
    for (const annotation of orderedAnnotations) {
      if (this.annotationHit(worldPoint, annotation.geometry, threshold)) {
        return { kind: 'annotation', id: annotation.id };
      }
    }
    return null;
  }

  private annotationHit(worldPoint: Vec2, g: AnnotationGeometry, strokeThreshold: number): boolean {
    switch (g.kind) {
      case 'freehand':
      case 'polyline':
        return pointNearPolyline(worldPoint, g.points, strokeThreshold);
      case 'line':
      case 'arrow':
        return pointNearSegment(worldPoint, g.from, g.to, strokeThreshold);
      case 'rectangle':
      case 'highlight':
        return pointInAxisAlignedRect(worldPoint, g.rect);
      case 'textbox': {
        // Undo the rect's own rotation on the test point (around its center)
        // instead of rotating the rect itself, so the existing
        // axis-aligned-rect test still applies. Identity when rotationDegrees is 0.
        const center = { x: (g.rect.x0 + g.rect.x1) / 2, y: (g.rect.y0 + g.rect.y1) / 2 };
        const local = g.rotationDegrees === 0 ? worldPoint : rotatePointAround(worldPoint, center, -g.rotationDegrees);
        return pointInAxisAlignedRect(local, g.rect);
      }
      case 'circle': {
        const distanceToCenter = Math.hypot(worldPoint.x - g.center.x, worldPoint.y - g.center.y);
        return distanceToCenter <= g.radius + strokeThreshold;
      }
      case 'stickyNote':
        return pointInAxisAlignedRect(worldPoint, {
          x0: g.position.x,
          y0: g.position.y,
          x1: g.position.x + STICKY_NOTE_ICON_SIZE_PT,
          y1: g.position.y + STICKY_NOTE_ICON_SIZE_PT,
        });
    }
  }

  private resolveSelectableBoundsWorld(ref: SelectableRef, state: DrawingState): { minX: number; minY: number; maxX: number; maxY: number } | null {
    if (ref.kind === 'stamp') {
      const data = state.stamps[ref.id];
      if (!data) return null;
      const corners = this.stampCornersWorld(data);
      return {
        minX: Math.min(...corners.map((c) => c.x)),
        minY: Math.min(...corners.map((c) => c.y)),
        maxX: Math.max(...corners.map((c) => c.x)),
        maxY: Math.max(...corners.map((c) => c.y)),
      };
    }
    if (ref.kind === 'fitting') {
      const fitting = state.fittings[ref.id];
      if (!fitting) return null;
      return {
        minX: fitting.position.x - FITTING_MARKER_RADIUS_WORLD,
        minY: fitting.position.y - FITTING_MARKER_RADIUS_WORLD,
        maxX: fitting.position.x + FITTING_MARKER_RADIUS_WORLD,
        maxY: fitting.position.y + FITTING_MARKER_RADIUS_WORLD,
      };
    }
    if (ref.kind === 'segment') {
      const segment = state.segments[ref.id];
      if (!segment) return null;
      return {
        minX: Math.min(...segment.geometry.map((p) => p.x)),
        minY: Math.min(...segment.geometry.map((p) => p.y)),
        maxX: Math.max(...segment.geometry.map((p) => p.x)),
        maxY: Math.max(...segment.geometry.map((p) => p.y)),
      };
    }
    const annotation = state.annotations[ref.id];
    if (!annotation) return null;
    return annotationBoundsWorld(annotation.geometry, STICKY_NOTE_ICON_SIZE_PT);
  }

  /** Which selectable kind an id belongs to — stamps/fittings/segments are checked directly (all keyed collections with no ambiguity), anything else is assumed to be an annotation. */
  private selectableRefForId(id: string, state: DrawingState): SelectableRef {
    if (state.stamps[id]) return { kind: 'stamp', id };
    if (state.fittings[id]) return { kind: 'fitting', id };
    if (state.segments[id]) return { kind: 'segment', id };
    return { kind: 'annotation', id };
  }

  private getSelectionBoundsWorld(): { minX: number; minY: number; maxX: number; maxY: number } | null {
    if (this.doc.selectedIds.size === 0) return null;
    const state = this.doc.drawingHistory.getState();
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const id of this.doc.selectedIds) {
      const ref = this.selectableRefForId(id, state);
      const bounds = this.resolveSelectableBoundsWorld(ref, state);
      if (!bounds) continue;
      minX = Math.min(minX, bounds.minX);
      minY = Math.min(minY, bounds.minY);
      maxX = Math.max(maxX, bounds.maxX);
      maxY = Math.max(maxY, bounds.maxY);
    }
    return minX === Infinity ? null : { minX, minY, maxX, maxY };
  }

  /** Only stamps and annotations are rotatable (see onPointerMove's 'rotate-selection' case) — a segment- or fitting-only selection has no handle, even though it still has selection bounds for the plain overlay outline. */
  private getRotationHandleWorld(): Vec2 | null {
    const state = this.doc.drawingHistory.getState();
    const isRotatable = [...this.doc.selectedIds].some((id) => state.stamps[id] || state.annotations[id]);
    if (!isRotatable) return null;
    const bounds = this.getSelectionBoundsWorld();
    if (!bounds) return null;
    const gap = HANDLE_OFFSET_WORLD_AT_ZOOM_1 / this.world.scale.x;
    return { x: (bounds.minX + bounds.maxX) / 2, y: bounds.minY - gap };
  }

  /**
   * Resize handles for a single selected rectangle/highlight annotation (one
   * per corner) or circle annotation (one on its radius) — resizing is
   * single-selection only, same scoping as setSelectedRotationDegrees/
   * setSelectedPosition above. Returns an empty array for any other
   * selection shape (none, multiple, or a non-resizable kind).
   */
  private getResizeHandlesWorld(): Array<{ id: string; corner: 'x0y0' | 'x1y0' | 'x1y1' | 'x0y1'; position: Vec2 } | { id: string; role: 'radius'; position: Vec2 }> {
    if (this.doc.selectedIds.size !== 1) return [];
    const [id] = this.doc.selectedIds;
    const annotation = this.doc.drawingHistory.getState().annotations[id];
    if (!annotation) return [];
    const g = annotation.geometry;
    if (g.kind === 'rectangle' || g.kind === 'highlight') {
      return [
        { id, corner: 'x0y0', position: { x: g.rect.x0, y: g.rect.y0 } },
        { id, corner: 'x1y0', position: { x: g.rect.x1, y: g.rect.y0 } },
        { id, corner: 'x1y1', position: { x: g.rect.x1, y: g.rect.y1 } },
        { id, corner: 'x0y1', position: { x: g.rect.x0, y: g.rect.y1 } },
      ];
    }
    if (g.kind === 'circle') {
      return [{ id, role: 'radius', position: { x: g.center.x + g.radius, y: g.center.y } }];
    }
    return [];
  }

  // A selection that a click, drag or key press on the canvas produces is what makes the dock jump to
  // Properties; one made by the Networks tree, a Properties link, Undo or a panel edit is not. These
  // wrappers mark the first kind — see isCanvasSelectionChange.
  private readonly onPointerDown = (event: FederatedPointerEvent): void => this.asCanvasInteraction(() => this.pointerDownImpl(event));
  private readonly onPointerUp = (event: FederatedPointerEvent): void => this.asCanvasInteraction(() => this.pointerUpImpl(event));
  private readonly onKeyDown = (event: KeyboardEvent): void => this.asCanvasInteraction(() => this.keyDownImpl(event));

  private asCanvasInteraction(run: () => void): void {
    this.canvasInteraction = true;
    try {
      run();
    } finally {
      this.canvasInteraction = false;
    }
  }

  private readonly pointerDownImpl = (event: FederatedPointerEvent): void => {
    const screen = { x: event.global.x, y: event.global.y };
    const world = this.screenToWorld(screen);

    if (event.button === 1 || event.button === 2 || this.tool === 'pan') {
      if (event.button === 1) event.preventDefault(); // stop the browser's native middle-click autoscroll mode
      this.drag = { kind: 'pan', startScreen: screen, startWorldPos: { x: this.world.x, y: this.world.y } };
      return;
    }

    this.toolMap.get(this.tool)?.onPointerDown(this.ctx, event, world, screen);
  };

  private readonly onPointerMove = (event: FederatedPointerEvent): void => {
    const screen = { x: event.global.x, y: event.global.y };

    if (this.drag.kind === 'pan') {
      this.world.x = this.drag.startWorldPos.x + (screen.x - this.drag.startScreen.x);
      this.world.y = this.drag.startWorldPos.y + (screen.y - this.drag.startScreen.y);
      return;
    }

    const world = this.screenToWorld(screen);

    if (this.stampGhostSprite) {
      const showGhost = this.tool === 'place-terminal' || this.tool === 'place-equipment';
      this.stampGhostSprite.visible = showGhost;
      if (showGhost) {
        const { point, guides } = resolveSnappedPoint(world, { ctx: this.ctx, kind: 'place-stamp' });
        this.stampGhostSprite.position.set(point.x, point.y);
        this.stampGhostGuides = guides;
        this.redrawOverlay();
      } else {
        this.stampGhostGuides = [];
      }
    }

    this.toolMap.get(this.tool)?.onPointerMoveIdle?.(this.ctx, event, world, screen);

    this.dragHandlers.get(this.drag.kind)?.onMove(this.ctx, event, world);

    if (this.wallDebugData && this.drag.kind === 'none') this.hoverWallLine(world, screen);
  };

  private readonly pointerUpImpl = (event: FederatedPointerEvent): void => {
    this.dragHandlers.get(this.drag.kind)?.onEnd(this.ctx, event);
    this.drag = { kind: 'none' };
    this.redrawOverlay();
  };

  private readonly onWheel = (event: FederatedWheelEvent): void => {
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
    this.applyZoomAtScreenPoint(this.world.scale.x * factor, { x: event.global.x, y: event.global.y });
  };

  /** Shared by the wheel handler and the status bar's zoom buttons — zooms so screenPoint's world position stays fixed under it. */
  private applyZoomAtScreenPoint(newZoomRaw: number, screenPoint: Vec2): void {
    const beforeWorld = this.screenToWorld(screenPoint);
    const newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, newZoomRaw));
    this.world.scale.set(newZoom);
    this.world.x = screenPoint.x - beforeWorld.x * newZoom;
    this.world.y = screenPoint.y - beforeWorld.y * newZoom;
    this.redrawOverlay();
    this.emitter.emit('zoomChanged', newZoom);
  }

  private screenCenter(): Vec2 {
    return { x: this.app.screen.width / 2, y: this.app.screen.height / 2 };
  }

  /** Status bar's zoom +/- buttons — same math as the wheel handler, centered on the canvas's own center rather than a cursor position. */
  zoomBy(factor: number): void {
    this.applyZoomAtScreenPoint(this.world.scale.x * factor, this.screenCenter());
  }

  /** Status bar's zoom chip reset-to-100% action. */
  resetZoom(): void {
    this.applyZoomAtScreenPoint(1, this.screenCenter());
  }

  /**
   * Delete/Backspace deletes the current selection (rail Delete flyout's
   * keyboard-shortcut counterpart), Ctrl/Cmd+C copies it, Ctrl/Cmd+V pastes
   * the clipboard — atlas §4's Select & Edit row ("+ keyboard shortcuts
   * Ctrl+C/V, Delete for all three"; Copy has a rail button too, but Paste
   * is keyboard-only by design, no rail slot). Escape is two-stage for the
   * Segment and stamp-placement tools: for draw-segment, the first Escape
   * finishes the chain up through the last placed endpoint (the Segment
   * tool stays active, so a further click starts a new chain) and a second
   * Escape (nothing left pending) switches to Select; for
   * place-terminal/place-equipment, Escape switches to Select directly,
   * since that tool otherwise stays active across repeated placements (see
   * placeStamp). All of this is ignored while focus is in a text
   * input/textarea/select so it doesn't fight typing in, e.g., the Properties
   * panel or the textbox-annotation floating textarea.
   */
  private readonly keyDownImpl = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;

    if (event.key === 'Escape' && this.tool === 'select' && this.selectedRiserAnchorId !== null) {
      this.selectRiserAnchor(null);
      return;
    }
    if (event.key === 'Escape') {
      this.toolMap.get(this.tool)?.onKeyDown?.(this.ctx, event);
      return;
    }

    if (event.code === 'Space') {
      if (this.toolMap.get(this.tool)?.onKeyDown?.(this.ctx, event)) return;
    }

    const meta = event.ctrlKey || event.metaKey;
    // A drag owns the drawing until pointerup: its Transaction writes its own snapshot back on every
    // move, so an edit made now would vanish on the next move yet stay on the undo stack.
    const editsDrawing = event.key === 'Delete' || event.key === 'Backspace' || (meta && event.key.toLowerCase() === 'v');
    if (editsDrawing && this.drag.kind !== 'none') return;
    if ((event.key === 'Delete' || event.key === 'Backspace') && this.tool === 'edit-room' && this.selectedRoomIds.size > 0) {
      event.preventDefault();
      if (!this.deleteSelectedRoomVertices()) this.deleteSelectedRooms();
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && this.doc.selectedIds.size > 0) {
      event.preventDefault();
      this.deleteSelection();
    } else if (meta && event.key.toLowerCase() === 'c' && this.doc.selectedIds.size > 0) {
      event.preventDefault();
      this.copySelection();
    } else if (meta && event.key.toLowerCase() === 'v' && this.clipboard !== null) {
      event.preventDefault();
      this.pasteClipboard();
    } else if (!meta && (event.key.toLowerCase() === 'w' || event.key.toLowerCase() === 'n') && this.wallDebugData && this.wallDebugHover !== null) {
      event.preventDefault();
      this.emitter.emit('wallLinePinned', this.wallDebugData.info(this.wallDebugHover), event.key.toLowerCase() === 'w' ? 'wall' : 'not-wall');
    }
  };

  /** Deletes every currently selected stamp, annotation and segment, as one undo step — except a lone selected fitting that has two segments, which removeFitting merges instead. A deleted stamp's sprite is only detached (see syncStampSprites), never destroyed — an undo has to be able to re-attach the same sprite without re-fetching its art, since a re-fetch is async and, for an ad hoc uploaded stamp with no saved bytes, not even possible. No PDF-sync call is needed here — the next exportToPdf's planPdfSync diff already detects a domain object that disappeared and calls handle.deleteAnnotation for it. */
  deleteSelection(): void {
    const ids = [...this.doc.selectedIds];
    if (ids.length === 0) return;
    if (ids.length === 1 && this.riserMarks.has(ids[0])) {
      this.emitter.emit('fittingRemovalRefused', { fittingId: ids[0], reason: 'riser' });
      return;
    }
    if (ids.length === 1 && this.canRemoveFitting(ids[0])) {
      this.removeFitting(ids[0]);
      return;
    }
    const state = this.doc.drawingHistory.getState();
    const annotationIds = ids.filter((id) => state.annotations[id]);
    const stampIds = ids.filter((id) => state.stamps[id]);
    const segmentIds = ids.filter((id) => state.segments[id]);
    if (annotationIds.length > 0 || stampIds.length > 0 || segmentIds.length > 0) {
      const tx = new Transaction(this.doc.drawingHistory, `Delete ${ids.length} item(s)`);
      tx.update((s) => {
        const annotations = { ...s.annotations };
        for (const id of annotationIds) delete annotations[id];
        const segments = { ...s.segments };
        for (const id of segmentIds) delete segments[id];
        return this.withoutStamps({ ...s, annotations, segments }, stampIds);
      });
      tx.commit();
      // Only a stamp deletion can touch circuits/panels (the dangling-reference
      // cleanup in withoutStamps), but notifying unconditionally here is cheap and avoids
      // re-deriving which branch of that cleanup actually fired.
      if (stampIds.length > 0) this.notifyCircuitsChanged();
    }
    // Same non-undoable stance as setTerminalCapacity: a deleted stamp's entered
    // capacity has no home to be restored to on undo, so it's just dropped.
    for (const id of stampIds) this.doc.terminalCapacities.delete(id);
    this.doc.selectedIds.clear();
    this.syncDrawingLayer();
    this.markDirty();
    this.redrawOverlay();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  /** The state without the given stamps, plus the dangling-reference cleanup a stamp removal needs (deleteSelection, auto-placement). */
  private withoutStamps(s: DrawingState, stampIds: readonly string[]): DrawingState {
    if (stampIds.length === 0) return s;
    const stamps = { ...s.stamps };
    for (const id of stampIds) delete stamps[id];
    let next: DrawingState = { ...s, stamps };
    // Dangling-reference cleanup (electrical-circuits-model.md §4/§6): a
    // deleted terminal can't be left in any circuit's terminalIds, and a
    // deleted equipment stamp that backed a Panel takes that Panel (and
    // its circuits, returned to the unassigned pool) down with it.
    for (const id of stampIds) {
      const stillReferenced = Object.values(next.circuits).some((c) => c.terminalIds.includes(id));
      if (stillReferenced) {
        next = {
          ...next,
          circuits: Object.fromEntries(
            Object.entries(next.circuits).map(([circuitId, circuit]) => [
              circuitId,
              circuit.terminalIds.includes(id) ? { ...circuit, terminalIds: circuit.terminalIds.filter((t) => t !== id) } : circuit,
            ]),
          ),
        };
      }
      const panel = Object.values(next.panels).find((p) => p.equipmentStampId === id);
      if (panel) {
        next = detachPanelCircuits(next, panel.id);
        const panels = { ...next.panels };
        delete panels[panel.id];
        next = { ...next, panels };
      }
    }
    return next;
  }

  /** Snapshot for pasteClipboard — each stamp's already-loaded base texture is kept by reference (cheap, and shared safely: deleteSelection never destroys a texture, only its sprite, and closing the source document keeps every texture the clipboard or another document still uses, see stampTexturesUsedOutside). Always the pristine base texture, never a colorized variant (see colorize.ts) — pasteClipboard re-derives the right variant from `pasted.color` itself. */
  private clipboard: {
    stamps: Array<{ data: PlacedStamp; baseTexture: Texture; baseScale: Vec2 }>;
    annotations: Annotation[];
    segments: Segment[];
    /** The fittings the copied segments end on — a fitting that no copied segment touches is not copied. */
    fittings: Record<string, Fitting>;
    /** The network types of the copied segments and of the routing targets of the copied stamps, so a paste into a document that never adopted one still resolves its visuals (see setNetworkTypeForSegmentsNetworks). */
    networkTypes: NetworkType[];
    /** The copied stamps' project-only definitions (a user-library copy or an Element Editor element), so a paste into another document keeps their art and ports after a reopen. An edited built-in stamp is not copied: in the target document it would replace that stamp's art for every instance. */
    stampDefinitions: StampDefinition[];
  } | null = null;

  /** Copies the current selection (stamps, annotations and segments) — the rail's Copy flyout action / Ctrl+C. */
  copySelection(): void {
    if (this.doc.selectedIds.size === 0) return;
    const state = this.doc.drawingHistory.getState();
    const stamps = [...this.doc.selectedIds]
      .filter((id) => state.stamps[id] && this.doc.stamps.has(id))
      .map((id) => {
        const entry = this.doc.stamps.get(id)!;
        return { data: state.stamps[id], baseTexture: entry.baseTexture, baseScale: entry.baseScale };
      });
    const annotations = [...this.doc.selectedIds].filter((id) => state.annotations[id]).map((id) => state.annotations[id]);
    const segments = [...this.doc.selectedIds].filter((id) => state.segments[id]).map((id) => state.segments[id]);
    if (stamps.length === 0 && annotations.length === 0 && segments.length === 0) return;
    const fittings: Record<string, Fitting> = {};
    for (const segment of segments) {
      for (const end of [segment.endpointA, segment.endpointB]) {
        if (end.kind === 'fitting' && state.fittings[end.fittingId]) fittings[end.fittingId] = state.fittings[end.fittingId];
      }
    }
    const networkTypeIds = new Set([...segments.map((segment) => segment.networkTypeId), ...stamps.flatMap((stamp) => Object.values(stamp.data.routingTargets ?? {}))]);
    const networkTypes = this.doc.networkTypes.filter((type) => networkTypeIds.has(type.id)).map((type) => ({ ...type }));
    const definitionIds = new Set(stamps.map((stamp) => stamp.data.definitionId));
    const stampDefinitions = this.doc.customStampDefinitions.filter((def) => def.source !== 'library' && definitionIds.has(def.id));
    this.clipboard = { stamps, annotations, segments, fittings, networkTypes, stampDefinitions };
  }

  /**
   * Pastes the last Copy'd selection, offset from the originals so the
   * copies are visibly distinct — Ctrl+V (no rail button, keyboard-only by
   * design, atlas §4). Reuses each copied stamp's already-loaded texture
   * directly and builds its sprite synchronously, unlike loadProjectFromJson's
   * restore path, which has to re-fetch icon bytes because nothing is loaded yet.
   */
  pasteClipboard(): void {
    if (!this.clipboard) return;
    const OFFSET = 20; // world units — enough to read as a separate copy without straying far from the originals
    const newSelection = new Set<string>();
    const pastedStamps: PlacedStamp[] = [];
    const stampIdMap = new Map<string, string>();

    for (const { data, baseTexture, baseScale } of this.clipboard.stamps) {
      const id = `stamp-${this.doc.nextStampSeq++}`;
      stampIdMap.set(data.id, id);
      const { autoPlaced: _autoPlaced, ...copied } = data;
      const pasted: PlacedStamp = {
        ...copied,
        ...(copied.routingTargets ? { routingTargets: { ...copied.routingTargets } } : {}),
        id,
        transform: { ...data.transform, position: { x: data.transform.position.x + OFFSET, y: data.transform.position.y + OFFSET } },
      };
      const sprite = new Sprite(baseTexture);
      sprite.anchor.set(0.5);
      applyTransformToSprite(sprite, pasted.transform, baseScale);
      applyStampColor(sprite, baseTexture, pasted.color);
      this.doc.stamps.set(id, { sprite, baseScale, baseTexture });
      this.doc.stampsLayer.addChild(sprite);
      pastedStamps.push(pasted);
      newSelection.add(id);
    }

    const pastedAnnotations = this.clipboard.annotations;
    const pastedRun = pasteSegments({
      segments: this.clipboard.segments,
      fittingsById: this.clipboard.fittings,
      stampIdMap,
      offset: { x: OFFSET, y: OFFSET },
      newSegmentId: () => `segment-${this.doc.nextSegmentSeq++}`,
      newFittingId: () => `fitting-${this.doc.nextFittingSeq++}`,
    });
    this.adoptNetworkTypes(
      [...this.clipboard.networkTypes.map((type) => type.id), ...pastedStamps.flatMap((stamp) => Object.values(stamp.routingTargets ?? {}))],
      this.clipboard.networkTypes,
    );
    for (const definition of this.clipboard.stampDefinitions) {
      if (!this.doc.customStampDefinitions.some((d) => d.id === definition.id)) this.addCustomStampDefinition(definition);
    }
    for (const segment of pastedRun.segments) newSelection.add(segment.id);
    const pageItems = pasteOnPage({ stamps: pastedStamps, segments: pastedRun.segments, fittings: pastedRun.fittings, annotations: pastedAnnotations }, this.doc.pageIndex);

    if (pastedStamps.length > 0 || pastedAnnotations.length > 0 || pastedRun.segments.length > 0) {
      const tx = new Transaction(this.doc.drawingHistory, `Paste ${pastedStamps.length + pastedAnnotations.length + pastedRun.segments.length} item(s)`);
      tx.update((s) => {
        const stamps = { ...s.stamps };
        for (const stamp of pageItems.stamps) stamps[stamp.id] = stamp;
        const segments = { ...s.segments };
        for (const segment of pageItems.segments) segments[segment.id] = segment;
        const fittings = { ...s.fittings };
        for (const fitting of pageItems.fittings) fittings[fitting.id] = fitting;
        const annotations = { ...s.annotations };
        for (const annotation of pageItems.annotations) {
          const id = `annotation-${this.doc.nextAnnotationSeq++}`;
          annotations[id] = { ...annotation, id, geometry: translateAnnotationGeometry(annotation.geometry, OFFSET, OFFSET) };
          newSelection.add(id);
        }
        return { ...s, stamps, annotations, segments, fittings };
      });
      tx.commit();
      this.syncDrawingLayer();
    }

    if (newSelection.size === 0) return;
    this.doc.selectedIds = newSelection;
    this.markDirty();
    this.redrawOverlay();
    this.emitter.emit('selectionChanged', this.getSelection());
  }

  private worldToScreen(world: Vec2): Vec2 {
    return { x: world.x * this.world.scale.x + this.world.x, y: world.y * this.world.scale.y + this.world.y };
  }

  /**
   * Reopens the floating textarea for an already-placed textbox/stickyNote
   * annotation — clicking an already-sole-selected one with the select tool
   * (see onPointerDown's move-selection case) triggers this instead of a
   * zero-length move. Reuses the same textboxRequested event the create-flow
   * uses, prefilled with the current text. Committing an edit replaces only
   * the geometry's text field via one Transaction, keeping the annotation's
   * id and its position/rect untouched.
   */
  private openTextEditor(id: string): void {
    const annotation = this.doc.drawingHistory.getState().annotations[id];
    if (!annotation) return;
    const g = annotation.geometry;
    if (g.kind !== 'textbox' && g.kind !== 'stickyNote') return;
    // The bounding box's own min corner, not g.rect.x0/y0 directly — for a
    // rotated textbox those are the local (unrotated) corner, not where the
    // box actually appears on screen.
    const bounds = annotationBoundsWorld(g, STICKY_NOTE_ICON_SIZE_PT);
    const anchorWorld = { x: bounds.minX, y: bounds.minY };
    const screen = this.worldToScreen(anchorWorld);
    this.emitter.emit('textboxRequested', screen, g.text, (text) => {
      const trimmed = text?.trim();
      if (trimmed) {
        const tx = new Transaction(this.doc.drawingHistory, `Edit annotation ${id}`);
        tx.update((state) => {
          const current = state.annotations[id];
          if (!current || (current.geometry.kind !== 'textbox' && current.geometry.kind !== 'stickyNote')) return state;
          return { ...state, annotations: { ...state.annotations, [id]: { ...current, geometry: { ...current.geometry, text: trimmed } } } };
        });
        tx.commit();
        this.syncDrawingLayer();
        this.markDirty();
      }
      this.redrawOverlay();
    });
  }

  /**
   * Arms draw-segment's pending start from an already-existing port/fitting (the
   * right-click "Draw from" menu's action) without creating anything new. Switches into
   * draw-segment with the start already pending, so the very next canvas click finishes
   * the segment through DrawSegmentTool's existing second-click path. Deliberately doesn't
   * go through setTool() (which resets the outgoing tool's own pending state as its first
   * line) — only replicates the other gesture resets it performs.
   */
  armSegmentStartFromTarget(point: ConnectionPoint, worldPosition: Vec2): void {
    this.tool = 'draw-segment';
    this.pendingPoints = [];
    this.drawPolylineTool.onDeactivate();
    this.stampGhostRotationDegrees = 0;
    if (this.stampGhostSprite) this.stampGhostSprite.visible = false;
    this.emitter.emit('toolChanged', this.tool);
    this.drawSegmentTool.armStartFromTarget(this.ctx, point, worldPosition);
  }

  /**
   * `live`: one pointermove of a move, rotate or resize drag. A drag changes positions only, never which segments
   * connect, so the fitting visibility from the drag's first step is reused, and the flow solve (topology only) and
   * the 'drawingChanged' summary wait for the full sync when the drag ends.
   */
  private syncDrawingLayer(live = false): void {
    if (!live) this.liveVisibleFittingIds = null;
    this.doc.drawingLayer.clear();
    // Textbox text is a PixiJS Text node (Graphics can't render text) — fully
    // rebuilt here alongside drawingLayer rather than diffed, same "clear and
    // redraw everything" approach as segments/fittings above; annotation
    // counts are small enough that this isn't a real cost.
    for (const child of this.doc.annotationTextLayer.removeChildren()) child.destroy();
    const state = this.doc.drawingHistory.getState();
    const page = this.doc.pageIndex;
    this.syncStampSprites(state);
    for (const segment of onPage(Object.values(state.segments), page)) {
      const [start, ...rest] = segment.geometry;
      if (!start || rest.length === 0) continue;
      const visuals = this.resolveNetworkTypeVisuals(segment.networkTypeId);
      if (visuals.linePattern === 'solid') {
        this.doc.drawingLayer.moveTo(start.x, start.y);
        for (const point of rest) this.doc.drawingLayer.lineTo(point.x, point.y);
        this.doc.drawingLayer.stroke({ width: visuals.lineWidthPt, color: visuals.color });
      } else {
        this.strokeDashedPolyline(segment.geometry, visuals.lineWidthPt, visuals.color, DASH_PATTERN_WORLD[visuals.linePattern]);
      }
    }
    const visibleFittingIds = live ? (this.liveVisibleFittingIds ??= this.computeVisibleFittingIds(state)) : this.computeVisibleFittingIds(state);
    for (const fitting of onPage(Object.values(state.fittings), page)) {
      if (!visibleFittingIds.has(fitting.id)) continue;
      this.doc.drawingLayer.circle(fitting.position.x, fitting.position.y, FITTING_MARKER_RADIUS_WORLD).fill({ color: 0xffa726 });
    }
    for (const annotation of onPage(Object.values(state.annotations), page)) {
      this.drawAnnotation(annotation);
    }
    this.syncLabels();
    if (live) {
      this.syncFlowLabels();
      return;
    }
    this.emitter.emit('drawingChanged', this.getDrawingSummary());
    this.recomputeFlow();
  }

  /** A segment's stroke color/width/pattern, resolved from its networkTypeId against a document's adopted network types (the active document unless given) — falls back field-by-field to DEFAULT_NETWORK_TYPE, which also covers a project saved before these fields existed. */
  private resolveNetworkTypeVisuals(networkTypeId: string, doc: SketchDocument = this.doc): { color: number; lineWidthPt: number; linePattern: LinePattern } {
    const type = doc.networkTypes.find((t) => t.id === networkTypeId);
    return {
      color: hexColorToPixi(type?.color ?? DEFAULT_NETWORK_TYPE.color),
      lineWidthPt: type?.lineWidthPt ?? DEFAULT_NETWORK_TYPE.lineWidthPt,
      linePattern: type?.linePattern ?? DEFAULT_NETWORK_TYPE.linePattern,
    };
  }

  /** Draws the riser arrows of one ring on the overlay: the shaft with the line pattern, then a solid head. An inferred arrow (`inferred`) has an empty head with an outline in the arrow color. The arrows are in world pt, so they scale with the zoom. Nothing is drawn without a pair or without a color, or for the pair (none, none). */
  private drawRiserArrows(arrows: RiserArrowPair | undefined, colorHex: string | undefined, linePattern: LinePattern | undefined, center: Vec2, ringRadius: number, inferred = false): void {
    if (!arrows || !colorHex) return;
    const shapes = riserArrowShapes(arrows, center, ringRadius);
    if (shapes.length === 0) return;
    const color = hexColorToPixi(colorHex);
    const dash = riserArrowShaftPattern(linePattern && linePattern !== 'solid' ? DASH_PATTERN_WORLD[linePattern] : null);
    for (const shape of shapes) {
      if (dash) this.strokeDashedPolyline([shape.shaftTail, shape.shaftEnd], RISER_ARROW_STYLE.shaftWidthPt, color, dash, this.overlay);
      else this.overlay.moveTo(shape.shaftTail.x, shape.shaftTail.y).lineTo(shape.shaftEnd.x, shape.shaftEnd.y).stroke({ width: RISER_ARROW_STYLE.shaftWidthPt, color });
      const { tip, baseA, baseB } = shape.head;
      if (inferred) {
        this.overlay
          .moveTo(tip.x, tip.y)
          .lineTo(baseA.x, baseA.y)
          .lineTo(baseB.x, baseB.y)
          .closePath()
          .fill({ color: RISER_ARROW_INFERRED_STYLE.headFill, alpha: RISER_ARROW_INFERRED_STYLE.headFillAlpha })
          .stroke({ width: RISER_ARROW_STYLE.shaftWidthPt, color, join: 'round' });
      } else {
        this.overlay.moveTo(tip.x, tip.y).lineTo(baseA.x, baseA.y).lineTo(baseB.x, baseB.y).closePath().fill({ color });
      }
    }
  }

  /** Draws a dashed/dotted polyline as a series of short stroke() calls (moveTo/lineTo per "on" entry) — see DASH_PATTERN_WORLD's doc comment for why this is manual. `pattern` cycles [dash, gap, dash, gap, ...]; even indices draw, odd indices skip. */
  private strokeDashedPolyline(points: Vec2[], width: number, color: number, pattern: number[], target: Graphics = this.doc.drawingLayer): void {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.hypot(dx, dy);
      if (length === 0) continue;
      const ux = dx / length;
      const uy = dy / length;
      let covered = 0;
      let patternIndex = 0;
      while (covered < length) {
        const step = Math.min(pattern[patternIndex % pattern.length], length - covered);
        if (patternIndex % 2 === 0) {
          target
            .moveTo(a.x + ux * covered, a.y + uy * covered)
            .lineTo(a.x + ux * (covered + step), a.y + uy * (covered + step))
            .stroke({ width, color });
        }
        covered += step;
        patternIndex++;
      }
    }
  }

  /**
   * Which fittings should render right now (Fix 4): the user asked for
   * fitting markers to be editing-view-only, visible only for the chain of
   * segments currently being drawn (activeChainAnchorId, draw-segment tool
   * only) or the chain currently selected (selectedIds) — never
   * unconditionally, and never written into the exported PDF (see
   * domainSyncEntries). Reuses computeNetworks' connected-component grouping
   * as the "chain" concept: a fitting is visible if it's in the same network
   * as an anchor/selected segment or fitting.
   */
  private computeVisibleFittingIds(state: DrawingState): Set<string> {
    const visible = new Set<string>();
    const anchorIds = new Set<string>(this.doc.selectedIds);
    const activeChainAnchorId = this.drawSegmentTool.getActiveChainAnchorId();
    if (this.tool === 'draw-segment' && activeChainAnchorId) anchorIds.add(activeChainAnchorId);
    if (anchorIds.size === 0) return visible;

    const segments = onPage(Object.values(state.segments), this.doc.pageIndex);
    const fittings = onPage(Object.values(state.fittings), this.doc.pageIndex);
    const networks = computeNetworks({ segments, fittings, portGroups: this.doc.portGroups });
    for (const network of networks) {
      const isRelevant = network.segmentIds.some((id) => anchorIds.has(id)) || network.fittingIds.some((id) => anchorIds.has(id));
      if (isRelevant) for (const fittingId of network.fittingIds) visible.add(fittingId);
    }
    return visible;
  }

  /** Keeps each cached stamp sprite's transform and stampsLayer membership matching DrawingState.stamps — the render-only mirror of the source-of-truth data, the sprite counterpart to the segment/fitting Graphics redrawn just above. A sprite is detached (not destroyed) when its stamp isn't in state or on the shown page — deleteSelection relies on this to let an undo re-attach the same sprite instead of needing to re-fetch its texture, which is async and, for an ad hoc uploaded stamp with no saved bytes, sometimes impossible. */
  private syncStampSprites(state: DrawingState): void {
    for (const [id, entry] of this.doc.stamps) {
      const data = state.stamps[id];
      if (!data || (data.pageIndex ?? 0) !== this.doc.pageIndex) {
        if (entry.sprite.parent) this.doc.stampsLayer.removeChild(entry.sprite);
        continue;
      }
      // An undo or redo of replaceSelectedStamps changes the definition without touching the entry: re-point it at that definition's art.
      const art = entry.texturesByDefinition?.get(data.definitionId ?? '');
      if (art) entry.baseTexture = art;
      // Recomputed every time: an Element Editor save (applyDefinitionToPlacedStamps) or its undo can change the native size, and setDefinitionArtwork the texture.
      entry.baseScale = computeStampBaseScale(data.nativeWidth, data.nativeHeight, entry.baseTexture);
      applyTransformToSprite(entry.sprite, data.transform, entry.baseScale);
      applyStampColor(entry.sprite, entry.baseTexture, data.color);
      if (!entry.sprite.parent) this.doc.stampsLayer.addChild(entry.sprite);
    }
  }

  /** Renders one committed annotation into drawingLayer (or, for a textbox's text, into annotationTextLayer — see syncDrawingLayer). */
  private drawAnnotation(annotation: Annotation): void {
    const g = annotation.geometry;
    const layer = this.doc.drawingLayer;
    const color = 0x42a5f5;
    if (g.kind === 'freehand') {
      const [first, ...rest] = g.points;
      if (!first) return;
      layer.moveTo(first.x, first.y);
      for (const point of rest) layer.lineTo(point.x, point.y);
      layer.stroke({ width: 2, color });
      return;
    }
    if (g.kind === 'line') {
      layer.moveTo(g.from.x, g.from.y);
      layer.lineTo(g.to.x, g.to.y);
      layer.stroke({ width: 2, color });
      return;
    }
    if (g.kind === 'arrow') {
      layer.moveTo(g.from.x, g.from.y);
      layer.lineTo(g.to.x, g.to.y);
      layer.stroke({ width: 2, color });
      const angle = Math.atan2(g.to.y - g.from.y, g.to.x - g.from.x);
      for (const sign of [-1, 1]) {
        const headAngle = angle + sign * ARROWHEAD_ANGLE_RAD;
        layer.moveTo(g.to.x, g.to.y);
        layer.lineTo(g.to.x - ARROWHEAD_LENGTH_PT * Math.cos(headAngle), g.to.y - ARROWHEAD_LENGTH_PT * Math.sin(headAngle));
      }
      layer.stroke({ width: 2, color });
      return;
    }
    if (g.kind === 'rectangle') {
      layer.rect(g.rect.x0, g.rect.y0, g.rect.x1 - g.rect.x0, g.rect.y1 - g.rect.y0).stroke({ width: 2, color });
      return;
    }
    if (g.kind === 'highlight') {
      // A translucent fill (no stroke) is what visually distinguishes a highlight from a plain rectangle — same drag-a-box gesture, different rendering/purpose.
      layer.rect(g.rect.x0, g.rect.y0, g.rect.x1 - g.rect.x0, g.rect.y1 - g.rect.y0).fill({ color: 0xfff176, alpha: 0.35 });
      return;
    }
    if (g.kind === 'circle') {
      layer.circle(g.center.x, g.center.y, g.radius).stroke({ width: 2, color });
      return;
    }
    if (g.kind === 'polyline') {
      const [first, ...rest] = g.points;
      if (!first) return;
      layer.moveTo(first.x, first.y);
      for (const point of rest) layer.lineTo(point.x, point.y);
      layer.stroke({ width: 2, color });
      return;
    }
    if (g.kind === 'stickyNote') {
      // A small square icon (PDF viewers show sticky notes collapsed, opened on click) plus an always-visible text label beside it — matching textbox's "just render the text" convention rather than building an interactive popup.
      const size = STICKY_NOTE_ICON_SIZE_PT;
      layer.rect(g.position.x, g.position.y, size, size).fill({ color: 0xffee58 }).stroke({ width: 1, color: 0xf9a825 });
      const text = new Text({ text: g.text, style: { fontSize: 12, fill: 0x5d4037 } });
      text.position.set(g.position.x + size + 4, g.position.y);
      this.doc.annotationTextLayer.addChild(text);
      return;
    }
    // textbox: a light bounding box (drawingLayer) plus the actual text (a Text node in annotationTextLayer).
    if (g.rotationDegrees === 0) {
      layer.rect(g.rect.x0, g.rect.y0, g.rect.x1 - g.rect.x0, g.rect.y1 - g.rect.y0).stroke({ width: 1, color, alpha: 0.4 });
    } else {
      const [c0, ...rest] = rotatedRectCorners(g.rect, g.rotationDegrees);
      layer.moveTo(c0.x, c0.y);
      for (const c of rest) layer.lineTo(c.x, c.y);
      layer.closePath();
      layer.stroke({ width: 1, color, alpha: 0.4 });
    }
    const text = new Text({ text: g.text, style: { fontSize: 14, fill: 0x1a1a1a } });
    // pivot/position/rotation (not a plain position.set) so the text rotates
    // rigidly around the rect's own center — at rotationDegrees 0 this is
    // exactly equivalent to the old position.set(rect.x0+4, rect.y0+4),
    // verified algebraically: the point at local offset (0,0) still lands on
    // (rect.x0+4, rect.y0+4) when rotation is 0.
    const center = { x: (g.rect.x0 + g.rect.x1) / 2, y: (g.rect.y0 + g.rect.y1) / 2 };
    text.pivot.set(center.x - (g.rect.x0 + 4), center.y - (g.rect.y0 + 4));
    text.position.set(center.x, center.y);
    text.rotation = (g.rotationDegrees * Math.PI) / 180;
    this.doc.annotationTextLayer.addChild(text);
  }

  /** Draws the measure tool's temporary dimension — a line between the two clicked points with end ticks and the distance as text — or hides its label when there is none. Sizes are screen-constant, like the other overlay marks. */
  private drawMeasureDimension(): void {
    const dimension = this.tool === 'measure' ? this.measureTool.getDimension() : null;
    if (!dimension) {
      if (this.measureLabel) this.measureLabel.visible = false;
      return;
    }
    const px = 1 / this.world.scale.x;
    const { from, to, distanceMm } = dimension;
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const tickX = -Math.sin(angle) * 6 * px;
    const tickY = Math.cos(angle) * 6 * px;
    this.overlay
      .moveTo(from.x, from.y)
      .lineTo(to.x, to.y)
      .moveTo(from.x - tickX, from.y - tickY)
      .lineTo(from.x + tickX, from.y + tickY)
      .moveTo(to.x - tickX, to.y - tickY)
      .lineTo(to.x + tickX, to.y + tickY)
      .stroke({ width: 1.5 * px, color: MEASURE_DIMENSION_COLOR });

    if (!this.measureLabel) {
      this.measureLabel = new Text({ text: '', style: { fontSize: 12, fill: MEASURE_DIMENSION_COLOR, fontWeight: 'bold' } });
      this.measureLabel.anchor.set(0.5, 1.2);
      this.world.addChild(this.measureLabel);
    }
    this.measureLabel.text = distanceMm >= 1000 ? `${(distanceMm / 1000).toFixed(3)} m` : `${Math.round(distanceMm)} mm`;
    this.measureLabel.position.set((from.x + to.x) / 2, (from.y + to.y) / 2);
    // Keep the text upright: a line heading left would otherwise read upside down.
    this.measureLabel.rotation = Math.abs(angle) > Math.PI / 2 ? angle + Math.PI : angle;
    this.measureLabel.scale.set(px);
    this.measureLabel.visible = true;
  }

  private redrawOverlay(): void {
    this.overlay.clear();
    this.syncFlowLabels();

    const state = this.doc.drawingHistory.getState();
    if (this.openPortsVisible) {
      const radius = OPEN_PORT_RADIUS_SCREEN_PX / this.world.scale.x;
      for (const open of this.openPorts(state)) {
        this.overlay
          .circle(open.world.x, open.world.y, radius)
          .fill({ color: this.resolveNetworkTypeVisuals(open.networkTypeId).color })
          .stroke({ width: 1.5 / this.world.scale.x, color: 0xffffff });
      }
    }
    const markerRadius = (OPEN_PORT_RADIUS_SCREEN_PX * 1.9) / this.world.scale.x;
    for (const marker of this.routeMarkers) {
      if (marker.kind === 'start') {
        this.overlay
          .rect(marker.world.x - markerRadius, marker.world.y - markerRadius, 2 * markerRadius, 2 * markerRadius)
          .fill({ color: ROUTE_MARKER_COLOR })
          .stroke({ width: 2 / this.world.scale.x, color: 0xffffff });
      } else {
        this.overlay.circle(marker.world.x, marker.world.y, markerRadius).stroke({ width: 2 / this.world.scale.x, color: ROUTE_MARKER_COLOR });
      }
    }
    for (const fittingId of this.riserMarks.keys()) {
      const fitting = state.fittings[fittingId];
      if (!fitting || (fitting.pageIndex ?? 0) !== this.doc.pageIndex) continue;
      const mark = this.riserMarks.get(fittingId);
      const ringRadius = FITTING_MARKER_RADIUS_WORLD + 3 / this.world.scale.x;
      this.overlay
        .circle(fitting.position.x, fitting.position.y, ringRadius)
        .stroke({ width: 2.5 / this.world.scale.x, color: mark?.undecided ? RISER_UNDECIDED_COLOR : RISER_MARK_COLOR });
      this.drawRiserArrows(mark?.arrows, mark?.arrowColor, mark?.arrowPattern, fitting.position, ringRadius, mark?.arrowsInferred === true);
    }
    const visibleAnchors = this.getVisibleRiserAnchors();
    for (const anchor of visibleAnchors) {
      const color = this.riserAnchorRefusal?.riserId === anchor.riserId ? RISER_ANCHOR_REFUSED_COLOR : RISER_MARK_COLOR;
      const radius = FITTING_MARKER_RADIUS_WORLD + 8 / this.world.scale.x;
      const selected = this.selectedRiserAnchorId === anchor.riserId;
      if (selected) this.overlay.circle(anchor.anchorPt.x, anchor.anchorPt.y, radius).fill({ color, alpha: 0.15 });
      for (let dash = 0; dash < 12; dash++) {
        const start = (dash * 30 * Math.PI) / 180;
        const end = start + (15 * Math.PI) / 180;
        this.overlay
          .moveTo(anchor.anchorPt.x + radius * Math.cos(start), anchor.anchorPt.y + radius * Math.sin(start))
          .arc(anchor.anchorPt.x, anchor.anchorPt.y, radius, start, end);
      }
      this.overlay.stroke({ width: (selected ? 4.5 : 2.5) / this.world.scale.x, color });
      this.drawRiserArrows(anchor.arrows, anchor.arrowColor, anchor.arrowPattern, anchor.anchorPt, radius);
    }
    const refusal = this.riserAnchorRefusal;
    const refusedAnchor = refusal ? visibleAnchors.find((anchor) => anchor.riserId === refusal.riserId) : undefined;
    if (refusal && refusedAnchor && this.tool === 'draw-segment') {
      if (!this.riserAnchorTip) {
        this.riserAnchorTip = createRiserBadge(12, RISER_ANCHOR_REFUSED_COLOR, 0.5, 1);
        this.world.addChild(this.riserAnchorTip.container);
      }
      const tip = this.riserAnchorTip;
      tip.text.text = refusal.text;
      tip.text.style.wordWrap = true;
      tip.text.style.wordWrapWidth = Math.max(120, Math.min(560, this.app.screen.width - RISER_TIP_LEFT_INSET_PX - 20));
      tip.text.style.align = 'center';
      const tipPadding = 4;
      const tipWidth = tip.text.width + 2 * tipPadding;
      const tipHeight = tip.text.height + 2 * tipPadding;
      const ringOnCanvas = this.world.toGlobal(refusedAnchor.anchorPt);
      const layout = layoutRiserTip({
        ringX: ringOnCanvas.x,
        ringY: ringOnCanvas.y,
        canvasWidth: this.app.screen.width,
        tipWidth,
        tipHeight,
        gap: FITTING_MARKER_RADIUS_WORLD * this.world.scale.x + 12,
        marginLeft: RISER_TIP_LEFT_INSET_PX,
      });
      const tipOffsetY = FITTING_MARKER_RADIUS_WORLD + 12 / this.world.scale.x;
      tip.text.anchor.set(0.5, layout.below ? 0 : 1);
      drawRiserBadgeBox(tip.background, -tip.text.width / 2 - tipPadding, layout.below ? -tipPadding : -tip.text.height - tipPadding, tipWidth, tipHeight, 0.92, RISER_ANCHOR_REFUSED_COLOR);
      tip.container.position.set(refusedAnchor.anchorPt.x + layout.dx / this.world.scale.x, refusedAnchor.anchorPt.y + (layout.below ? tipOffsetY : -tipOffsetY));
      tip.container.scale.set(1 / this.world.scale.x);
      tip.container.visible = true;
    } else if (this.riserAnchorTip) {
      this.riserAnchorTip.container.visible = false;
    }
    let labelCount = 0;
    for (const anchor of visibleAnchors) {
      if (anchor === refusedAnchor && this.tool === 'draw-segment') continue;
      const color = this.riserAnchorRefusal?.riserId === anchor.riserId ? RISER_ANCHOR_REFUSED_COLOR : RISER_MARK_COLOR;
      if (labelCount === this.riserAnchorLabels.length) {
        const label = createRiserBadge(11, 0x1a1a1a, 0, 0.5);
        this.riserAnchorLabels.push(label);
        this.world.addChild(label.container);
      }
      const label = this.riserAnchorLabels[labelCount++];
      const padding = 3;
      const ringRadius = FITTING_MARKER_RADIUS_WORLD + 8 / this.world.scale.x;
      label.text.text = anchor.label;
      drawRiserBadgeBox(label.background, -padding, -label.text.height / 2 - padding, label.text.width + 2 * padding, label.text.height + 2 * padding, 0.9, color);
      label.container.position.set(anchor.anchorPt.x + ringRadius + (4 + padding) / this.world.scale.x, anchor.anchorPt.y);
      label.container.scale.set(1 / this.world.scale.x);
      label.container.visible = true;
    }
    for (let i = labelCount; i < this.riserAnchorLabels.length; i++) this.riserAnchorLabels[i].container.visible = false;
    if (this.routePreview) drawRoutePreview(this.overlay, this.routePreview, 1 / this.world.scale.x);
    for (const id of this.doc.selectedIds) {
      const element = state.stamps[id] ?? state.segments[id] ?? state.fittings[id] ?? state.annotations[id];
      if (!element || (element.pageIndex ?? 0) !== this.doc.pageIndex) continue;
      const stampData = state.stamps[id];
      if (stampData) {
        const corners = this.stampCornersWorld(stampData);
        this.overlay.moveTo(corners[0].x, corners[0].y);
        for (const c of corners.slice(1)) this.overlay.lineTo(c.x, c.y);
        this.overlay.closePath();
        this.overlay.stroke({ width: 2 / this.world.scale.x, color: 0x00e5ff });
        continue;
      }
      // The selection box is always the bounding AABB, a plain rect — even for a rotated textbox, whose own outline (drawn separately in drawAnnotation) is the true rotated quad.
      const bounds = this.resolveSelectableBoundsWorld(this.selectableRefForId(id, state), state);
      if (!bounds) continue;
      // A horizontal/vertical segment (or line annotation) has a zero-thickness AABB, which strokes as nothing — widen each thin axis to a minimum on-screen size, drawing only (hit-testing and snapping keep the true bounds).
      const minSize = SELECTION_BOX_MIN_SCREEN_PX / this.world.scale.x;
      const padX = Math.max(0, (minSize - (bounds.maxX - bounds.minX)) / 2);
      const padY = Math.max(0, (minSize - (bounds.maxY - bounds.minY)) / 2);
      this.overlay
        .rect(bounds.minX - padX, bounds.minY - padY, bounds.maxX - bounds.minX + 2 * padX, bounds.maxY - bounds.minY + 2 * padY)
        .stroke({ width: 2 / this.world.scale.x, color: 0x00e5ff });
    }

    this.drawCircuitLines(state);

    if ((this.tool === 'circuit-add-terminals' || this.tool === 'circuit-assign-panel') && this.circuitToolHover) {
      const hovered = state.stamps[this.circuitToolHover.stampId];
      if (hovered) {
        const corners = this.stampCornersWorld(hovered);
        this.overlay.moveTo(corners[0].x, corners[0].y);
        for (const c of corners.slice(1)) this.overlay.lineTo(c.x, c.y);
        this.overlay.closePath();
        this.overlay.stroke({ width: 3 / this.world.scale.x, color: CIRCUIT_TOOL_HOVER_COLOR[this.circuitToolHover.status] });
      }
    }

    const handle = this.getRotationHandleWorld();
    if (handle) {
      this.overlay.circle(handle.x, handle.y, HANDLE_HIT_RADIUS_SCREEN_PX / this.world.scale.x);
      this.overlay.fill({ color: 0x00e5ff, alpha: 0.85 });
    }

    for (const resizeHandle of this.getResizeHandlesWorld()) {
      this.overlay.circle(resizeHandle.position.x, resizeHandle.position.y, HANDLE_HIT_RADIUS_SCREEN_PX / this.world.scale.x);
      this.overlay.fill({ color: 0xffee58, alpha: 0.9 });
    }

    if (this.drag.kind === 'rubber-band' || this.drag.kind === 'room-vertex-box') {
      const { startWorld, currentWorld } = this.drag;
      const x = Math.min(startWorld.x, currentWorld.x);
      const y = Math.min(startWorld.y, currentWorld.y);
      const w = Math.abs(currentWorld.x - startWorld.x);
      const h = Math.abs(currentWorld.y - startWorld.y);
      this.overlay
        .rect(x, y, w, h)
        .fill({ color: 0x00e5ff, alpha: 0.1 })
        .stroke({ width: 1 / this.world.scale.x, color: 0x00e5ff });
    }

    for (const p of this.pendingPoints) {
      this.overlay.circle(p.x, p.y, 4 / this.world.scale.x).fill({ color: 0xffb300 });
    }

    const snapTool = this.tool === 'calibrate' ? this.calibrateTool : this.tool === 'measure' ? this.measureTool : null;
    if (snapTool) {
      const snapLine = snapTool.getSnapLine();
      if (snapLine) {
        this.overlay.moveTo(snapLine.from.x, snapLine.from.y).lineTo(snapLine.to.x, snapLine.to.y).stroke({ width: 3 / this.world.scale.x, color: 0xff4081, alpha: 0.8 });
      }
      const preview = snapTool.getPreview();
      if (preview) {
        const [anchor] = this.pendingPoints;
        if (anchor) {
          this.overlay.moveTo(anchor.x, anchor.y).lineTo(preview.x, preview.y).stroke({ width: 1.5 / this.world.scale.x, color: 0xffb300 });
        }
        this.overlay.circle(preview.x, preview.y, 5 / this.world.scale.x).fill({ color: 0xff4081 });
      }
    }
    this.drawMeasureDimension();

    const pendingSegmentStart = this.drawSegmentTool.getPendingStart();
    if (pendingSegmentStart) {
      const p = pendingSegmentStart.worldPosition;
      this.overlay.circle(p.x, p.y, 5 / this.world.scale.x).fill({ color: 0xffa726 });
      const pendingSegmentCursor = this.drawSegmentTool.getPendingCursor();
      if (pendingSegmentCursor) {
        const visuals = this.resolveNetworkTypeVisuals(this.activeNetworkTypeId);
        this.overlay
          .moveTo(p.x, p.y)
          .lineTo(pendingSegmentCursor.x, pendingSegmentCursor.y)
          .stroke({ width: 2 / this.world.scale.x, color: visuals.color });
      }
    }

    if (this.drag.kind === 'draw-freehand' && this.drag.points.length > 1) {
      const [first, ...rest] = this.drag.points;
      this.overlay.moveTo(first.x, first.y);
      for (const p of rest) this.overlay.lineTo(p.x, p.y);
      this.overlay.stroke({ width: 2 / this.world.scale.x, color: 0x42a5f5 });
    }

    if (this.drag.kind === 'draw-shape') {
      const { shapeKind, startWorld, currentWorld } = this.drag;
      if (shapeKind === 'circle') {
        const radius = Math.hypot(currentWorld.x - startWorld.x, currentWorld.y - startWorld.y);
        this.overlay.circle(startWorld.x, startWorld.y, radius).stroke({ width: 2 / this.world.scale.x, color: 0x42a5f5 });
      } else {
        const x = Math.min(startWorld.x, currentWorld.x);
        const y = Math.min(startWorld.y, currentWorld.y);
        const w = Math.abs(currentWorld.x - startWorld.x);
        const h = Math.abs(currentWorld.y - startWorld.y);
        this.overlay.rect(x, y, w, h).stroke({ width: 2 / this.world.scale.x, color: 0x42a5f5 });
      }
    }

    if (this.drag.kind === 'move-selection') {
      for (const guide of this.drag.guides) {
        if (guide.axis === 'x') {
          this.overlay.moveTo(guide.value, guide.from).lineTo(guide.value, guide.to);
        } else {
          this.overlay.moveTo(guide.from, guide.value).lineTo(guide.to, guide.value);
        }
        this.overlay.stroke({ width: 1 / this.world.scale.x, color: 0xff4081 });
      }
    }

    if (this.stampGhostSprite?.visible) {
      for (const guide of this.stampGhostGuides) {
        if (guide.axis === 'x') {
          this.overlay.moveTo(guide.value, guide.from).lineTo(guide.value, guide.to);
        } else {
          this.overlay.moveTo(guide.from, guide.value).lineTo(guide.to, guide.value);
        }
        this.overlay.stroke({ width: 1 / this.world.scale.x, color: 0xff4081 });
      }
    }

    for (const guide of this.drawSegmentTool.getGuides()) {
      if (guide.axis === 'x') {
        this.overlay.moveTo(guide.value, guide.from).lineTo(guide.value, guide.to);
      } else {
        this.overlay.moveTo(guide.from, guide.value).lineTo(guide.to, guide.value);
      }
      this.overlay.stroke({ width: 1 / this.world.scale.x, color: 0xff4081 });
    }

    if (this.drag.kind === 'draw-highlight') {
      const { startWorld, currentWorld } = this.drag;
      const x = Math.min(startWorld.x, currentWorld.x);
      const y = Math.min(startWorld.y, currentWorld.y);
      const w = Math.abs(currentWorld.x - startWorld.x);
      const h = Math.abs(currentWorld.y - startWorld.y);
      this.overlay.rect(x, y, w, h).fill({ color: 0xfff176, alpha: 0.35 }).stroke({ width: 1 / this.world.scale.x, color: 0xf9a825 });
    }

    const pendingPolylinePoints = this.drawPolylineTool.getPendingVertices();
    if (pendingPolylinePoints.length > 0) {
      const [first, ...rest] = pendingPolylinePoints;
      this.overlay.moveTo(first.x, first.y);
      for (const p of rest) this.overlay.lineTo(p.x, p.y);
      const pendingPolylineCursor = this.drawPolylineTool.getPendingCursor();
      if (pendingPolylineCursor) this.overlay.lineTo(pendingPolylineCursor.x, pendingPolylineCursor.y);
      this.overlay.stroke({ width: 2 / this.world.scale.x, color: 0x42a5f5 });
      for (const p of pendingPolylinePoints) {
        this.overlay.circle(p.x, p.y, 4 / this.world.scale.x).fill({ color: 0xffb300 });
      }
    }
  }
}
