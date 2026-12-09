import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  buildQuantityTables,
  buildRoomExportTable,
  buildSheetSummary,
  buildStampPropertyContext,
  DEFAULT_STAMP_LABEL_VISIBILITY,
  getStampDefinition,
  isLibraryStampId,
  makeProjectUuid,
  parseBuildingFile,
  SCHEMATIC_TEMPLATE_LIBRARY,
  calibrationFromScale,
  computeNetworks,
  DEFAULT_CEILING_HEIGHT_MM,
  getNetworkTypeFromLibrary,
  riserFittingIdsForSheets,
  STAMP_LIBRARY,
  SAVED_STAMPS_SOURCE_ID,
  type BuildingFile,
  type BuildingSheet,
  type Discipline,
  type RiserArrowPair,
  type RoomNeed,
  type RoomType,
  type PlacementRule,
  type NetworkType,
  type PlacementWorkerLike,
  type ProjectDocument,
  type QuantityResult,
  type RoomDetectionClient,
  type ReconciliationReport,
  replaceMintedId,
  type SchematicSymbol,
  type SchematicTemplate,
  type SheetLocation,
  type StampCategory,
  type StampDefinition,
  type StampLabel,
  type StampLabelVisibility,
  withMovedLocation,
  wantsNewProjectUuid,
} from '@mepapp/core';
import { DEFAULT_SNAP_RADIUS_SCREEN_PX, DEFAULT_ANGLE_SNAP_DEGREES, isCircuitsTool, type PdfExportReceipt, type WallDebugState } from '@mepapp/render';
import type { PdfDocumentHandle, PdfEngine } from '@mepapp/pdf-engine';
import { useSketchScene } from './useSketchScene.js';
import { WallDebugPanel } from './components/WallDebugPanel.js';
import { loadDefinitionBitmap } from './stampBitmap.js';
import { Rail } from './components/Rail.js';
import type { RailActionId } from './toolRegistry.js';
import { CanvasContextMenu } from './components/CanvasContextMenu.js';
import { DockPanel, type DockTabDef } from './components/DockPanel.js';
import { classifyStampsForDelete, bulkDeleteMessage } from './stampBulkDelete.js';
import { StampsPanel, getVisibleStampDefinitions, iconUrlFor, pickStampDefinition } from './components/StampsPanel.js';
import type { StampLabelLanguage } from './components/LanguageToggle.js';
import type { StampCategoryFilter } from './components/CategorySwitcher.js';
import { useRoomSelection } from './useRoomSelection.js';
import { PropertiesPanel } from './components/PropertiesPanel.js';
import { StatusBar } from './components/StatusBar.js';
import { ToastStack, useToasts } from './components/Toasts.js';
import { isSaveCancelled, saveFailureKey, saveFailureText, summaryFailureText } from './saveFailure.js';
import { DrawingsPanel } from './components/DrawingsPanel.js';
import { useNetworkTreeState } from './useNetworkTreeState.js';
import { CircuitsToolbar } from './components/CircuitsToolbar.js';
import { NetworkTreePanel } from './components/NetworkTreePanel.js';
import { MenuButton } from './components/MenuButton.js';
import { quantityTablesToXlsx } from './quantitiesExport.js';
import {
  buildBuildingScopeTables,
  needsSaveBeforeExport,
  readSummaries,
  scopeBuildingChoices,
  scopeFileName,
  statSheets,
  withWarningsSheet,
  type ExportScope,
} from './quantitiesScope.js';
import { QuantitiesScopeDialog } from './components/QuantitiesScopeDialog.js';
import { SaveBeforeExportDialog } from './components/SaveBeforeExportDialog.js';
import { roomTableToXlsx } from './roomExport.js';
import { DocumentSwitcher } from './components/DocumentSwitcher.js';
import { RoomToolBar } from './components/RoomToolBar.js';
import { Dialog } from './components/Dialog.js';
import { CalibrationDialog } from './components/CalibrationDialog.js';
import { RiserConflictDialog } from './components/RiserConflictDialog.js';
import { RiserScaleDialog } from './components/RiserScaleDialog.js';
import { RiserDeleteDialog } from './components/RiserDeleteDialog.js';
import { SettingsDialog, MIN_SNAP_RADIUS_PX, MAX_SNAP_RADIUS_PX, MIN_ANGLE_SNAP_DEGREES, MAX_ANGLE_SNAP_DEGREES } from './components/SettingsDialog.js';
import { GlobalPropertiesDialog, type GlobalPropertyDefs, type GlobalPropertyRenames } from './components/GlobalPropertiesDialog.js';
import { ManageBuildingsDialog, type SheetNotice, type SheetOpenResult } from './components/ManageBuildingsDialog.js';
import { SheetFileCache } from './sheetFileCache.js';
import { DuplicateDocumentDialog } from './components/DuplicateDocumentDialog.js';
import { ElementEditorDialog } from './components/ElementEditorDialog.js';
import { StampLabelsDialog } from './components/StampLabelsDialog.js';
import { StampPickerDialog } from './components/StampPickerDialog.js';
import { CircuitTypesDialog } from './components/CircuitTypesDialog.js';
import { SchematicDialog } from './components/SchematicDialog.js';
import { NetworkTypeEditorDialog, type NetworkTypeEditPatch } from './components/NetworkTypeEditorDialog.js';
import { useBuilding } from './useBuilding.js';
import { useBuildingRisers } from './useBuildingRisers.js';
import { useRiserFlowInputs } from './useRiserFlowInputs.js';
import { activeSheetOf, buildRiserAnchors, riserOfFitting } from './riserActions.js';
import { notJoinedHintFor, risersOfNetwork, segmentRiserHint } from './riserSegmentHint.js';
import { capacityViewOf, fittingRiserLinesOf } from './riserCapacity.js';
import { checkOpenedDocument } from './documentIdentity.js';
import { pathOfTarget } from './buildingPdfInfo.js';
import { findOpenDocumentByPath } from './openDocumentMatch.js';
import { currentSheetLabel, rebuildResultText } from './buildingStatus.js';
import { currentSheetLevelId } from './buildingTree.js';
import { displayedPageInfos, readBuildingForExport, stampNameLookups, summaryAfterSave } from './buildingContext.js';
import { openDocumentRows } from './openDocumentsView.js';
import { shouldWriteSummaryOnOpen } from './summaryOnOpen.js';
import { matchingMintedIds, mintedAdoptions } from './adoptSheetId.js';
import { rebuildSummaries, type RebuildResult } from './rebuildSummaries.js';
import { loadCustomTemplates, saveCustomTemplates } from './schematicTemplateStorage.js';
import { loadRoomNeeds, saveRoomNeeds } from './roomNeedStorage.js';
import { loadRoomTypes, saveRoomTypes } from './roomTypeStorage.js';
import { AutoPlaceDialog } from './components/AutoPlaceDialog.js';
import { RouteDialog } from './components/RouteDialog.js';
import { SizeDialog } from './components/SizeDialog.js';
import { getStampAppearanceDefault } from './stampAppearanceDefaults.js';
import { clearRuleMoveReport, loadPlacementRules, loadRuleMoveReport, loadUncheckedRuleIds, moveStoredOldRules, savePlacementRules, saveUncheckedRuleIds } from './placementRuleStorage.js';
import { loadRouteRoomTypeIds, saveRouteRoomTypeIds } from './routeAreaStorage.js';
import { stampLabelFor } from './stampVisibility.js';
import { loadCustomSymbols, saveCustomSymbols } from './schematicSymbolStorage.js';
import { WelcomeScreen } from './components/WelcomeScreen.js';
import { IconFlow } from './icons.js';
import type { DisciplineGroup } from './disciplineGroups.js';
import { useUserStampLibrary } from './useUserStampLibrary.js';
import { confirmDialog, setAppDialogs } from './confirmDialog.js';
import {
  browserImageSizeDecoder,
  createLibrarySource,
  deleteSavedStamp,
  saveUserStampAs,
  saveUserStampEdits,
  setUserStampHidden,
  showHiddenStamps,
  syncLibrarySource,
  userStampLabelTaken,
} from './userStampLibrary.js';
import { useShowBuiltInStamps } from './builtInStampsSetting.js';
import { LibrarySourceDialog } from './components/LibrarySourceDialog.js';
import { LibraryFoldersDialog } from './components/LibraryFoldersDialog.js';
import { libraryFolderOf, type AppDialogs, type BuildingRef, type BuildingStorageKind, type BuildingStore, type CloseGuard, type FileAccess, type FileTarget, type FileTypeFilter, type LibraryFolderRef, type LibrarySourceRecord, type LibraryStore, type OpenedFile, type PdfHandleStore, pdfHandleFileKey } from '@mepapp/platform';
import {
  openStoredHandle,
  pickerBlockedNotice,
  removedKeys,
  sheetFileKey,
  sheetHasFile,
  sheetKeySet,
  shouldDeleteHandle,
  storableHandle,
  storedOpenNotice,
  pickedOtherFileNotice,
  type StoredOpenOutcome,
} from './pdfHandles.js';
import { isChangedFile } from './changedFile.js';
import type { FolderMatch } from './pdfFolder.js';
import { usePdfFolder } from './usePdfFolder.js';
import './theme.css';

const NO_SHEETS: BuildingSheet[] = [];

// The project and the displayed page sizes of one document, read together.
type DocumentSnapshot = { project: ProjectDocument; pageInfos: ReturnType<typeof displayedPageInfos> };

export interface PdfPageLoadResult {
  bitmap: ImageBitmap;
  pageWidthPt: number; // display-space (post-rotation) dimensions, per @mepapp/core's displayDimensions
  pageHeightPt: number;
  // The still-open document handle, kept so the app can later sync the
  // domain model back into this same PDF (exportToPdf) and download it.
  handle: PdfDocumentHandle;
}

export interface MepSketchAppProps {
  // Kept as a prop (not a direct @mepapp/pdf-engine-mupdf import) so this
  // component stays engine-agnostic — the app shell picks which PdfEngine to wire in.
  onLoadPdfPage: (file: File) => Promise<PdfPageLoadResult>;
  /** Renders a different page of an already-open handle — status bar page navigation, reusing the open PDF instead of re-parsing the file. */
  onLoadPdfPageAt: (handle: PdfDocumentHandle, pageIndex: number) => Promise<PdfPageLoadResult>;
  // AGPLv3 section 13: a network service running a modified version of this
  // app must offer the exact corresponding source. The app shell computes
  // this link (it knows the build's commit SHA); this component just shows it.
  correspondingSourceUrl?: string;
  /** Creates the room detection client (a Web Worker behind it). Without it the room menu items are disabled. */
  createRoomDetectionClient?: () => RoomDetectionClient;
  /** Creates the Web Worker that calculates the plans of the placement rule guide. Without it the guide calculates on the main thread. */
  createPlacementWorker?: () => PlacementWorkerLike;
  /** Resolves a stamp-library definition's iconRef to a fetchable URL. Defaults to apps/web's copy under /stamps/. */
  resolveStampIconUrl?: (iconRef: string) => string;
  /** Storage for the user's custom stamp library folders. Without it the feature is unavailable. */
  libraryStore?: LibraryStore;
  /** File and folder pickers, reads and writes: the browser's on the web, native dialogs on desktop. */
  fileAccess: FileAccess;
  /** Warns before the tab or window closes with unsaved changes. */
  closeGuard: CloseGuard;
  /** Yes/no questions: window.confirm on the web, a native dialog on desktop. */
  dialogs: AppDialogs;
  /** Creates the store of a building file from its ref. Without it the building features are unavailable. */
  makeBuildingStore?: (ref: BuildingRef, target?: unknown) => BuildingStore;
  /** Where a building lives: a picked file, inside the browser, or nowhere. Default 'file'. */
  buildingStorage?: BuildingStorageKind;
  /** Gives the app shell the adopt action (null on unmount). The dev hook of the web app loads a building through it. */
  onBuildingReady?: (api: { adopt: (store: BuildingStore) => Promise<void> } | null) => void;
  /** Reads the PDFs of a building. Needed for Read summaries now. */
  pdfEngine?: PdfEngine;
  /** Gives the app shell the rebuild action (null on unmount). A browser check starts it from the dev console. */
  onRebuildReady?: (run: ((read?: (sheet: BuildingSheet) => Promise<File | undefined>) => Promise<RebuildResult | undefined>) | null) => void;
  /** Keeps the file handles of the PDFs of a building (Chrome and Edge). Without it a sheet needs the file picker after each restart. */
  pdfHandleStore?: PdfHandleStore;
}

const DEFAULT_RESOLVE_ICON_URL = (iconRef: string) => `/stamps/${iconRef}`;

const PDF_FILE_TYPES: FileTypeFilter[] = [{ description: 'PDF', mimeType: 'application/pdf', extensions: ['pdf'] }];
const FILE_TASK_BUSY_STATUS = 'Wait until the current open or save has finished.';
const JSON_FILE_TYPES: FileTypeFilter[] = [{ description: 'JSON', mimeType: 'application/json', extensions: ['json'] }];
const XLSX_FILE_TYPES: FileTypeFilter[] = [{ description: 'Excel workbook', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', extensions: ['xlsx'] }];

const ROOM_GAP_STORAGE_KEY = 'mepapp.settings.roomGapMm.v1';
const CEILING_HEIGHT_STORAGE_KEY = 'mepapp.settings.ceilingHeightMm.v1';

function readStoredNumber(key: string, fallback: number): number {
  try {
    const raw = window.localStorage.getItem(key);
    const value = raw === null ? NaN : Number(raw);
    return Number.isFinite(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function storeNumber(key: string, value: number): void {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Storage can be blocked; the setting then lasts for this session only.
  }
}

const SNAP_RADIUS_STORAGE_KEY = 'mepapp.settings.snapRadiusPx.v1';
const ANGLE_SNAP_STORAGE_KEY = 'mepapp.settings.angleSnapDegrees.v1';
const LABEL_LANGUAGE_STORAGE_KEY = 'mepapp.settings.labelLanguage.v1';
const ONBOARDING_STORAGE_KEY = 'mepapp.onboarding.seen.v1';
const CUSTOM_PROPERTIES_STORAGE_KEY = 'mepapp.customProperties.v1';
const LABEL_VISIBILITY_STORAGE_KEY = 'mepapp.settings.labelVisibility.v1';
const EMPTY_CUSTOM_PROPERTY_DEFS: GlobalPropertyDefs = { terminal: [], equipment: [], circuit: [], room: [] };

function loadCustomPropertyDefs(): GlobalPropertyDefs {
  try {
    const raw = localStorage.getItem(CUSTOM_PROPERTIES_STORAGE_KEY);
    if (!raw) return EMPTY_CUSTOM_PROPERTY_DEFS;
    const parsed = JSON.parse(raw) as Partial<GlobalPropertyDefs>;
    return {
      terminal: Array.isArray(parsed.terminal) ? parsed.terminal : [],
      equipment: Array.isArray(parsed.equipment) ? parsed.equipment : [],
      circuit: Array.isArray(parsed.circuit) ? parsed.circuit : [],
      room: Array.isArray(parsed.room) ? parsed.room : [],
    };
  } catch {
    return EMPTY_CUSTOM_PROPERTY_DEFS;
  }
}

function loadLabelVisibility(): StampLabelVisibility {
  try {
    const raw = localStorage.getItem(LABEL_VISIBILITY_STORAGE_KEY);
    if (!raw) return DEFAULT_STAMP_LABEL_VISIBILITY;
    const parsed = JSON.parse(raw) as Partial<StampLabelVisibility>;
    return {
      enabled: parsed.enabled !== false,
      hiddenDefinitionIds: Array.isArray(parsed.hiddenDefinitionIds) ? parsed.hiddenDefinitionIds : [],
      hiddenGroups: Array.isArray(parsed.hiddenGroups) ? parsed.hiddenGroups : [],
    };
  } catch {
    return DEFAULT_STAMP_LABEL_VISIBILITY;
  }
}

function pdfBlob(bytes: Uint8Array<ArrayBuffer>): Blob {
  return new Blob([bytes], { type: 'application/pdf' });
}

function pageMissingResult(sheet: BuildingSheet, pageCount: number): SheetOpenResult {
  return {
    ok: false,
    message: `Could not open ${sheet.location.fileName} page ${sheet.pageIndex + 1}. The file has ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}.`,
    pageMissing: true,
  };
}

/** The first discipline of a Stamps-panel discipline group — the default for a newly added stamp folder. */
function defaultDisciplineFor(group: DisciplineGroup | null): Discipline {
  switch (group) {
    case 'hvac':
      return 'ventilation';
    case 'plumbing':
      return 'plumbing';
    case 'electrical':
      return 'electrical';
    case 'fire':
      return 'fireProtection';
    default:
      return 'other';
  }
}

export function MepSketchApp({
  onLoadPdfPage,
  onLoadPdfPageAt,
  correspondingSourceUrl,
  createRoomDetectionClient,
  createPlacementWorker,
  resolveStampIconUrl = DEFAULT_RESOLVE_ICON_URL,
  libraryStore,
  fileAccess,
  closeGuard,
  dialogs,
  makeBuildingStore,
  buildingStorage,
  onBuildingReady,
  pdfEngine,
  onRebuildReady,
  pdfHandleStore,
}: MepSketchAppProps) {
  useEffect(() => setAppDialogs(dialogs), [dialogs]);
  const userStampLibrary = useUserStampLibrary(libraryStore, fileAccess.capabilities.folders);
  const [showBuiltInStamps, setShowBuiltInStamps] = useShowBuiltInStamps();
  const missingUserStampIds = useMemo(
    () => new Set(userStampLibrary.records.filter((record) => record.missingFromFolder).map((record) => record.id)),
    [userStampLibrary.records],
  );
  const {
    containerRef,
    sceneRef,
    ready,
    tool,
    selection,
    selectedSegment,
    selectedSegments,
    selectedFitting,
    hasSelection,
    allStamps,
    networkSummaries,
    networkTypes,
    customStampDefinitions,
    stampLabelLayouts,
    circuits,
    panels,
    panelSections,
    circuitTypes,
    schematics,
    schematicProjectFields,
    selectedCircuitId,
    setSelectedCircuitId,
    selectedPanelId,
    setSelectedPanelId,
    circuitToolTargetId,
    selectionFromCanvas,
    showCircuitLines,
    setShowCircuitLines,
    zoom,
    pageIndex,
    pageCount,
    calibration,
    measurementMm,
    calibrationPrompt,
    setCalibrationPrompt,
    textboxPrompt,
    setTextboxPrompt,
    canvasContextMenuRequest,
    setCanvasContextMenuRequest,
    drawingSummary,
    flowResult,
    documents,
    activeDocumentId,
    activePdfHandle,
  } = useSketchScene();

  const { toasts, pushToast, dismissToast, dismissToastKey } = useToasts();
  const [status, setStatus] = useState('');
  useEffect(() => {
    setStatus((s) => (/^Saved [^,]*\.$/.test(s) ? '' : s));
  }, [activeDocumentId]);
  const handleDetectRooms = useCallback(async () => {
    const scene = sceneRef.current;
    if (!scene || !createRoomDetectionClient || roomAbortRef.current) return;
    const client = (roomClientRef.current ??= createRoomDetectionClient());
    const abort = new AbortController();
    roomAbortRef.current = abort;
    setRoomsDetecting(true);
    try {
      const result = await scene.detectRooms(client, { onProgress: (fraction, phase) => setStatus(`Detecting rooms: ${phase} ${Math.round(fraction * 100)}%`), signal: abort.signal });
      if (result) {
        setStatus(`Placed ${result.found} rooms from ${result.labels} room names.`);
        pushToast({
          message: `Placed ${result.found} rooms.${result.review > 0 ? ` ${result.review} need a check (orange).` : ''}${result.missing > 0 ? ` ${result.missing} names had no room.` : ''}${result.adjusted > 0 ? ` ${result.adjusted} existing rooms were adjusted so rooms do not overlap.` : ''}`,
          kind: 'info',
        });
      } else setStatus('');
    } catch (err) {
      const cancelled = (err as Error).name === 'RoomDetectionCancelled';
      setStatus(cancelled ? 'Room detection cancelled.' : `Room detection failed: ${(err as Error).message}`);
    } finally {
      roomAbortRef.current = null;
      setRoomsDetecting(false);
    }
  }, [createRoomDetectionClient, pushToast, sceneRef]);
  const handleCancelRoomDetection = useCallback(() => roomAbortRef.current?.abort(), []);
  const [wallDebugVisible, setWallDebugVisible] = useState(false);
  const handleToggleWallDebug = useCallback(() => sceneRef.current?.setWallDebugVisible(!sceneRef.current.getWallDebugState().visible), [sceneRef]);
  useEffect(() => {
    const scene = sceneRef.current;
    if (!ready || !scene) return;
    const onChanged = (s: WallDebugState) => setWallDebugVisible(s.visible);
    scene.on('wallDebugChanged', onChanged);
    return () => scene.off('wallDebugChanged', onChanged);
  }, [ready, sceneRef]);
  const [routeAreaVisible, setRouteAreaVisible] = useState(false);
  const handleToggleRouteArea = useCallback(() => sceneRef.current?.setRouteAreaVisible(!sceneRef.current.isRouteAreaVisible()), [sceneRef]);
  const handleRailAction = (action: RailActionId) => {
    switch (action) {
      case 'route': setRouteOpen(true); break;
      case 'size': setSizeOpen(true); break;
      case 'route-area': handleToggleRouteArea(); break;
    }
  };
  useEffect(() => {
    const scene = sceneRef.current;
    if (!ready || !scene) return;
    setRouteAreaVisible(scene.isRouteAreaVisible());
    const onChanged = (visible: boolean) => setRouteAreaVisible(visible);
    scene.on('routeAreaVisibleChanged', onChanged);
    return () => scene.off('routeAreaVisibleChanged', onChanged);
  }, [ready, sceneRef]);
  useEffect(() => {
    const scene = sceneRef.current;
    if (!ready || !scene) return;
    setRoomsVisible(scene.isRoomsVisible());
    scene.on('roomsVisibleChanged', setRoomsVisible);
    return () => scene.off('roomsVisibleChanged', setRoomsVisible);
  }, [ready, sceneRef]);
  const [openPortsVisible, setOpenPortsVisible] = useState(true);
  useEffect(() => {
    const scene = sceneRef.current;
    if (!ready || !scene) return;
    setOpenPortsVisible(scene.isOpenPortsVisible());
    scene.on('openPortsVisibleChanged', setOpenPortsVisible);
    return () => scene.off('openPortsVisibleChanged', setOpenPortsVisible);
  }, [ready, sceneRef]);
  const roomClientRef = useRef<RoomDetectionClient | null>(null);
  const roomAbortRef = useRef<AbortController | null>(null);
  const [roomsDetecting, setRoomsDetecting] = useState(false);
  const [roomGapMm, setRoomGapMm] = useState(() => readStoredNumber(ROOM_GAP_STORAGE_KEY, 1000));
  const selectedRooms = useRoomSelection(sceneRef, ready);
  useEffect(() => {
    if (ready) sceneRef.current?.setRoomSettings({ gapMm: roomGapMm });
  }, [ready, roomGapMm, sceneRef]);
  const [ceilingHeightMm, setCeilingHeightMm] = useState(() => readStoredNumber(CEILING_HEIGHT_STORAGE_KEY, DEFAULT_CEILING_HEIGHT_MM));
  useEffect(() => {
    if (ready) sceneRef.current?.setGlobalCeilingHeight(ceilingHeightMm);
  }, [ready, ceilingHeightMm, sceneRef]);
  const [roomsVisible, setRoomsVisible] = useState(true);
  useEffect(() => () => roomClientRef.current?.dispose(), []);
  const networkTreeState = useNetworkTreeState();
  useEffect(() => {
    const scene = sceneRef.current;
    if (!ready || !scene) return;
    scene.on('notice', pushToast);
    return () => scene.off('notice', pushToast);
  }, [ready, sceneRef, pushToast]);
  const [textboxInput, setTextboxInput] = useState('');
  const [reconciliation, setReconciliation] = useState<ReconciliationReport | null>(null);
  const [disciplineGroup, setDisciplineGroup] = useState<DisciplineGroup | null>(null);
  const [stampCategoryFilter, setStampCategoryFilter] = useState<StampCategoryFilter>('terminal');
  const [labelLanguage, setLabelLanguage] = useState<StampLabelLanguage>(() =>
    localStorage.getItem(LABEL_LANGUAGE_STORAGE_KEY) === 'nl' ? 'nl' : 'en',
  );
  const [activeDefinitionId, setActiveDefinitionId] = useState<string | null>(null);
  const [activeNetworkTypeId, setActiveNetworkTypeId] = useState<string | null>(null);
  useEffect(() => {
    const scene = sceneRef.current;
    if (!ready || !scene) return;
    scene.on('activeNetworkTypeChanged', setActiveNetworkTypeId);
    return () => scene.off('activeNetworkTypeChanged', setActiveNetworkTypeId);
  }, [ready, sceneRef]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [globalPropertiesOpen, setGlobalPropertiesOpen] = useState(false);
  const [customPropertyDefs, setCustomPropertyDefs] = useState<GlobalPropertyDefs>(loadCustomPropertyDefs);
  const [labelVisibility, setLabelVisibility] = useState<StampLabelVisibility>(loadLabelVisibility);
  const [manageBuildingsOpen, setManageBuildingsOpen] = useState(false);
  const [quantitiesScopeDialog, setQuantitiesScopeDialog] = useState<{ building?: BuildingFile } | null>(null);
  const [exportSaveAsk, setExportSaveAsk] = useState<{ scope: ExportScope; building: BuildingFile | undefined; needsSaveAs: boolean } | null>(null);
  /** Element Editor dialog target — 'create' for a brand-new custom element, the definitionId being re-authored via a placed instance's "Edit ports…" (see PropertiesPanel), or 'duplicate' for a library stamp opened for editing via its Stamps tab tile (see handleDuplicateStampDefinition — `seed` keeps the library entry's own id, so the save is an override that every stamp placed from it follows, and carries a self-contained iconRef). */
  const [elementEditorTarget, setElementEditorTarget] = useState<
    { mode: 'create' } | { mode: 'edit'; definitionId: string } | { mode: 'duplicate'; seed: StampDefinition } | { mode: 'edit-user'; definition: StampDefinition } | null
  >(null);
  const [networkTypeEditorTarget, setNetworkTypeEditorTarget] = useState<NetworkType | null>(null);
  /** The placed stamp whose definition's label layout is open in StampLabelsDialog. */
  const [labelEditorStampId, setLabelEditorStampId] = useState<string | null>(null);
  const [replacePickerOpen, setReplacePickerOpen] = useState(false);
  const [circuitTypesOpen, setCircuitTypesOpen] = useState(false);
  const [schematicPanelId, setSchematicPanelId] = useState<string | null>(null);
  const [customSchematicTemplates, setCustomSchematicTemplates] = useState<SchematicTemplate[]>(() => loadCustomTemplates(typeof localStorage === 'undefined' ? undefined : localStorage));
  const [schematicTemplateId, setSchematicTemplateId] = useState(SCHEMATIC_TEMPLATE_LIBRARY[0].id);
  useEffect(() => saveCustomTemplates(typeof localStorage === 'undefined' ? undefined : localStorage, customSchematicTemplates), [customSchematicTemplates]);
  const [customSchematicSymbols, setCustomSchematicSymbols] = useState<SchematicSymbol[]>(() => loadCustomSymbols(typeof localStorage === 'undefined' ? undefined : localStorage));
  useEffect(() => saveCustomSymbols(typeof localStorage === 'undefined' ? undefined : localStorage, customSchematicSymbols), [customSchematicSymbols]);
  const buildingHook = useBuilding({ fileAccess, makeStore: makeBuildingStore, buildingStorage });
  const { flow: riserFlow, live: liveRiserNetworks } = useRiserFlowInputs({ sceneRef, ready, building: buildingHook.building });
  const risers = useBuildingRisers({
    sceneRef,
    ready,
    building: buildingHook.building,
    update: buildingHook.update,
    documents,
    activeDocumentId,
    pageIndex,
    calibration,
    pushToast,
    pathOfDocument: (documentId) => pathOfTarget(fileTargetsRef.current.get(documentId)),
    isLoading: () => fileTaskRef.current !== null,
    flow: riserFlow?.flow ?? null,
  });
  const riserMenuState = canvasContextMenuRequest ? risers.menuStateFor(canvasContextMenuRequest.target) : null;
  const buildingStore = buildingHook.building?.store;
  useEffect(() => {
    onBuildingReady?.({ adopt: buildingHook.adopt });
    return () => onBuildingReady?.(null);
  }, [onBuildingReady, buildingHook.adopt]);
  const buildingRef = useRef(buildingHook.building);
  buildingRef.current = buildingHook.building;
  const updateRef = useRef(buildingHook.update);
  updateRef.current = buildingHook.update;
  const [duplicatePrompt, setDuplicatePrompt] = useState<{
    documentId: string;
    fileName: string;
    storedName: string;
    storedPath?: string;
    projectUuid: string;
    location: SheetLocation;
    snapshot: DocumentSnapshot | null;
    file: File;
    target: FileTarget | undefined;
    projectUuidInFile: boolean;
    idInFile: boolean;
    loadMismatch: boolean;
  } | null>(null);
  const [onboardingSeen, setOnboardingSeen] = useState(() => localStorage.getItem(ONBOARDING_STORAGE_KEY) === '1');
  const [snapRadiusPx, setSnapRadiusPx] = useState(() => {
    const saved = Number(localStorage.getItem(SNAP_RADIUS_STORAGE_KEY));
    return saved >= MIN_SNAP_RADIUS_PX && saved <= MAX_SNAP_RADIUS_PX ? saved : DEFAULT_SNAP_RADIUS_SCREEN_PX;
  });
  const [angleSnapDegrees, setAngleSnapDegrees] = useState(() => {
    const saved = Number(localStorage.getItem(ANGLE_SNAP_STORAGE_KEY));
    return saved >= MIN_ANGLE_SNAP_DEGREES && saved <= MAX_ANGLE_SNAP_DEGREES ? saved : DEFAULT_ANGLE_SNAP_DEGREES;
  });
  const textboxRef = useRef<HTMLTextAreaElement | null>(null);

  // Applies the persisted/user-set snap radius to the scene once it exists
  // (SketchScene itself always starts at its own hardcoded default) and again
  // whenever Settings changes it.
  useEffect(() => {
    if (ready) sceneRef.current?.setSnapRadius(snapRadiusPx);
  }, [ready, snapRadiusPx, sceneRef]);

  // Same pattern as snapRadiusPx above, for the segment-drawing angle snap.
  useEffect(() => {
    if (ready) sceneRef.current?.setAngleSnapDegrees(angleSnapDegrees);
  }, [ready, angleSnapDegrees, sceneRef]);
  useEffect(() => {
    if (ready) sceneRef.current?.setLabelContext({ customPropertyDefs, labelLanguage });
  }, [ready, customPropertyDefs, labelLanguage, sceneRef]);
  useEffect(() => {
    if (ready) sceneRef.current?.setLabelVisibility(labelVisibility);
  }, [ready, labelVisibility, sceneRef]);
  // Before the libraries load: stored rules of the old shape move their own numbers to the room types once (room-type-calculations.md §4 question 11).
  const [ruleMoveReport, setRuleMoveReport] = useState<string[] | null>(() => {
    const storage = typeof localStorage === 'undefined' ? undefined : localStorage;
    return moveStoredOldRules(storage) ?? loadRuleMoveReport(storage);
  });
  const [roomTypes, setRoomTypes] = useState<RoomType[]>(() => loadRoomTypes(typeof localStorage === 'undefined' ? undefined : localStorage));
  useEffect(() => saveRoomTypes(typeof localStorage === 'undefined' ? undefined : localStorage, roomTypes), [roomTypes]);
  useEffect(() => {
    if (ready) sceneRef.current?.setRoomTypeLibrary(roomTypes);
  }, [ready, roomTypes, sceneRef]);
  const [roomNeeds, setRoomNeeds] = useState<RoomNeed[]>(() => loadRoomNeeds(typeof localStorage === 'undefined' ? undefined : localStorage));
  useEffect(() => saveRoomNeeds(typeof localStorage === 'undefined' ? undefined : localStorage, roomNeeds), [roomNeeds]);
  useEffect(() => {
    if (ready) sceneRef.current?.setRoomNeedLibrary(roomNeeds);
  }, [ready, roomNeeds, sceneRef]);
  const [placementRules, setPlacementRules] = useState<PlacementRule[]>(() => loadPlacementRules(typeof localStorage === 'undefined' ? undefined : localStorage));
  const [uncheckedRuleIds, setUncheckedRuleIds] = useState<string[]>(() => loadUncheckedRuleIds(typeof localStorage === 'undefined' ? undefined : localStorage));
  useEffect(() => saveUncheckedRuleIds(typeof localStorage === 'undefined' ? undefined : localStorage, uncheckedRuleIds), [uncheckedRuleIds]);
  const [routeRoomTypeIds, setRouteRoomTypeIds] = useState<string[]>(() => loadRouteRoomTypeIds(typeof localStorage === 'undefined' ? undefined : localStorage));
  useEffect(() => saveRouteRoomTypeIds(typeof localStorage === 'undefined' ? undefined : localStorage, routeRoomTypeIds), [routeRoomTypeIds]);
  useEffect(() => {
    if (ready) sceneRef.current?.setRouteAreaRoomTypes(routeRoomTypeIds);
  }, [ready, routeRoomTypeIds, sceneRef]);
  const [autoPlaceOpen, setAutoPlaceOpen] = useState(false);
  const [routeOpen, setRouteOpen] = useState(false);
  const [sizeOpen, setSizeOpen] = useState(false);
  /** Set while the stamp picker chooses the stamp of a placement rule. */
  const [ruleStampPick, setRuleStampPick] = useState<{ onPick: (definitionId: string) => void } | null>(null);
  useEffect(() => savePlacementRules(typeof localStorage === 'undefined' ? undefined : localStorage, placementRules), [placementRules]);
  const exportJson = useCallback(
    (data: unknown, suggestedName: string) =>
      void fileAccess.saveFileAs(suggestedName, JSON_FILE_TYPES, new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })).catch((err: unknown) => setStatus(`Failed to export ${suggestedName}: ${(err as Error).message}`)),
    [fileAccess],
  );
  const handleExportPlacementRules = useCallback((rules: PlacementRule[]) => exportJson(rules, 'placement-rules.json'), [exportJson]);
  const handleExportRoomTypes = useCallback((types: RoomType[], needs: RoomNeed[]) => exportJson({ roomTypes: types, roomNeeds: needs }, 'room-types.json'), [exportJson]);
  const handleLabelVisibilityChange = useCallback((next: StampLabelVisibility) => {
    setLabelVisibility(next);
    localStorage.setItem(LABEL_VISIBILITY_STORAGE_KEY, JSON.stringify(next));
  }, []);

  const handleChangeSnapRadiusPx = useCallback((px: number) => {
    setSnapRadiusPx(px);
    localStorage.setItem(SNAP_RADIUS_STORAGE_KEY, String(px));
  }, []);

  const handleChangeAngleSnapDegrees = useCallback((degrees: number) => {
    setAngleSnapDegrees(degrees);
    localStorage.setItem(ANGLE_SNAP_STORAGE_KEY, String(degrees));
  }, []);

  const handleChangeLabelLanguage = useCallback((language: StampLabelLanguage) => {
    setLabelLanguage(language);
    localStorage.setItem(LABEL_LANGUAGE_STORAGE_KEY, language);
  }, []);

  const handleDismissOnboarding = useCallback(() => {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    setOnboardingSeen(true);
  }, []);

  const handleSaveCustomPropertyDefs = useCallback(
    (next: GlobalPropertyDefs, renamed: GlobalPropertyRenames) => {
      sceneRef.current?.applyCustomPropertyCascade('terminal', customPropertyDefs.terminal, next.terminal, renamed.terminal);
      sceneRef.current?.applyCustomPropertyCascade('equipment', customPropertyDefs.equipment, next.equipment, renamed.equipment);
      sceneRef.current?.applyCustomPropertyCascade('circuit', customPropertyDefs.circuit, next.circuit, renamed.circuit);
      sceneRef.current?.applyCustomPropertyCascade('room', customPropertyDefs.room, next.room, renamed.room);
      setCustomPropertyDefs(next);
      localStorage.setItem(CUSTOM_PROPERTIES_STORAGE_KEY, JSON.stringify(next));
      setGlobalPropertiesOpen(false);
    },
    [sceneRef, customPropertyDefs],
  );

  /** Status bar's page nav — reuses the already-open PDF handle, no re-parse. View-only: see SketchScene.setBackdropPage. */
  const pageRequestRef = useRef(0);
  // Shows one page of the active PDF. It reads the scene's own handle, so it works right after an open.
  const showPage = useCallback(
    async (pageIndex: number): Promise<{ pageCount: number } | null> => {
      const scene = sceneRef.current;
      const handle = scene?.getActivePdfHandle();
      if (!scene || !handle) return null;
      const documentId = scene.getActiveDocumentId();
      if (pageIndex >= handle.getPageCount()) {
        setStatus(`Page ${pageIndex + 1} is not in this PDF (${handle.getPageCount()} pages).`);
        return { pageCount: handle.getPageCount() };
      }
      const request = ++pageRequestRef.current;
      if (pageIndex === scene.getPageIndex()) return null;
      try {
        const { bitmap, pageWidthPt, pageHeightPt } = await onLoadPdfPageAt(handle, pageIndex);
        // setBackdropPage acts on the active document, so a result that a later page click or a document switch overtook is dropped.
        if (request !== pageRequestRef.current || scene.getActiveDocumentId() !== documentId) {
          bitmap.close();
          return null;
        }
        scene.setBackdropPage(bitmap, pageWidthPt, pageHeightPt, pageIndex);
      } catch (err) {
        setStatus(`Could not show page ${pageIndex + 1}: ${(err as Error).message}`);
      }
      return null;
    },
    [onLoadPdfPageAt, sceneRef],
  );

  /** Status bar's page nav — reuses the already-open PDF handle, no re-parse. View-only: see SketchScene.setBackdropPage. */
  const handleChangePage = useCallback(
    async (nextPageIndex: number) => {
      if (!activePdfHandle) return;
      await showPage(nextPageIndex);
    },
    [activePdfHandle, showPage],
  );

  // The scene resets its armed stamp and active network type on a document switch; the Stamps tab must not keep showing them.
  useEffect(() => {
    setActiveDefinitionId(null);
    setActiveNetworkTypeId(null);
  }, [activeDocumentId]);

  // Deferred, not `autoFocus`: the click that opens this prompt is the same
  // mousedown/mouseup the browser is still processing its own default focus
  // handling for (canvas isn't focusable, so that default action lands focus
  // back on <body>) — focusing synchronously during that same gesture loses
  // the race and the immediate blur dismisses the prompt before it's ever
  // seen. Waiting a macrotask lets that default action finish first.
  useEffect(() => {
    if (!textboxPrompt) return;
    setTextboxInput(textboxPrompt.initialText);
    const id = setTimeout(() => textboxRef.current?.focus(), 0);
    return () => clearTimeout(id);
  }, [textboxPrompt]);

  const activeDoc = documents.find((d) => d.id === activeDocumentId) ?? null;
  const pdfHandle = activePdfHandle;

  // A document's FileTarget, when "Open"/"Save As" got one from fileAccess —
  // keyed by document id so "Save" knows which real file to write back to.
  // Not scene state: @mepapp/render stays platform-agnostic (see its
  // IconBitmapResolver layering). A plain ref, not state: it's write-target
  // bookkeeping, never rendered.
  const fileTargetsRef = useRef(new Map<string, FileTarget>());
  // PDFs given to the app in this tab, so a sheet row can open its PDF without a second pick. Memory only.
  const sheetFilesRef = useRef(new SheetFileCache());
  const [sheetFilesVersion, setSheetFilesVersion] = useState(0);
  const sheetFilesBuildingIdRef = useRef<string | null>(null);
  useEffect(() => {
    const previous = sheetFilesBuildingIdRef.current;
    const current = buildingHook.building?.file.id ?? null;
    sheetFilesBuildingIdRef.current = current;
    if (previous !== null && previous !== current) {
      sheetFilesRef.current.clear();
      setSheetFilesVersion((n) => n + 1);
    }
  }, [buildingHook.building?.file.id]);
  // The keys of the PDF handles stored for the open building. Read with sheetFilesRef.
  const storedKeysRef = useRef(new Set<string>());
  const openBuildingId = buildingHook.building?.file.id ?? null;
  const openBuildingIdRef = useRef<string | null>(openBuildingId);
  openBuildingIdRef.current = openBuildingId;
  const canStoreHandles = pdfHandleStore?.available === true && fileAccess.readPath === undefined;
  useEffect(() => {
    storedKeysRef.current = new Set();
    setSheetFilesVersion((n) => n + 1);
    if (!canStoreHandles || openBuildingId === null || pdfHandleStore === undefined) return;
    let cancelled = false;
    void pdfHandleStore.listFiles(openBuildingId).then((keys) => {
      if (cancelled || openBuildingIdRef.current !== openBuildingId) return;
      keys.forEach((key) => storedKeysRef.current.add(key));
      setSheetFilesVersion((n) => n + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [openBuildingId, pdfHandleStore, fileAccess]);
  const rememberHandle = useCallback(
    (fileName: string, sizeBytes: number, target: FileTarget | undefined) => {
      const id = openBuildingIdRef.current;
      const handle = storableHandle(target);
      if (!canStoreHandles || pdfHandleStore === undefined || id === null || handle === undefined) return;
      const key = pdfHandleFileKey(fileName, sizeBytes);
      storedKeysRef.current.add(key);
      void pdfHandleStore.putFile(id, key, handle);
      setSheetFilesVersion((n) => n + 1);
    },
    [pdfHandleStore, canStoreHandles],
  );
  const sheetKeysRef = useRef<{ id: string | null; keys: Set<string> }>({ id: null, keys: new Set() });
  useEffect(() => {
    const file = buildingHook.building?.file ?? null;
    const next = file === null ? new Set<string>() : sheetKeySet(file.sheets);
    const previous = sheetKeysRef.current;
    sheetKeysRef.current = { id: file?.id ?? null, keys: next };
    if (file === null || previous.id !== file.id || !canStoreHandles || pdfHandleStore === undefined) return;
    let removed = false;
    for (const key of removedKeys(previous.keys, next)) {
      storedKeysRef.current.delete(key);
      void pdfHandleStore.deleteFile(file.id, key);
      removed = true;
    }
    if (removed) setSheetFilesVersion((n) => n + 1);
  }, [buildingHook.building?.file, pdfHandleStore]);
  const rememberFolderMatch = useCallback(
    (match: FolderMatch, ambiguous: boolean) => {
      const target = match.handle as unknown as FileTarget;
      sheetFilesRef.current.remember({ file: match.file, target });
      if (!ambiguous) rememberHandle(match.file.name, match.file.size, target);
    },
    [rememberHandle],
  );
  const pdfFolder = usePdfFolder({
    store: pdfHandleStore,
    enabled: canStoreHandles,
    buildingId: openBuildingId,
    sheets: buildingHook.building?.file.sheets ?? NO_SHEETS,
    fileAccess,
    cache: sheetFilesRef.current,
    hasStoredKey: (key) => storedKeysRef.current.has(key),
    rememberMatch: rememberFolderMatch,
    version: sheetFilesVersion,
  });
  // The sheet rows read the cache through this object. A new object after each change makes them render again.
  // On the desktop the cache stays empty: a sheet opens by its path there.
  const sheetFiles = useMemo(
    () => ({
      remember: (list: OpenedFile[]) => {
        if (fileAccess.readPath !== undefined) return;
        list.forEach((item) => sheetFilesRef.current.remember(item));
        list.forEach((item) => rememberHandle(item.file.name, item.file.size, item.target));
        setSheetFilesVersion((n) => n + 1);
      },
      has: (sheet: BuildingSheet) => sheetHasFile(sheetFilesRef.current, storedKeysRef.current, sheet),
      inTab: (sheet: BuildingSheet) => sheetFilesRef.current.has(sheet),
      isAmbiguous: (sheet: BuildingSheet) => sheetFilesRef.current.isAmbiguous(sheet),
      folder: pdfFolder.control,
    }),
    [fileAccess, sheetFilesVersion, rememberHandle, pdfFolder.control],
  );
  // The open/save running right now, if any. Only one runs at a time: two
  // overlapping saves of one PDF both write the same new annotations, and
  // closing a document mid-task destroys what the task still reads.
  const fileTaskRef = useRef<{ documentId: string | null } | null>(null);

  // Resolves a stamp definition's actual pixels for loadProjectFromJson/loadFromPdf to rebuild a
  // restored stamp's sprite — SketchScene has no fetch of its own, same layering as
  // resolveStampIconUrl/StampsPanel. loadDefinitionBitmap rasterizes `shapes` directly when
  // present, only falling back to fetching iconRef for a shapeless raster-only custom stamp.
  const resolveStampIconBitmap = useCallback(
    async (definition: StampDefinition) => {
      return loadDefinitionBitmap(definition, async () => {
        // A custom (Element Editor-authored) definition's iconRef is already a
        // self-contained `data:` URL — fetch() handles those directly, so skip
        // resolveStampIconUrl's fixture-relative `/stamps/` prefixing for it.
        const res = await fetch(definition.iconRef.startsWith('data:') ? definition.iconRef : resolveStampIconUrl(definition.iconRef));
        return res.blob();
      });
    },
    [resolveStampIconUrl],
  );

  // Reads the project and the page sizes of one document in one synchronous step. Null when that document is not the active one.
  const snapshotDocument = useCallback(
    (documentId: string): DocumentSnapshot | null => {
      const scene = sceneRef.current;
      const handle = scene?.getActivePdfHandle() ?? null;
      if (!scene || !handle || scene.getActiveDocumentId() !== documentId) return null;
      return { project: scene.exportProject(), pageInfos: displayedPageInfos(handle) };
    },
    [sceneRef],
  );

  // Writes the sheet summary of a document that was just opened. Only writes when the stored summary is stale. Never throws.
  const writeSummaryOnOpen = useCallback(
    async (snapshot: DocumentSnapshot, file: File, target: FileTarget | undefined, idInFile: boolean) => {
      if (!buildingStore) return;
      try {
        const definitions = [...customStampDefinitions, ...userStampLibrary.definitions];
        const result = await summaryAfterSave({
          store: buildingStore,
          project: snapshot.project,
          document: { fileName: file.name, path: target?.path, sizeBytes: file.size, modifiedMs: file.lastModified },
          pageInfos: snapshot.pageInfos,
          ...stampNameLookups(definitions),
          onlyIfStale: true,
          idInFile,
        });
        if (result.state === 'written' || (result.state === 'fresh' && result.patchedSheets > 0)) await buildingHook.reload();
      } catch (err) {
        setStatus(`Could not write the building summary of ${file.name}: ${(err as Error).message}`);
      }
    },
    [buildingHook.reload, buildingStore, customStampDefinitions, userStampLibrary.definitions],
  );

  // Writes the sheet summary of an open document whose sheet got its minted id while the document was open. Never throws.
  const writeSummaryForOpenDocument = useCallback(
    async (documentId: string, fileName: string, sizeBytes: number) => {
      try {
        const snapshot = snapshotDocument(documentId);
        if (!buildingStore || !snapshot) return;
        const path = fileTargetsRef.current.get(documentId)?.path;
        let modifiedMs = Date.now();
        if (path !== undefined && fileAccess.statPath) modifiedMs = (await fileAccess.statPath(path)).modifiedMs ?? Date.now();
        const definitions = [...customStampDefinitions, ...userStampLibrary.definitions];
        const result = await summaryAfterSave({
          store: buildingStore,
          project: snapshot.project,
          document: { fileName, path, sizeBytes, modifiedMs },
          pageInfos: snapshot.pageInfos,
          ...stampNameLookups(definitions),
          onlyIfStale: true,
          idInFile: false,
        });
        if (result.state === 'written') await buildingHook.reload();
      } catch (err) {
        setStatus(`Could not write the building summary of ${fileName}: ${(err as Error).message}`);
      }
    },
    [buildingHook.reload, buildingStore, customStampDefinitions, fileAccess, snapshotDocument, userStampLibrary.definitions],
  );
  const summaryKeysRef = useRef(new Set<string>());

  const documentOpenedRef =useRef<((args: { documentId: string; file: File; target: FileTarget | undefined; loadMismatch: boolean }) => Promise<void>) | null>(null);

  const openPdfFile = useCallback(
    async (file: File, fileTarget: FileTarget | undefined): Promise<string | null> => {
      if (fileAccess.readPath === undefined) sheetFilesRef.current.remember({ file, target: fileTarget });
      rememberHandle(file.name, file.size, fileTarget);
      // Reopening a file already open elsewhere in the document list just
      // switches to its tab — no re-parse, no duplicate — see decisions log
      // 2026-09-07's multi-document plan, D3.
      const fileKey = `${file.name}:${file.size}:${file.lastModified}`;
      const existingId = sceneRef.current?.findDocumentByFileKey(fileKey);
      if (existingId) {
        sceneRef.current?.activateDocument(existingId);
        if (fileTarget) fileTargetsRef.current.set(existingId, fileTarget);
        setStatus(`Switched to already-open ${file.name}.`);
        return existingId;
      }

      // A Save changes the file's size and modified time, so the fileKey no longer matches. The path still does.
      const openIds = (sceneRef.current?.getDocuments() ?? []).map((d) => d.id);
      const byPathId = findOpenDocumentByPath(fileTargetsRef.current, openIds, pathOfTarget(fileTarget));
      if (byPathId) {
        sceneRef.current?.activateDocument(byPathId);
        if (fileTarget) fileTargetsRef.current.set(byPathId, fileTarget);
        setStatus(`Switched to already-open ${file.name}.`);
        return byPathId;
      }

      if (fileTaskRef.current) {
        setStatus(FILE_TASK_BUSY_STATUS);
        return null;
      }
      const task: { documentId: string | null } = { documentId: null };
      fileTaskRef.current = task;
      setStatus(`Loading ${file.name}...`);
      try {
        const { bitmap, pageWidthPt, pageHeightPt, handle } = await onLoadPdfPage(file);
        task.documentId = sceneRef.current?.openDocument(bitmap, pageWidthPt, pageHeightPt, { fileKey, fileName: file.name, handle, sizeBytes: file.size }) ?? null;
        if (task.documentId && fileTarget) fileTargetsRef.current.set(task.documentId, fileTarget);
        // Loads this PDF's own embedded project data (if any) and compares
        // its annotations against that domain model — see decisions log
        // 2026-09-06's reconciliation policy: flag drift/missing, never
        // silently resolve either way. The user never sees this as a separate
        // "project file" — Open/Save hide it entirely, it's just "the PDF."
        const report = sceneRef.current ? await sceneRef.current.loadFromPdf(handle, resolveStampIconBitmap) : null;
        const loadMismatch = report !== null && (report.drifted.length > 0 || report.missingIds.length > 0);
        if (sceneRef.current?.getActiveDocumentId() === task.documentId) {
          setReconciliation(report && (report.drifted.length > 0 || report.missingIds.length > 0) ? report : null);
        }
        setStatus(`Loaded ${file.name} (${pageWidthPt.toFixed(1)} x ${pageHeightPt.toFixed(1)} pt)`);
        if (task.documentId) void documentOpenedRef.current?.({ documentId: task.documentId, file, target: fileTarget, loadMismatch });
        return task.documentId;
      } catch (err) {
        // Kept open, a document whose project failed to load (for example one
        // saved by a newer MepApp) shows an empty drawing, and a Save would
        // write that over the file's real project data.
        if (task.documentId) {
          fileTargetsRef.current.delete(task.documentId);
          sceneRef.current?.closeDocument(task.documentId);
        }
        setStatus(`Could not open ${file.name}: ${(err as Error).message}. The file was not changed.`);
        return null;
      } finally {
        fileTaskRef.current = null;
      }
    },
    [fileAccess, onLoadPdfPage, rememberHandle, resolveStampIconBitmap, sceneRef],
  );

  documentOpenedRef.current = async ({ documentId, file, target, loadMismatch }) => {
    const building = buildingRef.current;
    if (building === null || sceneRef.current?.getActiveDocumentId() !== documentId) return;
    const projectUuidInFile = sceneRef.current.getDocuments().find((d) => d.id === documentId)?.projectUuidInFile ?? false;
    const docIdentity = { path: pathOfTarget(target), fileName: file.name, sizeBytes: file.size };
    let adopted = false;
    if (!projectUuidInFile) {
      const minted = matchingMintedIds(building.file, docIdentity)[0];
      if (minted !== undefined) {
        sceneRef.current.commitProjectUuid(documentId, minted, { inFile: false });
        adopted = true;
      }
    } else {
      const ownId = sceneRef.current.getProjectUuid();
      if (ownId !== null) {
        for (const id of matchingMintedIds(building.file, docIdentity)) {
          if (id !== ownId) await updateRef.current((f) => replaceMintedId(f, id, ownId));
        }
      }
    }
    let snapshot: DocumentSnapshot | null;
    try {
      snapshot = snapshotDocument(documentId);
    } catch {
      snapshot = null;
    }
    const projectUuid = sceneRef.current.getProjectUuid();
    const outcome = await checkOpenedDocument({
      building: building.file,
      doc: { projectUuid, path: pathOfTarget(target), fileName: file.name, sizeBytes: file.size, modifiedMs: file.lastModified },
      statPath: fileAccess.statPath?.bind(fileAccess),
    }).catch((err: unknown) => {
      setStatus(`Could not check ${file.name} against the building: ${(err as Error).message}`);
      return null;
    });
    if (buildingRef.current?.file.id !== building.file.id) return;
    if (outcome === null) return;
    if (outcome.kind === 'moved') {
      await updateRef.current((f) => withMovedLocation(f, outcome.projectUuid, outcome.location));
      setStatus(`Updated the location of ${outcome.sheetName} in ${building.file.name}.`);
    } else if (outcome.kind === 'ask') {
      setDuplicatePrompt({
        documentId,
        fileName: file.name,
        storedName: outcome.storedName,
        storedPath: outcome.storedPath,
        projectUuid: outcome.projectUuid,
        location: outcome.location,
        snapshot,
        file,
        target,
        projectUuidInFile: projectUuidInFile || adopted,
        idInFile: projectUuidInFile,
        loadMismatch,
      });
      return;
    }
    risers.applyPendingForDocument(documentId);
    if (snapshot && shouldWriteSummaryOnOpen({ projectUuidInFile: projectUuidInFile || adopted, loadMismatch, outcome })) {
      await writeSummaryOnOpen(snapshot, file, target, projectUuidInFile);
    }
  };

  // A document that was open when its sheet got a minted id takes that id, the same as on open.
  useEffect(() => {
    const scene = sceneRef.current;
    const file = buildingHook.building?.file;
    if (!scene || !file) return;
    for (const { documentId, projectUuid } of mintedAdoptions(file, documents, fileTargetsRef.current)) {
      scene.commitProjectUuid(documentId, projectUuid, { inFile: false });
    }
  }, [buildingHook.building?.file, documents]);

  // An open document took a minted id from its sheet, so its summary is written at once. Only the active document can be snapshotted, so a background document waits until it becomes active (activeDocumentId is a dependency). Otherwise the sheet stays "Not opened yet" until a Save.
  useEffect(() => {
    const file = buildingHook.building?.file;
    // The controller writes the store after it changes the file. summaryAfterSave needs the sheet in the store, and a concurrent write would conflict.
    if (!file || buildingHook.building?.dirty) return;
    for (const doc of documents) {
      const projectUuid = doc.projectUuid;
      if (!doc.hasPdf || doc.projectUuidInFile || projectUuid === null || doc.sizeBytes === null) continue;
      if (!file.sheets.some((sheet) => sheet.idMinted === true && sheet.projectUuid === projectUuid)) continue;
      const key = `${doc.id}:${projectUuid}:${doc.sizeBytes}`;
      if (summaryKeysRef.current.has(key)) continue;
      if (snapshotDocument(doc.id) === null) continue;
      summaryKeysRef.current.add(key);
      void writeSummaryForOpenDocument(doc.id, doc.fileName, doc.sizeBytes);
    }
  }, [buildingHook.building?.file, buildingHook.building?.dirty, documents, activeDocumentId, snapshotDocument, writeSummaryForOpenDocument]);

  const openStoredSheet = useCallback(
    async (sheet: BuildingSheet): Promise<StoredOpenOutcome | undefined> => {
      const id = openBuildingIdRef.current;
      const key = sheetFileKey(sheet);
      const size = sheet.location.sizeBytes;
      if (!canStoreHandles || pdfHandleStore === undefined || id === null || key === undefined || size === undefined) return undefined;
      if (!storedKeysRef.current.has(key) || sheetFilesRef.current.isAmbiguous(sheet)) return undefined;
      const outcome = await openStoredHandle(await pdfHandleStore.getFile(id, key), size);
      if (shouldDeleteHandle(outcome)) {
        storedKeysRef.current.delete(key);
        void pdfHandleStore.deleteFile(id, key); // not awaited: the click must still count as the gesture for the file picker
        setSheetFilesVersion((n) => n + 1);
      }
      return outcome;
    },
    [canStoreHandles, pdfHandleStore],
  );

  // Opens the PDF of a building sheet, then shows its page. 'path' reads the file by its saved path; 'pick' asks the user for the file.
  const openSheetNow = useCallback(
    async (sheet: BuildingSheet, mode: 'path' | 'pick', options?: { picker?: boolean }): Promise<SheetOpenResult> => {
      const openDoc = sheet.projectUuid === null ? undefined : sceneRef.current?.getDocuments().find((doc) => doc.projectUuid === sheet.projectUuid);
      if (openDoc !== undefined && sceneRef.current) {
        if (sceneRef.current.getActiveDocumentId() !== openDoc.id) sceneRef.current.activateDocument(openDoc.id);
        const missing = await showPage(sheet.pageIndex);
        if (missing !== null) return pageMissingResult(sheet, missing.pageCount);
        return { ok: true };
      }
      let opened: OpenedFile | undefined;
      let pendingNotice: SheetNotice | undefined;
      try {
        if (mode === 'path') {
          const path = sheet.location.path;
          if (path === undefined || !fileAccess.readPath) {
            const message = 'This sheet cannot be opened by its path. Pick the file again.';
            setStatus(message);
            return { ok: false, message };
          }
          opened = await fileAccess.readPath(path);
          if (opened === undefined) {
            const message = `Could not open ${sheet.location.fileName}: the file is missing or the app has no access to it.`;
            setStatus(message);
            return { ok: false, message };
          }
        } else {
          const toPicker = options?.picker === true;
          const cached = toPicker ? undefined : await sheetFilesRef.current.take(sheet);
          if (!toPicker && cached === undefined) {
            const changedCached = await sheetFilesRef.current.takeChanged(sheet);
            if (changedCached !== undefined) return { ok: false, message: null, changed: changedCached };
          }
          const viaFolder = !toPicker && cached === undefined ? await pdfFolder.openViaFolder(sheet) : undefined;
          if (viaFolder?.stale === true) return { ok: false, message: null };
          if (viaFolder?.changed !== undefined) return { ok: false, message: null, changed: viaFolder.changed };
          const folderNotice: SheetNotice | undefined = viaFolder?.notice;
          const stored = !toPicker && cached === undefined && viaFolder?.opened === undefined && viaFolder?.denied !== true ? await openStoredSheet(sheet) : undefined;
          if (stored?.kind === 'changed') return { ok: false, message: null, changed: stored.opened };
          opened = cached ?? viaFolder?.opened ?? (stored?.kind === 'opened' ? stored.opened : undefined);
          if (opened === undefined) {
            const failedNotice = (stored === undefined ? null : storedOpenNotice(stored, sheet.location.fileName)) ?? folderNotice ?? null;
            try {
              opened = await fileAccess.openFile(PDF_FILE_TYPES);
            } catch (err) {
              if (stored === undefined) throw err;
              return { ok: false, message: null, notice: pickerBlockedNotice(stored, sheet.location.fileName) };
            }
            if (opened === undefined) return failedNotice === null ? { ok: false, message: null } : { ok: false, message: null, notice: failedNotice };
            const knownSize = sheet.location.sizeBytes;
            const buildingFile = buildingRef.current?.file;
            if (
              opened.file.name === sheet.location.fileName &&
              knownSize !== undefined &&
              opened.file.size !== knownSize &&
              buildingFile !== undefined &&
              isChangedFile(buildingFile, opened.file.name, opened.file.size)
            ) {
              return { ok: false, message: null, changed: opened };
            }
            if (knownSize !== undefined && opened.file.size !== knownSize && opened.file.name !== sheet.location.fileName) pendingNotice = pickedOtherFileNotice();
          }
          if (pendingNotice === undefined && folderNotice !== undefined) pendingNotice = folderNotice;
        }
      } catch (err) {
        const message = `Could not open ${sheet.location.fileName}: ${(err as Error).message}`;
        setStatus(message);
        return { ok: false, message };
      }
      const documentId = await openPdfFile(opened.file, opened.target);
      const scene = sceneRef.current;
      if (!scene || !documentId) return { ok: false, message: `Could not open ${sheet.location.fileName}. The viewer did not load the file.` };
      if (scene.getActiveDocumentId() !== documentId) scene.activateDocument(documentId);
      const missing = await showPage(sheet.pageIndex);
      if (missing !== null) return pageMissingResult(sheet, missing.pageCount);
      return pendingNotice === undefined ? { ok: true } : { ok: true, notice: pendingNotice };
    },
    [fileAccess, openPdfFile, openStoredSheet, pdfFolder.openViaFolder, sceneRef, showPage],
  );

  // One sheet opens at a time: a second Open click waits for the load of the first, as openPdfFile refuses a second load at once.
  const sheetOpenQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const openSheet = useCallback(
    (sheet: BuildingSheet, mode: 'path' | 'pick', options?: { picker?: boolean }): Promise<SheetOpenResult> => {
      const run = sheetOpenQueueRef.current.then(() => openSheetNow(sheet, mode, options));
      sheetOpenQueueRef.current = run.catch(() => undefined);
      return run;
    },
    [openSheetNow],
  );

  const handleOpenPdf = useCallback(async () => {
    try {
      const opened = await fileAccess.openFile(PDF_FILE_TYPES);
      if (opened) await openPdfFile(opened.file, opened.target);
    } catch (err) {
      setStatus(`Failed to open PDF: ${(err as Error).message}`);
    }
  }, [fileAccess, openPdfFile]);

  // Desktop "Open with": one file at a time, as openPdfFile refuses to start while another open runs.
  const openPdfFileRef = useRef(openPdfFile);
  openPdfFileRef.current = openPdfFile;
  useEffect(() => {
    if (!ready || !fileAccess.onOpenRequest) return;
    let queue = Promise.resolve();
    return fileAccess.onOpenRequest((files) => {
      for (const opened of files) {
        queue = queue.then(async () => {
          await openPdfFileRef.current(opened.file, opened.target);
        });
      }
    });
  }, [fileAccess, ready]);

  const handleActivateDocument = useCallback(
    (id: string) => {
      sceneRef.current?.activateDocument(id);
      setReconciliation(null); // tied to the load that produced it, not something to resurrect on tab-switch-back
    },
    [sceneRef],
  );

  const handleCloseDocument = useCallback(
    async (id: string) => {
      if (fileTaskRef.current?.documentId === id) {
        setStatus(FILE_TASK_BUSY_STATUS);
        return;
      }
      const target = documents.find((d) => d.id === id);
      if (target?.isDirty && !(await confirmDialog(`"${target.fileName}" has unsaved changes. Close anyway?`))) return;
      sceneRef.current?.closeDocument(id);
      dismissToastKey(saveFailureKey(id));
    },
    [dismissToastKey, documents, sceneRef],
  );

  // The only guard when the tab or window itself is closed with unsaved drawings open.
  const hasUnsavedDocuments = documents.some((d) => d.isDirty);
  useEffect(() => {
    closeGuard.setUnsavedChanges(hasUnsavedDocuments);
  }, [closeGuard, hasUnsavedDocuments]);
  useEffect(() => () => closeGuard.setUnsavedChanges(false), [closeGuard]);

  // A canvas click changes the selection on pointerdown, and the browser
  // blurs a focused side-panel input only after that — so an input that
  // commits on blur (RoomProperties' CommitInput) wrote its text to the
  // newly selected element. Blurring it first, in the capture phase before
  // the scene sees the click, commits the text to the element it was typed for.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const blurSidePanelInput = () => {
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && focused !== document.body && !container.contains(focused)) focused.blur();
    };
    container.addEventListener('pointerdown', blurSidePanelInput, { capture: true });
    return () => container.removeEventListener('pointerdown', blurSidePanelInput, { capture: true });
  }, [containerRef]);

  // Shared by Save and Save As: writes the current drawing into the open
  // PDF's annotations and embedded project data, then returns the resulting
  // file bytes. Always runs first — otherwise a placed stamp/segment never
  // reaches the file if the user saves without an explicit sync step first
  // (see decisions log: this was shipping PDFs with no stamps).
  const syncAndGetPdfBytes = useCallback(
    async (opts: { newProjectUuid?: boolean } = {}): Promise<{ bytes: Uint8Array<ArrayBuffer>; receipt: PdfExportReceipt; newProjectUuid: string | null } | null> => {
      if (!sceneRef.current || !pdfHandle) return null;
      const newProjectUuid = opts.newProjectUuid ? makeProjectUuid(() => crypto.randomUUID()) : null;
      const receipt = await sceneRef.current.exportToPdf(pdfHandle, newProjectUuid ? { projectUuid: newProjectUuid } : {});
      setReconciliation(null);
      return { bytes: new Uint8Array(await pdfHandle.save()), receipt, newProjectUuid };
    },
    [pdfHandle, sceneRef],
  );

  // Prompts for a new file location (or downloads a copy, on browsers without
  // the File System Access API) and remembers it as the document's save
  // target from here on. Resolves false when the user cancels the picker;
  // a failed write throws.
  const saveAsNewFile = useCallback(
    async (bytes: Uint8Array<ArrayBuffer>, documentId: string): Promise<boolean> => {
      const suggestedName = documents.find((d) => d.id === documentId)?.fileName ?? 'mepapp-drawing.pdf';
      const saved = await fileAccess.saveFileAs(suggestedName, PDF_FILE_TYPES, pdfBlob(bytes));
      if (!saved) return false;
      if (!saved.target) {
        setStatus(`Downloaded ${saved.name}.`);
        return true;
      }
      fileTargetsRef.current.set(documentId, saved.target);
      sceneRef.current?.renameDocument(documentId, saved.name);
      setStatus(`Saved as ${saved.name}.`);
      return true;
    },
    [documents, fileAccess, sceneRef],
  );

  // Writes the sheet summary of a just-saved document into the building store.
  // Returns early when the document is no longer the active one. The project and
  // page infos are read before the file stat await, so a tab switch cannot change them.
  const writeBuildingSummary = useCallback(
    async (documentId: string, target: FileTarget, sizeBytes: number) => {
      const snapshot = snapshotDocument(documentId);
      if (!buildingStore || !snapshot) return;
      const path = target.path;
      let modifiedMs = Date.now();
      let documentSize = sizeBytes;
      if (path !== undefined && fileAccess.statPath) {
        const stat = await fileAccess.statPath(path);
        modifiedMs = stat.modifiedMs ?? Date.now();
        documentSize = stat.sizeBytes ?? documentSize;
      }
      rememberHandle(target.name, documentSize, target);
      const definitions = [...customStampDefinitions, ...userStampLibrary.definitions];
      await summaryAfterSave({
        store: buildingStore,
        project: snapshot.project,
        document: { fileName: target.name, path, sizeBytes: documentSize, modifiedMs },
        pageInfos: snapshot.pageInfos,
        ...stampNameLookups(definitions),
      });
      await buildingHook.reload();
    },
    [buildingHook.reload, buildingStore, customStampDefinitions, fileAccess, rememberHandle, snapshotDocument, userStampLibrary.definitions],
  );

  // Rebuilds the sheet summary of every document of the open building. The PDFs are read by
  // their stored path unless the caller gives a read function.
  const handleRebuildSummaries = useCallback(
    async (
      readOverride?: (sheet: BuildingSheet) => Promise<File | undefined>,
      run?: { signal?: AbortSignal; onProgress?: (done: number, total: number, name: string) => void },
    ): Promise<RebuildResult | undefined> => {
      if (!buildingStore || !pdfEngine) {
        setStatus('Open a building first.');
        return undefined;
      }
      try {
        const stored = await buildingStore.read();
        if (stored === undefined) {
          setStatus('Open a building first.');
          return undefined;
        }
        const building: BuildingFile = parseBuildingFile(JSON.parse(stored.json));
        const read = readOverride ?? (async (sheet: BuildingSheet) => {
          const path = sheet.location.path;
          if (path === undefined || !fileAccess.readPath) return undefined;
          return (await fileAccess.readPath(path))?.file;
        });
        const whyUnreadable = async (sheet: BuildingSheet): Promise<string> => {
          if (!fileAccess.readPath) return 'this browser cannot read a PDF without your help. Open the PDF in the viewer first, then try again';
          const path = sheet.location.path;
          if (path === undefined) return 'no path is stored for this PDF';
          if (!fileAccess.statPath) return 'this platform cannot read a PDF by path';
          const stat = await fileAccess.statPath(path);
          if (stat.state === 'missing') return 'PDF missing';
          if (stat.state === 'no-access') return 'no access to the PDF';
          return 'the PDF could not be read';
        };
        const result = await rebuildSummaries({
          building,
          engine: pdfEngine,
          read,
          whyUnreadable,
          stampNames: (project) => stampNameLookups([...project.customStampDefinitions, ...userStampLibrary.definitions]),
          store: buildingStore,
          skip: (sheet) => buildingRef.current?.sheetStatus[sheet.id] === 'not-opened',
          onProgress: (done, total, name) => {
            setStatus(`Reading summaries: ${done} of ${total}${name ? ` (${name})` : ''}`);
            run?.onProgress?.(done, total, name);
          },
          signal: run?.signal ?? new AbortController().signal,
        });
        await buildingHook.reload();
        setStatus(
          `${rebuildResultText(result)}${result.failed.length > 0 ? ` ${result.failed.length} failed. See Manage Buildings.` : ''}`,
        );
        return result;
      } catch (err) {
        setStatus(`Failed to rebuild summaries: ${(err as Error).message}`);
        return undefined;
      }
    },
    [buildingHook.reload, buildingStore, fileAccess, pdfEngine, userStampLibrary.definitions],
  );

  useEffect(() => {
    onRebuildReady?.(handleRebuildSummaries);
    return () => onRebuildReady?.(null);
  }, [handleRebuildSummaries, onRebuildReady]);

  // The unsaved-changes marker is cleared only after the bytes reach the
  // file, so a cancelled picker or a failed write keeps the close warning.
  const saveDocument = useCallback(
    async (asNewFile: boolean): Promise<boolean> => {
      if (fileTaskRef.current) {
        setStatus(FILE_TASK_BUSY_STATUS);
        return false;
      }
      fileTaskRef.current = { documentId: activeDocumentId };
      setStatus('Saving...');
      try {
        const newProjectUuid = wantsNewProjectUuid(asNewFile, activeDocumentId !== null && fileTargetsRef.current.has(activeDocumentId));
        const result = await syncAndGetPdfBytes({ newProjectUuid });
        if (!result) {
          setStatus('');
          return false;
        }
        const documentId = result.receipt.documentId;
        // Never saved to a real file yet (opened via the legacy file-picker
        // fallback, or this is a brand new document) — first save behaves like Save As.
        const fileTarget = asNewFile ? undefined : fileTargetsRef.current.get(documentId);
        let saved = false;
        if (fileTarget) {
          await fileAccess.writeFile(fileTarget, pdfBlob(result.bytes));
          setStatus(`Saved ${fileTarget.name}.`);
          saved = true;
        } else {
          saved = await saveAsNewFile(result.bytes, documentId);
          if (!saved) setStatus('Save cancelled.');
        }
        if (saved) dismissToastKey(saveFailureKey(documentId));
        if (saved) sceneRef.current?.commitProjectUuid(documentId, result.newProjectUuid ?? undefined);
        if (saved) sceneRef.current?.markSaved(result.receipt);
        if (saved) {
          const target = fileTargetsRef.current.get(documentId);
          if (target) {
            try {
              await writeBuildingSummary(documentId, target, result.bytes.length);
            } catch (err) {
              setStatus(`Saved ${target.name}, but the building summary was not written: ${(err as Error).message}`);
              pushToast({ kind: 'error', persistent: true, key: saveFailureKey(documentId), message: summaryFailureText(err, target.name) });
            }
          }
        }
        return saved;
      } catch (err) {
        if (isSaveCancelled(err)) {
          setStatus('Save cancelled.');
          return false;
        }
        const fileName = documents.find((d) => d.id === activeDocumentId)?.fileName ?? 'the PDF';
        pushToast({ kind: 'error', persistent: true, key: saveFailureKey(activeDocumentId), message: saveFailureText(err, fileName) });
        setStatus('Failed to save.');
        return false;
      } finally {
        fileTaskRef.current = null;
      }
    },
    [activeDocumentId, documents, dismissToastKey, fileAccess, pushToast, saveAsNewFile, sceneRef, syncAndGetPdfBytes, writeBuildingSummary],
  );

  const handleExportRooms = useCallback(async () => {
    const rooms = sceneRef.current?.listRooms() ?? [];
    if (rooms.length === 0) {
      setStatus('There are no rooms to export.');
      return;
    }
    try {
      const blob = await roomTableToXlsx(buildRoomExportTable(
          rooms,
          (pageIndex) => sceneRef.current?.getCalibration(pageIndex) ?? null,
          customPropertyDefs.room,
          (id) => sceneRef.current?.getRoomTypes().find((t) => t.id === id)?.name ?? null,
          (room) => sceneRef.current?.getRoomValues(room) ?? null,
        ));
      const suggestedName = `${(activeDoc?.fileName ?? 'rooms').replace(/\.pdf$/i, '')}-rooms.xlsx`;
      const saved = await fileAccess.saveFileAs(suggestedName, XLSX_FILE_TYPES, blob);
      if (!saved) return;
      setStatus(saved.target ? `Exported ${rooms.length} rooms to ${saved.name}.` : `Downloaded ${saved.name} (${rooms.length} rooms).`);
    } catch (err) {
      setStatus(`Failed to export rooms: ${(err as Error).message}`);
    }
  }, [activeDoc, customPropertyDefs.room, fileAccess, sceneRef]);

  const handleExportQuantities = useCallback(async () => {
    const scene = sceneRef.current;
    if (!scene) return;
    buildingHook.dismissMessage();
    let building: BuildingFile | undefined;
    if (buildingStore) {
      try {
        building = await readBuildingForExport(buildingStore);
      } catch (err) {
        setStatus(`Failed to read the building: ${(err as Error).message}`);
      }
    }
    setQuantitiesScopeDialog({ building });
  }, [buildingHook.dismissMessage, buildingStore, sceneRef]);

  const runExportQuantities = useCallback(
    async (scope: ExportScope, building?: BuildingFile) => {
      const scene = sceneRef.current;
      if (!scene) return;
      try {
        const { segments, fittings, portGroups } = scene.getConnectivity();
        const stamps = scene.listStamps();
        const definitions = [...customStampDefinitions, ...userStampLibrary.definitions];
        let result: QuantityResult;
        if (scope.kind === 'level' || scope.kind === 'building') {
          if (!building || !buildingStore) {
            setStatus('Open a building first.');
            return;
          }
          const { summaries, problems } = await readSummaries(buildingStore);
          const stats = await statSheets(building.sheets, fileAccess.statPath?.bind(fileAccess));
          const live =
            scene.getProjectUuid() !== null && pdfHandle
              ? buildSheetSummary({
                  project: scene.exportProject(),
                  savedAt: new Date().toISOString(),
                  sourceSizeBytes: 0,
                  sourceModifiedMs: 0,
                  pageInfos: displayedPageInfos(pdfHandle),
                  riserFittingIds: riserFittingIdsForSheets(building, building.sheets.filter((sheet) => sheet.projectUuid === scene.getProjectUuid()).map((sheet) => sheet.id)),
                  ...stampNameLookups(definitions),
                })
              : undefined;
          result = buildBuildingScopeTables({ building, scope, summaries, problems, stats, live });
        } else {
          result = buildQuantityTables({
            segments,
            fittings,
            portGroups,
            stamps,
            networkTypes: scene.getNetworkTypes(),
            circuits: scene.listCircuits(),
            panels: scene.listPanels(),
            capacities: Object.fromEntries(stamps.map((stamp) => [stamp.id, stamp.capacity])),
            calibrationOf: (pageIndex) => scene.getCalibration(pageIndex),
            ...stampNameLookups(definitions),
            ...(scope.kind === 'sheet' ? { pages: new Set([scene.getPageIndex()]) } : {}),
          });
        }
        const { tables, warnings } = result;
        if (tables.length === 0) {
          setStatus(
            warnings.length > 0
              ? `There are no segments or elements to export. ${warnings.length} warning(s): ${warnings[0]}`
              : 'There are no segments or elements to export.',
          );
          return;
        }
        // The header status line is short and cuts long text, so the full warnings go on their own sheet.
        const sheets = withWarningsSheet(tables, warnings);
        const blob = await quantityTablesToXlsx(sheets);
        const suggestedName = scopeFileName({ documentName: activeDoc?.fileName, scope, building });
        const saved = await fileAccess.saveFileAs(suggestedName, XLSX_FILE_TYPES, blob);
        if (!saved) return;
        const rowCount = tables.reduce((sum, table) => sum + table.rows.length, 0);
        const summary = saved.target ? `Exported ${rowCount} rows to ${saved.name}.` : `Downloaded ${saved.name} (${rowCount} rows).`;
        setStatus(warnings.length > 0 ? `${summary} ${warnings.length} warning(s): see the Warnings sheet.` : summary);
      } catch (err) {
        setStatus(`Failed to export quantities: ${(err as Error).message}`);
      }
    },
    [activeDoc, buildingStore, customStampDefinitions, fileAccess, pdfHandle, sceneRef, userStampLibrary.definitions],
  );

  const handleSave = useCallback(() => saveDocument(false), [saveDocument]);
  const handleSaveAs = useCallback(() => saveDocument(true), [saveDocument]);

  const handleStampPick = useCallback((definition: StampDefinition) => {
    setActiveDefinitionId(definition.id);
    setStatus(`${definition.label} ready — click the canvas to place it.`);
  }, []);

  // Left rail's Stamp button, clicked with nothing picked yet — arms the same
  // first stamp the MEP tab's grid itself would show (its current discipline/category filters).
  const handlePickDefaultStamp = useCallback(() => {
    const definitions = getVisibleStampDefinitions(customStampDefinitions, disciplineGroup, stampCategoryFilter, labelLanguage, '', userStampLibrary.definitions, {
      showBuiltIn: showBuiltInStamps,
      libraryRecordIds: userStampLibrary.allRecordIds,
    });
    const first = definitions[0];
    if (first) void pickStampDefinition(sceneRef, first, resolveStampIconUrl, handleStampPick, userStampLibrary.materialize);
  }, [customStampDefinitions, disciplineGroup, stampCategoryFilter, labelLanguage, userStampLibrary.definitions, userStampLibrary.allRecordIds, showBuiltInStamps, userStampLibrary.materialize, resolveStampIconUrl, handleStampPick, sceneRef]);

  // Opens the Element Editor pre-filled from a read-only library stamp so the
  // user can reposition ports / rename / recategorize and save an override of
  // it under the same id. Its iconRef is a fixture-relative asset key (see
  // StampDefinition's doc comment), not the self-contained `data:` URL the
  // dialog's Import mode expects, so it's fetched and re-embedded here — same
  // fetch-then-blob approach as resolveStampIconBitmap above. Ports are
  // shallow-cloned so the dialog's editable state never shares array/object
  // references with the library's own (module-level, shared) definition.
  const handleDuplicateStampDefinition = useCallback(
    async (definition: StampDefinition) => {
      try {
        const res = await fetch(definition.iconRef.startsWith('data:') ? definition.iconRef : resolveStampIconUrl(definition.iconRef));
        const blob = await res.blob();
        const iconRef = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(reader.error ?? new Error('Failed to read stamp art'));
          reader.readAsDataURL(blob);
        });
        setElementEditorTarget({
          mode: 'duplicate',
          seed: {
            ...definition,
            // Keeps the library original's exact name rather than auto-appending "Copy" — most of
            // the time the user is just re-authoring this stamp in place and saving under the same
            // name, and ElementEditorDialog's own Name-collision check (against both
            // customStampDefinitions and STAMP_LIBRARY) prompts to overwrite instead of silently
            // duplicating. labelNl is kept (not stripped) so the dialog's Name field seeds from the
            // library original's Dutch name when the Stamps tab's language toggle is set to NL —
            // buildDefinition() never copies labelNl into the saved definition, so this never leaks
            // into the resulting custom stamp; it only affects what the Name field starts as.
            iconRef,
            source: 'custom',
            ports: definition.ports.map((port) => ({ ...port })),
            shapes: definition.shapes?.map((shape) => ({
              ...shape,
              style: { ...shape.style },
              ...(shape.kind === 'polygon' ? { points: shape.points.map((point) => ({ ...point })) } : {}),
            })),
          },
        });
      } catch (err) {
        setStatus(`Could not duplicate ${definition.label}: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [resolveStampIconUrl],
  );

  const labelPropertyContext = useMemo(
    () =>
      buildStampPropertyContext({
        customStampDefinitions,
        terminalCapacities: Object.fromEntries(allStamps.map((s) => [s.id, s.capacity])),
        circuits,
        panels,
        circuitTypes,
        customPropertyDefs,
        labelLanguage,
      }),
    [customStampDefinitions, allStamps, circuits, panels, circuitTypes, customPropertyDefs, labelLanguage],
  );
  const labelFilterEntries = useMemo(() => {
    const seen = new Set<string>();
    const entries: Array<{ definitionId: string; name: string; category: StampCategory }> = [];
    for (const stamp of allStamps) {
      const id = stamp.definitionId;
      if (!id || seen.has(id) || !stampLabelLayouts[id]) continue;
      seen.add(id);
      const def = getStampDefinition(id, customStampDefinitions);
      entries.push({ definitionId: id, name: def ? (labelLanguage === 'nl' && def.labelNl ? def.labelNl : def.label) : id, category: stamp.category });
    }
    return entries.sort((a, b) => a.name.localeCompare(b.name));
  }, [allStamps, stampLabelLayouts, customStampDefinitions, labelLanguage]);
  const handleReplaceStamps = useCallback(
    async (picked: StampDefinition) => {
      setReplacePickerOpen(false);
      // A user-library stamp is read back with a data: URL and ports first, so the project gets a self-contained copy — same as placing it.
      const definition = picked.source === 'user' ? await userStampLibrary.materialize(picked.id) : picked;
      if (!definition) {
        console.warn(`[mepapp] could not read the library stamp "${picked.id}"; the selection is not replaced.`);
        return;
      }
      const panelStamps = sceneRef.current?.countPanelStampsBlockingReplace(definition) ?? 0;
      if (panelStamps > 0) {
        window.alert(`${panelStamps} of the selected stamps are the equipment of a panel, so they can only be replaced with another equipment stamp. Nothing was changed.`);
        return;
      }
      const mismatch = sceneRef.current?.getReplacePortMismatch(definition);
      if (mismatch && mismatch.stamps > 0) {
        const lost = mismatch.connectedEnds > 0 ? ` ${mismatch.connectedEnds} connected segment end(s) will be detached onto junction fittings.` : '';
        const message = `${mismatch.stamps} of the selected stamps do not have the same number of ports as "${definition.label}", so their ports cannot be matched by location. Ports that share an id are kept.${lost} Replace anyway?`;
        if (!(await confirmDialog(message))) return;
      }
      const bitmap = await resolveStampIconBitmap(definition);
      sceneRef.current?.replaceSelectedStamps(definition, bitmap);
    },
    [userStampLibrary.materialize, resolveStampIconBitmap, sceneRef],
  );
  const findStampDefinition = useCallback(
    (id: string) => getStampDefinition(id, [...customStampDefinitions, ...userStampLibrary.definitions]),
    [customStampDefinitions, userStampLibrary.definitions],
  );
  const stampScaleOf = useCallback((id: string) => getStampAppearanceDefault(id)?.scale ?? 1, []);
  // The art of a rule's stamp for auto-placement. A user-library stamp is read back with a data: URL and ports first, as for placing it by hand.
  const loadAutoPlaceArt = useCallback(
    async (id: string) => {
      const found = findStampDefinition(id);
      const definition = found?.source === 'user' ? await userStampLibrary.materialize(found.id) : found;
      if (!definition) return null;
      const bitmap = await resolveStampIconBitmap(definition);
      const appearanceDefault = getStampAppearanceDefault(definition.id);
      return { definition, bitmap, ...(appearanceDefault ? { appearanceDefault } : {}) };
    },
    [findStampDefinition, userStampLibrary.materialize, resolveStampIconBitmap],
  );
  const showPlacedStatus = (count: number, replaced: number) =>
    setStatus(
      count === 0 && replaced === 0
        ? 'No stamp was placed.'
        : `Placed ${count} stamp${count === 1 ? '' : 's'}${replaced > 0 ? ` and removed ${replaced} earlier auto-placed stamp${replaced === 1 ? '' : 's'}` : ''}. Undo reverses this in one step.`,
    );
  const labelEditorStamp = labelEditorStampId ? allStamps.find((s) => s.id === labelEditorStampId) : undefined;
  const labelEditorDefinition = labelEditorStamp?.definitionId ? getStampDefinition(labelEditorStamp.definitionId, customStampDefinitions) : undefined;

  // An Element Editor save or a revert applies to the stamps already placed: ports and size at
  // once, the artwork as soon as it is loaded.
  const applyDefinitionToPlacedStamps = useCallback(
    (definition: StampDefinition) => {
      const scene = sceneRef.current;
      if (!scene) return;
      scene.applyDefinitionToPlacedStamps(definition);
      resolveStampIconBitmap(definition)
        .then((bitmap) => scene.setDefinitionArtwork(definition.id, bitmap))
        .catch((err) => setStatus(`Could not load the artwork of ${definition.label}: ${err instanceof Error ? err.message : String(err)}`));
    },
    [sceneRef, resolveStampIconBitmap],
  );

  const handleSaveElementDefinition = useCallback(
    (definition: StampDefinition, labels?: StampLabel[]) => {
      if (labels) sceneRef.current?.setStampLabelLayout(definition.id, labels);
      // Whether this is an in-place update vs. a brand-new entry is decided by id membership, not
      // by elementEditorTarget.mode — the dialog's own overwrite-confirmation prompt (Name
      // collision) reassigns a create/duplicate save's id to an existing custom definition's id to
      // fold it in, so that must update rather than add too.
      const isOverwrite = customStampDefinitions.some((d) => d.id === definition.id);
      if (isOverwrite) {
        sceneRef.current?.updateCustomStampDefinition(definition.id, definition);
        setStatus(`${definition.label} updated.`);
      } else {
        sceneRef.current?.addCustomStampDefinition(definition);
        setStatus(isLibraryStampId(definition.id) ? `${definition.label} updated.` : `${definition.label} created — pick it from the Stamps tab to place it.`);
      }
      applyDefinitionToPlacedStamps(definition);
      setElementEditorTarget(null);
    },
    [customStampDefinitions, sceneRef, applyDefinitionToPlacedStamps],
  );

  const revertCustomOverride = useCallback(
    (definition: StampDefinition) => {
      const library = STAMP_LIBRARY.find((def) => def.id === definition.id);
      if (!library) return;
      sceneRef.current?.removeCustomStampDefinition(definition.id);
      sceneRef.current?.setStampLabelLayout(definition.id, []);
      applyDefinitionToPlacedStamps(library);
    },
    [sceneRef, applyDefinitionToPlacedStamps],
  );

  const deleteCustomDefinition = useCallback(
    (definition: StampDefinition) => {
      sceneRef.current?.removeCustomStampDefinition(definition.id);
    },
    [sceneRef],
  );

  const handleDeleteCustomStampDefinition = useCallback(
    async (definition: StampDefinition) => {
      const library = STAMP_LIBRARY.find((def) => def.id === definition.id);
      if (library) {
        const count = allStamps.filter((s) => s.definitionId === definition.id).length;
        const placed = count > 0 ? ` ${count} placed stamp${count === 1 ? '' : 's'} on this sheet go back to the library artwork, ports and size.` : '';
        const lost = sceneRef.current?.countLostPortConnections(definition.id, library.ports) ?? 0;
        const lostWarning = lost > 0 ? ` ${lost} segment connection${lost === 1 ? '' : 's'} to removed ports will be lost.` : '';
        if (!(await confirmDialog(`Revert "${definition.label}" to the library version? Your changes and its labels are removed.${placed}${lostWarning}`))) return;
        revertCustomOverride(definition);
        setStatus(`${library.label} reverted to the library version.`);
        return;
      }
      const placedCount = allStamps.filter((s) => s.definitionId === definition.id).length;
      const usageWarning = placedCount > 0 ? ` ${placedCount} placed element${placedCount === 1 ? '' : 's'} on this sheet use it and will keep their current look but lose their icon if this document is reopened later.` : '';
      if (!(await confirmDialog(`Delete "${definition.label}"? This cannot be undone.${usageWarning}`))) return;
      deleteCustomDefinition(definition);
      setStatus(`${definition.label} deleted.`);
    },
    [allStamps, sceneRef, revertCustomOverride, deleteCustomDefinition],
  );

  const savedUserStampIds = useMemo(
    () => new Set(userStampLibrary.records.filter((record) => record.sourceId === SAVED_STAMPS_SOURCE_ID).map((record) => record.id)),
    [userStampLibrary.records],
  );

  const handleEditUserStamp = useCallback(
    async (stampId: string) => {
      const definition = await userStampLibrary.materialize(stampId);
      if (!definition) {
        setStatus('Could not read this library stamp.');
        return;
      }
      setElementEditorTarget({ mode: 'edit-user', definition });
    },
    [userStampLibrary],
  );

  // Opens the Element Editor for a placed stamp's definition the same way the Stamps tab's pencil on that definition's tile does.
  const handleEditPlacedStamp = useCallback(
    (stampId: string) => {
      const stamp = allStamps.find((s) => s.id === stampId);
      const definition = stamp?.definitionId ? getStampDefinition(stamp.definitionId, customStampDefinitions) : undefined;
      if (!definition) return;
      if (definition.source === 'library') void handleDuplicateStampDefinition(definition);
      else if (definition.source === 'custom') setElementEditorTarget({ mode: 'edit', definitionId: definition.id });
      else if (userStampLibrary.allRecordIds.has(definition.id)) void handleEditUserStamp(definition.id);
      else setStatus('This stamp is no longer in a library folder, so it cannot be edited.');
    },
    [allStamps, customStampDefinitions, handleDuplicateStampDefinition, handleEditUserStamp, userStampLibrary.allRecordIds],
  );

  const hideOrDeleteUserStamps = useCallback(
    async (definitions: StampDefinition[]): Promise<{ hidden: number; deleted: number }> => {
      const result = { hidden: 0, deleted: 0 };
      if (!libraryStore || definitions.length === 0) return result;
      try {
        for (const definition of definitions) {
          if (savedUserStampIds.has(definition.id)) {
            await deleteSavedStamp(libraryStore, definition.id);
            result.deleted += 1;
          } else {
            await setUserStampHidden(libraryStore, definition.id, true);
            result.hidden += 1;
          }
        }
      } finally {
        await userStampLibrary.reload();
      }
      return result;
    },
    [libraryStore, savedUserStampIds, userStampLibrary],
  );

  const handleDeleteUserStamp = useCallback(
    async (definition: StampDefinition) => {
      if (!libraryStore) return;
      const saved = savedUserStampIds.has(definition.id);
      const message = saved
        ? `Delete "${definition.label}"? This cannot be undone. Stamps already placed in a project keep their own copy.`
        : `Hide "${definition.label}"? The file stays in the folder. Show it again from the user library dialog.`;
      if (!(await confirmDialog(message))) return;
      try {
        await hideOrDeleteUserStamps([definition]);
        setStatus(saved ? `${definition.label} deleted.` : `${definition.label} hidden.`);
      } catch (err) {
        setStatus(`Could not ${saved ? 'delete' : 'hide'} "${definition.label}": ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [libraryStore, savedUserStampIds, hideOrDeleteUserStamps],
  );

  const handleBulkDelete = useCallback(
    async (definitions: StampDefinition[]): Promise<boolean> => {
      if (definitions.length === 0) return false;
      const groups = classifyStampsForDelete(definitions, {
        userStampIds: new Set(userStampLibrary.definitions.map((d) => d.id)),
        savedUserStampIds,
        isLibraryStampId,
      });
      const placed = groups.deleteCustom.reduce((sum, d) => sum + allStamps.filter((s) => s.definitionId === d.id).length, 0);
      const lostConnections = groups.revert.reduce((sum, d) => {
        const library = STAMP_LIBRARY.find((def) => def.id === d.id);
        return sum + (library ? (sceneRef.current?.countLostPortConnections(d.id, library.ports) ?? 0) : 0);
      }, 0);
      if (!(await confirmDialog(bulkDeleteMessage(groups, { placed, lostConnections })))) return false;
      for (const definition of groups.revert) revertCustomOverride(definition);
      for (const definition of groups.deleteCustom) deleteCustomDefinition(definition);
      try {
        const { hidden, deleted } = await hideOrDeleteUserStamps([...groups.hide, ...groups.deleteSaved]);
        const reverted = groups.revert.length;
        const removed = groups.deleteCustom.length + deleted;
        const counts: Array<[string, number]> = [
          ['deleted', removed],
          ['hid', hidden],
          ['reverted', reverted],
        ];
        const parts = counts.filter(([, n]) => n > 0).map(([verb, n], i) => (i === 0 ? `${verb} ${n} ${n === 1 ? 'stamp' : 'stamps'}` : `${verb} ${n}`));
        const text = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
        setStatus(`${text.charAt(0).toUpperCase()}${text.slice(1)}.`);
      } catch (err) {
        setStatus(`Could not hide or delete the library stamps: ${err instanceof Error ? err.message : String(err)}`);
      }
      return true;
    },
    [userStampLibrary, savedUserStampIds, allStamps, sceneRef, revertCustomOverride, deleteCustomDefinition, hideOrDeleteUserStamps],
  );

  const handleShowHiddenStamps = useCallback(
    async (source: LibrarySourceRecord) => {
      if (!libraryStore) return;
      try {
        await showHiddenStamps(libraryStore, source.id);
        await userStampLibrary.reload();
        setStatus(`Showing the hidden stamps of "${source.name}" again.`);
      } catch (err) {
        setStatus(`Could not show the hidden stamps: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [libraryStore, userStampLibrary],
  );

  const handleSaveUserStamp = useCallback(
    async (built: StampDefinition, labels?: StampLabel[]) => {
      if (!libraryStore) return;
      try {
        const materialized = await saveUserStampEdits(libraryStore, built.id, built);
        await userStampLibrary.reload();
        if (labels) sceneRef.current?.setStampLabelLayout(built.id, labels);
        if (materialized && customStampDefinitions.some((d) => d.id === built.id)) {
          sceneRef.current?.updateCustomStampDefinition(built.id, materialized);
          applyDefinitionToPlacedStamps(materialized);
        }
        setStatus(`${built.label} saved to your library.`);
        setElementEditorTarget(null);
      } catch (err) {
        setStatus(`Could not save "${built.label}": ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [libraryStore, userStampLibrary, sceneRef, customStampDefinitions, applyDefinitionToPlacedStamps],
  );

  const handleSaveUserStampAs = useCallback(
    async (built: StampDefinition, labels?: StampLabel[]) => {
      if (!libraryStore) return;
      try {
        const created = await saveUserStampAs(libraryStore, built.id, built);
        await userStampLibrary.reload();
        if (created && labels) sceneRef.current?.setStampLabelLayout(created.id, labels);
        setStatus(`${built.label} saved as a new stamp in your library.`);
        setElementEditorTarget(null);
      } catch (err) {
        setStatus(`Could not save "${built.label}": ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [libraryStore, userStampLibrary, sceneRef],
  );

  // A folder the user picked, waiting for its name and discipline in LibrarySourceDialog.
  const [pendingLibraryFolder, setPendingLibraryFolder] = useState<{ name: string; folder: LibraryFolderRef; category: StampCategoryFilter } | null>(null);
  const [libraryFolderBusy, setLibraryFolderBusy] = useState(false);
  const [libraryFoldersOpen, setLibraryFoldersOpen] = useState(false);
  const [syncingSourceId, setSyncingSourceId] = useState<string | null>(null);

  // The folder picker must be the first call in the click handler: the browser grants it only to a click that has not awaited anything yet.
  const handleLoadUserFolder = useCallback(
    async (category: StampCategoryFilter) => {
      try {
        const picked = await fileAccess.pickFolder();
        if (picked) setPendingLibraryFolder({ ...picked, category });
      } catch (err) {
        setStatus(err instanceof Error ? err.message : String(err));
      }
    },
    [fileAccess],
  );

  const handleConfirmLibraryFolder = useCallback(
    async (name: string, discipline: Discipline) => {
      if (!pendingLibraryFolder || !libraryStore) return;
      setLibraryFolderBusy(true);
      try {
        const source = await createLibrarySource(libraryStore, { name, category: pendingLibraryFolder.category, discipline, folder: pendingLibraryFolder.folder });
        const summary = await syncLibrarySource(libraryStore, source, { decode: browserImageSizeDecoder, fileAccess });
        await userStampLibrary.reload();
        const count = summary.added + summary.updated;
        setStatus(`Loaded ${count} stamp${count === 1 ? '' : 's'} from "${name}".`);
      } catch (err) {
        await userStampLibrary.reload().catch(() => undefined);
        setStatus(`Could not load the folder "${name}": ${err instanceof Error ? err.message : String(err)}`);
      } finally {
        setLibraryFolderBusy(false);
        setPendingLibraryFolder(null);
      }
    },
    [pendingLibraryFolder, libraryStore, fileAccess, userStampLibrary],
  );

  const handleSyncLibrarySource = useCallback(
    async (source: LibrarySourceRecord) => {
      const folder = libraryFolderOf(source);
      if (!libraryStore || !folder) return;
      // Permission first: requestPermission needs the user gesture of this click.
      if (!(await fileAccess.requestFolderAccess(folder))) {
        setStatus('Permission refused.');
        return;
      }
      setSyncingSourceId(source.id);
      try {
        const summary = await syncLibrarySource(libraryStore, source, { decode: browserImageSizeDecoder, fileAccess });
        await userStampLibrary.reload();
        setStatus(`Synced "${source.name}": ${summary.added} added, ${summary.updated} updated, ${summary.missing} missing from the folder.`);
      } catch (err) {
        setStatus(`Could not sync "${source.name}": ${err instanceof Error ? err.message : String(err)}`);
      } finally {
        setSyncingSourceId(null);
      }
    },
    [libraryStore, fileAccess, userStampLibrary],
  );

  const handleRemoveLibrarySource = useCallback(
    async (source: LibrarySourceRecord) => {
      if (!libraryStore) return;
      if (!(await confirmDialog(`Remove the folder "${source.name}" and its stamps from MEPSketcher? The files in the folder stay. Stamps already placed in a project keep their own copy.`))) return;
      try {
        await libraryStore.removeSource(source.id);
        await userStampLibrary.reload();
        setStatus(`Removed "${source.name}".`);
      } catch (err) {
        setStatus(`Could not remove "${source.name}": ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [libraryStore, userStampLibrary],
  );

  const handleNetworkTypePick = useCallback(
    (type: NetworkType) => {
      sceneRef.current?.setActiveNetworkType(type);
      setActiveNetworkTypeId(type.id);
      setStatus(`${type.name} is now the active network type — new segments will be tagged with it.`);
    },
    [sceneRef],
  );

  const handleRenameNetworkType = useCallback(
    (id: string, name: string) => {
      sceneRef.current?.renameNetworkType(id, name);
    },
    [sceneRef],
  );

  const handleSaveNetworkType = useCallback(
    (id: string, patch: NetworkTypeEditPatch) => {
      sceneRef.current?.updateNetworkType(id, patch);
      const stored = sceneRef.current?.getNetworkTypes().find((candidate) => candidate.id === id);
      if (stored) risers.syncTypeCopy(stored);
      setNetworkTypeEditorTarget(null);
    },
    [sceneRef, risers.syncTypeCopy],
  );

  const handleDuplicateNetworkType = useCallback(
    (id: string) => {
      const copy = sceneRef.current?.duplicateNetworkType(id);
      if (copy) setNetworkTypeEditorTarget(copy);
    },
    [sceneRef],
  );

  // Each network's own totalCapacity (the root's subtree demand), not a sum of every
  // segment's value — a segment's value is already a subtree total on its own, so
  // summing all of them would over-count everything except the leaf segments.
  // The riser capacity (the demand of the other levels) is left out, so the header total stays level-only.
  const totalFlowCapacity = flowResult
    ? flowResult.reduce((sum, r) => sum + (r.totalCapacity ?? 0) - (r.riserCapacity ?? 0), 0)
    : null;

  const riserLines = useMemo(() => {
    const file = buildingHook.building?.file;
    if (!file || !riserFlow || !selectedFitting) return null;
    const riser = riserOfFitting(file, riserFlow.sheetId, selectedFitting.id);
    if (!riser) return null;
    return fittingRiserLinesOf(capacityViewOf(file, riser, riserFlow.flow), riser.name);
  }, [buildingHook.building?.file, riserFlow, selectedFitting]);

  const riserArrows = useMemo(() => {
    const view = selectedFitting ? risers.ringArrowsOf(selectedFitting.id) : null;
    if (view === null) return null;
    return { view, onChoose: (pair: RiserArrowPair) => risers.setArrows(view.riserId, view.levelId, pair), onUseSolve: () => risers.setArrows(view.riserId, view.levelId, null) };
  }, [buildingHook.building?.file, riserFlow, selectedFitting, pageIndex, activeDocumentId]);

  const segmentRiserHintLine = useMemo(() => {
    const file = buildingHook.building?.file;
    const scene = sceneRef.current;
    if (!file || !riserFlow || !scene || !selectedSegment) return null;
    const { segments, fittings, portGroups } = scene.getConnectivity();
    const network = computeNetworks({ segments, fittings, portGroups }).find((item) => item.segmentIds.includes(selectedSegment.id));
    if (!network) return null;
    const names = risersOfNetwork(file, riserFlow.sheetId, network.fittingIds)
      .filter((riser) => (riserFlow.flow.risers[riser.id]?.spans.length ?? 0) > 0)
      .map((riser) => riser.name);
    return segmentRiserHint(names);
  }, [buildingHook.building?.file, riserFlow, selectedSegment]);

  const notJoinedHintLine = useMemo(() => {
    const file = buildingHook.building?.file;
    const scene = sceneRef.current;
    if (!file || !scene || (!selectedSegment && !selectedFitting)) return null;
    const sheet = activeSheetOf(file, activeDoc?.projectUuid ?? null, pageIndex);
    const size = scene.getDisplayedPageSize();
    if (!sheet || !size) return null;
    const shown = { ...size, pageUnitsPerRealUnit: scene.getCalibration()?.pageUnitsPerRealUnit ?? null };
    const rings = buildRiserAnchors(file, sheet, shown);
    const { segments, fittings, portGroups } = scene.getConnectivity();
    const networks = computeNetworks({ segments, fittings, portGroups });
    const network = selectedSegment
      ? networks.find((item) => item.segmentIds.includes(selectedSegment.id))
      : networks.find((item) => item.fittingIds.includes(selectedFitting?.id ?? ''));
    if (!network) return null;
    if (risersOfNetwork(file, sheet.id, network.fittingIds).length > 0) return null;
    if (selectedFitting && riserOfFitting(file, sheet.id, selectedFitting.id) !== null) return null;
    const positions = scene
      .getConnectivity(pageIndex)
      .fittings.filter((fitting) => network.fittingIds.includes(fitting.id))
      .map((fitting) => fitting.position);
    return notJoinedHintFor(rings, network.networkTypeId, positions);
  }, [buildingHook.building?.file, activeDoc?.projectUuid, pageIndex, calibration, selectedSegment, selectedFitting]);

  const fittingNetworkTypeId = useMemo(() => {
    const scene = sceneRef.current;
    if (!scene || !selectedFitting) return null;
    const { segments, fittings, portGroups } = scene.getConnectivity();
    return computeNetworks({ segments, fittings, portGroups }).find((item) => item.fittingIds.includes(selectedFitting.id))?.networkTypeId ?? null;
  }, [selectedFitting]);

  const dockTabDefs: DockTabDef[] = [
    { id: 'stamps', label: 'MEP' },
    { id: 'drawings', label: 'Drawings' },
    { id: 'networks', label: 'Networks' },
    { id: 'properties', label: 'Properties' },
  ];

  const dockContent: Record<string, ReactNode> = {
    stamps: (
      <StampsPanel
        sceneRef={sceneRef}
        disciplineGroup={disciplineGroup}
        onChangeDisciplineGroup={setDisciplineGroup}
        labelLanguage={labelLanguage}
        onChangeLabelLanguage={handleChangeLabelLanguage}
        activeDefinitionId={activeDefinitionId}
        onPick={handleStampPick}
        categoryFilter={stampCategoryFilter}
        onChangeCategoryFilter={setStampCategoryFilter}
        customStampDefinitions={customStampDefinitions}
        onCreateCustomElement={() => setElementEditorTarget({ mode: 'create' })}
        onDuplicateStampDefinition={(definition) => void handleDuplicateStampDefinition(definition)}
        onEditCustomStampDefinition={(definitionId) => setElementEditorTarget({ mode: 'edit', definitionId })}
        onDeleteCustomStampDefinition={handleDeleteCustomStampDefinition}
        resolveIconUrl={resolveStampIconUrl}
        networkTypes={networkTypes}
        activeNetworkTypeId={activeNetworkTypeId}
        onPickNetworkType={handleNetworkTypePick}
        onEditNetworkType={setNetworkTypeEditorTarget}
        userStampDefinitions={userStampLibrary.definitions}
        missingUserStampIds={missingUserStampIds}
        userLibraryAvailable={userStampLibrary.available}
        onLoadUserFolder={(category) => void handleLoadUserFolder(category)}
        onOpenLibraryFolders={() => setLibraryFoldersOpen(true)}
        materializeUserStamp={userStampLibrary.materialize}
        showBuiltIn={showBuiltInStamps}
        libraryRecordIds={userStampLibrary.allRecordIds}
        savedUserStampIds={savedUserStampIds}
        onEditUserStamp={(stampId) => void handleEditUserStamp(stampId)}
        onDeleteUserStamp={(definition) => void handleDeleteUserStamp(definition)}
        onBulkDelete={handleBulkDelete}
      />
    ),
    drawings: (
      <DrawingsPanel documents={documents} activeDocumentId={activeDocumentId} onActivate={handleActivateDocument} onClose={handleCloseDocument} />
    ),
    networks: (
      <div>
        <div className="mep-section">
          <button className="mep-icon-btn" onClick={() => sceneRef.current?.computeFlow()}>
            <IconFlow size={13} /> Solve flow
          </button>
          {totalFlowCapacity !== null && (
            <div className="mep-flow-result" style={{ marginTop: 8 }}>
              {totalFlowCapacity} total capacity across {flowResult?.length ?? 0} network{flowResult?.length === 1 ? '' : 's'}
            </div>
          )}
        </div>
        <NetworkTreePanel
          sceneRef={sceneRef}
          networkSummaries={networkSummaries}
          allStamps={allStamps}
          selection={selection}
          onRenameNetworkType={handleRenameNetworkType}
          circuits={circuits}
          panels={panels}
          panelSections={panelSections}
          circuitTypes={circuitTypes}
          selectedCircuitId={selectedCircuitId}
          selectedPanelId={selectedPanelId}
          onSelectCircuit={setSelectedCircuitId}
          onSelectPanel={setSelectedPanelId}
          onCreateCircuit={(panelId) => setSelectedCircuitId(sceneRef.current?.createCircuit({ panelId }) ?? null)}
          treeState={networkTreeState}
          onDeleteCircuit={(id) => {
            sceneRef.current?.deleteCircuit(id);
            if (selectedCircuitId === id) setSelectedCircuitId(null);
          }}
          showCircuitLines={showCircuitLines}
          onToggleCircuitLines={() => setShowCircuitLines((show) => !show)}
        />
      </div>
    ),
    properties: (
      <PropertiesPanel
        selectedRooms={selectedRooms}
        roomTypes={selectedRooms.length > 0 ? (sceneRef.current?.getRoomTypes() ?? []) : []}
        calibration={calibration}
        sceneRef={sceneRef}
        selection={selection}
        selectedSegment={selectedSegment}
        selectedSegments={selectedSegments}
        selectedFitting={selectedFitting}
        riserLines={riserLines}
        riserArrows={riserArrows}
        segmentRiserHint={segmentRiserHintLine}
        notJoinedHint={notJoinedHintLine}
        fittingNetworkTypeId={fittingNetworkTypeId}
        networkTypes={networkTypes}
        customPropertyDefs={customPropertyDefs}
        customStampDefinitions={customStampDefinitions}
        labelLanguage={labelLanguage}
        onOpenSchematic={setSchematicPanelId}
        onEditStamp={handleEditPlacedStamp}
        onReplaceStamps={() => setReplacePickerOpen(true)}
        circuits={circuits}
        panels={panels}
        panelSections={panelSections}
        circuitTypes={circuitTypes}
        selectedCircuitId={selectedCircuitId}
        selectedPanelId={selectedPanelId}
        setSelectedCircuitId={setSelectedCircuitId}
        allStamps={allStamps}
        showCircuitLines={showCircuitLines}
        onToggleCircuitLines={() => setShowCircuitLines((show) => !show)}
        setSelectedPanelId={setSelectedPanelId}
      />
    ),
  };

  const [forcedTabId, setForcedTabId] = useState<string | null>(null);
  const [forcedTabNonce, setForcedTabNonce] = useState(0);
  // Ids only: an edit of a selected room must not pull the dock back after the user picked another tab.
  const selectedRoomKey = selectedRooms.map((r) => r.id).join(',');
  useEffect(() => {
    // A room selected with a room tool (a click with Edit rooms, or the room Fill room just placed) shows its number and name in Properties.
    if ((tool === 'edit-room' || tool === 'fill-room' || tool === 'split-room') && selectedRoomKey !== '') {
      setForcedTabId('properties');
      setForcedTabNonce((n) => n + 1);
      return;
    }
    if (tool === 'place-terminal' || tool === 'place-equipment') {
      // Jump to the MEP tab so the user sees which stamp is armed and can pick a different one.
      setForcedTabId('stamps');
      setForcedTabNonce((n) => n + 1);
      return;
    }
    // The dock jumps to Properties only for a selection the user made with a click on the canvas.
    // Anything made in a panel (a Networks-tree row, a Properties link, a circuit or panel picked in
    // the tree or the Circuits toolbar) leaves the dock alone, so the user can keep navigating the
    // tree; so does a running Add-terminals or Assign-panel tool. "Leaves the dock alone" means
    // returning without touching forcedTabId: setting it to null would release an earlier canvas-click
    // force and send the dock back to the tab the user had before that click.
    // Placing a stamp auto-selects it (see SketchScene.placeStamp), but place-terminal/place-equipment
    // is handled above and never reaches here while armed.
    if (tool === 'circuit-add-terminals' || tool === 'circuit-assign-panel') return;
    if (selectedCircuitId || selectedPanelId) return;
    const canvasSelection = (selection.length > 0 && selectionFromCanvas) || selectedSegment || selectedSegments.length > 0 || selectedFitting;
    if (selection.length > 0 && !selectionFromCanvas && !canvasSelection) return;
    // A drawingChanged (Undo, a stamp move) re-runs this effect with a fresh selectedSegments array;
    // a canvas selection must keep resolving to 'properties', or that re-run would release the dock.
    setForcedTabId((tool === 'select' || tool === 'circuits') && canvasSelection ? 'properties' : null);
    setForcedTabNonce((n) => n + 1);
  }, [selection, selectionFromCanvas, selectedSegment, selectedSegments, selectedFitting, selectedCircuitId, selectedPanelId, tool, selectedRoomKey]);

  // A circuit or panel that disappears (delete, or Undo of its creation) cannot stay selected in the tree.
  useEffect(() => {
    if (selectedCircuitId && !circuits.some((c) => c.id === selectedCircuitId)) setSelectedCircuitId(null);
    if (selectedPanelId && !panels.some((p) => p.id === selectedPanelId)) setSelectedPanelId(null);
  }, [circuits, panels, selectedCircuitId, selectedPanelId, setSelectedCircuitId, setSelectedPanelId]);

  // Circuits mode (Phase E4) turns the connection lines on while it is active and off when the user leaves
  // it, and opens the Networks tab so the circuit tree is in view. Any tool of the circuits family counts:
  // starting Add terminals from the Properties panel enters the family too.
  const inCircuitsFamily = isCircuitsTool(tool);
  const wasInCircuitsFamily = useRef(false);
  useEffect(() => {
    if (inCircuitsFamily === wasInCircuitsFamily.current) return;
    wasInCircuitsFamily.current = inCircuitsFamily;
    setShowCircuitLines(inCircuitsFamily);
    if (inCircuitsFamily && tool === 'circuits') {
      setForcedTabId('networks');
      setForcedTabNonce((n) => n + 1);
    }
  }, [inCircuitsFamily, tool, setShowCircuitLines]);

  const sheetLabel = currentSheetLabel(buildingHook.building?.file ?? null, sceneRef.current?.getProjectUuid() ?? null, pageIndex);
  const scopeBuilding = quantitiesScopeDialog?.building ?? buildingHook.building?.file;

  return (
    <div className="mep-app">
      {!onboardingSeen && <WelcomeScreen onDismiss={handleDismissOnboarding} />}
      <div className="mep-header">
        <MenuButton
          onOpenPdf={handleOpenPdf}
          onSave={handleSave}
          onSaveAs={handleSaveAs}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenGlobalProperties={() => setGlobalPropertiesOpen(true)}
          onOpenManageBuildings={() => setManageBuildingsOpen(true)}
          pdfLoaded={pdfHandle !== null}
          roomsAvailable={createRoomDetectionClient !== undefined}
          roomsDetecting={roomsDetecting}
          onDetectRooms={handleDetectRooms}
          onCancelRoomDetection={handleCancelRoomDetection}
          onExportRooms={handleExportRooms}
          onExportQuantities={handleExportQuantities}
          onOpenAutoPlace={() => setAutoPlaceOpen(true)}
          wallDebugVisible={wallDebugVisible}
          onToggleWallDebug={handleToggleWallDebug}
        />
        <DocumentSwitcher documents={documents} activeDocumentId={activeDocumentId} onActivate={handleActivateDocument} onClose={handleCloseDocument} />
        {sheetLabel && <span className="mep-header-sheet" data-testid="current-sheet-header" title={sheetLabel}>{sheetLabel}</span>}
        <RoomToolBar tool={tool} sceneRef={sceneRef} />
        <div className="mep-fill" />
        {status && <span className="mep-header-status" role="status" title={status} tabIndex={0}>{status}</span>}
      </div>

      {reconciliation && (
        <div className="mep-banner">
          This PDF's annotations differ from its saved project data since it was last opened here.{' '}
          {reconciliation.missingIds.length > 0 && (
            <span>{reconciliation.missingIds.length} annotation{reconciliation.missingIds.length === 1 ? '' : 's'} missing (deleted in another viewer). </span>
          )}
          {reconciliation.drifted.length > 0 && (
            <span>{reconciliation.drifted.length} annotation{reconciliation.drifted.length === 1 ? '' : 's'} moved in another viewer. </span>
          )}
          Click "Save" to rewrite them from the current drawing, or edit the drawing first if you want to keep the other viewer's changes instead.{' '}
          <button onClick={() => setReconciliation(null)}>Dismiss</button>
        </div>
      )}

      <div className="mep-body">
        <div className="mep-canvas-wrap" ref={containerRef}>
          {!ready && <div className="mep-canvas-init">Initializing canvas…</div>}
          {ready && (
            <>
              <Rail
                tool={tool}
                sceneRef={sceneRef}
                stampReady={activeDefinitionId !== null || tool === 'place-terminal' || tool === 'place-equipment'}
                hasSelection={hasSelection}
                canUndo={drawingSummary.canUndo}
                canRedo={drawingSummary.canRedo}
                onUndo={() => sceneRef.current?.undoDrawing()}
                onRedo={() => sceneRef.current?.redoDrawing()}
                onOpenSettings={() => setSettingsOpen(true)}
                onPickDefaultStamp={handlePickDefaultStamp}
                pdfLoaded={pdfHandle !== null}
                routeAreaVisible={routeAreaVisible}
                onRailAction={handleRailAction}
              />
              <WallDebugPanel sceneRef={sceneRef} ready={ready} />
              {textboxPrompt && (
                <textarea
                  ref={textboxRef}
                  rows={2}
                  className="mep-textbox-prompt"
                  style={{ left: textboxPrompt.screenPosition.x, top: textboxPrompt.screenPosition.y }}
                  value={textboxInput}
                  onChange={(e) => setTextboxInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      textboxPrompt.resolve(textboxInput);
                      setTextboxPrompt(null);
                      setTextboxInput('');
                    } else if (e.key === 'Escape') {
                      textboxPrompt.resolve(null);
                      setTextboxPrompt(null);
                      setTextboxInput('');
                    }
                  }}
                  onBlur={() => {
                    textboxPrompt.resolve(textboxInput);
                    setTextboxPrompt(null);
                    setTextboxInput('');
                  }}
                />
              )}
              {isCircuitsTool(tool) && (
                <CircuitsToolbar
                  sceneRef={sceneRef}
                  tool={tool}
                  circuits={circuits}
                  panels={panels}
                  selection={selection}
                  selectedCircuitId={selectedCircuitId}
                  circuitToolTargetId={circuitToolTargetId}
                  setSelectedCircuitId={setSelectedCircuitId}
                  showCircuitLines={showCircuitLines}
                  onToggleCircuitLines={setShowCircuitLines}
                  onOpenCircuitTypes={() => setCircuitTypesOpen(true)}
                />
              )}
              <ToastStack toasts={toasts} onDismiss={dismissToast} />
              {canvasContextMenuRequest && (
                <CanvasContextMenu
                  request={canvasContextMenuRequest}
                  sceneRef={sceneRef}
                  onDismiss={() => setCanvasContextMenuRequest(null)}
                  riser={riserMenuState ? { state: riserMenuState, onMake: risers.makeRiser, onDrawFromRing: risers.drawFromRing, onDetach: risers.detach, onDelete: risers.askDelete, onArrows: risers.setArrows } : undefined}
                />
              )}
            </>
          )}
        </div>
        <DockPanel tabs={dockTabDefs} content={dockContent} forcedTabId={forcedTabId} forcedTabNonce={forcedTabNonce} />
      </div>

      <StatusBar
        zoom={zoom}
        onZoomBy={(factor) => sceneRef.current?.zoomBy(factor)}
        onResetZoom={() => sceneRef.current?.resetZoom()}
        pageIndex={pageIndex}
        pageCount={pageCount}
        onChangePage={(next) => void handleChangePage(next)}
        calibration={calibration}
        onSetScale={(denominator) => sceneRef.current?.setCalibration(calibrationFromScale(denominator))}
        measurementMm={measurementMm}
        selectedCount={selection.length}
        drawingSummary={drawingSummary}
        labelVisibility={labelVisibility}
        onLabelVisibilityChange={handleLabelVisibilityChange}
        labelFilterEntries={labelFilterEntries}
        roomsVisible={roomsVisible}
        onRoomsVisibleChange={(visible) => sceneRef.current?.setRoomsVisible(visible)}
        openPortsVisible={openPortsVisible}
        onOpenPortsVisibleChange={(visible) => sceneRef.current?.setOpenPortsVisible(visible)}
        sheetLabel={sheetLabel}
        onOpenSheetLabel={() => setManageBuildingsOpen(true)}
      />

      {calibrationPrompt && (
        <CalibrationDialog
          p1={calibrationPrompt.p1}
          p2={calibrationPrompt.p2}
          onCancel={() => {
            calibrationPrompt.resolve(null);
            setCalibrationPrompt(null);
          }}
          onSubmit={(distanceMm) => {
            calibrationPrompt.resolve(distanceMm);
            setCalibrationPrompt(null);
          }}
        />
      )}
      {risers.pendingDelete && (
        <RiserDeleteDialog label={risers.pendingDelete.label} onConfirm={risers.confirmDelete} onCancel={risers.cancelDelete} />
      )}
      {risers.conflict && (
        <RiserConflictDialog info={risers.conflict} onMoveHere={risers.resolveConflictMoveHere} onSnapBack={risers.resolveConflictSnapBack} onLater={risers.decideConflictLater} />
      )}

      {settingsOpen && (
        <SettingsDialog
          snapRadiusPx={snapRadiusPx}
          onChangeSnapRadiusPx={handleChangeSnapRadiusPx}
          angleSnapDegrees={angleSnapDegrees}
          onChangeAngleSnapDegrees={handleChangeAngleSnapDegrees}
          roomGapMm={roomGapMm}
          onChangeRoomGapMm={(mm) => {
            setRoomGapMm(mm);
            storeNumber(ROOM_GAP_STORAGE_KEY, mm);
          }}
          ceilingHeightMm={ceilingHeightMm}
          onChangeCeilingHeightMm={(mm) => {
            setCeilingHeightMm(mm);
            storeNumber(CEILING_HEIGHT_STORAGE_KEY, mm);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {autoPlaceOpen && (
        <AutoPlaceDialog
          sceneRef={sceneRef}
          rules={placementRules}
          roomTypes={roomTypes}
          roomNeeds={roomNeeds}
          stampName={(id) => {
            const definition = getStampDefinition(id, [...customStampDefinitions, ...userStampLibrary.definitions]);
            return definition ? stampLabelFor(definition, 'en') : null;
          }}
          stampDefinition={findStampDefinition}
          stampScale={stampScaleOf}
          stampIconUrl={(id) => {
            const definition = findStampDefinition(id);
            return definition ? iconUrlFor(definition, resolveStampIconUrl) : null;
          }}
          loadStampArt={loadAutoPlaceArt}
          createPlacementWorker={createPlacementWorker}
          onChooseStamp={(onPick) => setRuleStampPick({ onPick })}
          stampPickerOpen={ruleStampPick !== null}
          onChangeRoomTypes={(next) => {
            sceneRef.current?.setRoomTypeLibrary(next);
            setRoomTypes(next);
          }}
          onChangeRules={setPlacementRules}
          onExportRules={handleExportPlacementRules}
          uncheckedRuleIds={uncheckedRuleIds}
          onChangeUncheckedRuleIds={setUncheckedRuleIds}
          onExportRoomTypes={handleExportRoomTypes}
          onChangeRoomNeeds={(next) => {
            sceneRef.current?.setRoomNeedLibrary(next);
            setRoomNeeds(next);
          }}
          ruleMoveReport={ruleMoveReport}
          onCloseRuleMoveReport={() => {
            clearRuleMoveReport(typeof localStorage === 'undefined' ? undefined : localStorage);
            setRuleMoveReport(null);
          }}
          onDetectRooms={() => void handleDetectRooms()}
          roomsDetecting={roomsDetecting}
          onPlaced={showPlacedStatus}
          onRemoved={(count) => setStatus(`Removed ${count} auto-placed stamp${count === 1 ? '' : 's'}. Undo gives them back.`)}
          onClose={ruleStampPick ? () => {} : () => setAutoPlaceOpen(false)}
        />
      )}

      {risers.scaleChange && (
        <RiserScaleDialog
          plan={risers.scaleChange.plan}
          busy={risers.scaleChange.busy}
          onCancel={risers.cancelScaleChange}
          onSetAll={risers.setScaleOnAll}
          onDisconnect={risers.disconnectForScale}
        />
      )}

      {routeOpen && (
        <RouteDialog
          sceneRef={sceneRef}
          roomTypes={roomTypes}
          stampName={(id) => {
            const definition = getStampDefinition(id, [...customStampDefinitions, ...userStampLibrary.definitions]);
            return definition ? stampLabelFor(definition, 'en') : null;
          }}
          onRouteTypeIdsChange={setRouteRoomTypeIds}
          onClose={() => setRouteOpen(false)}
        />
      )}

      {sizeOpen && (
        <SizeDialog
          sceneRef={sceneRef}
          stampName={(id) => {
            const definition = getStampDefinition(id, [...customStampDefinitions, ...userStampLibrary.definitions]);
            return definition ? stampLabelFor(definition, 'en') : null;
          }}
          onEditNetworkType={(id) => {
            const type = sceneRef.current?.getNetworkTypes().find((t) => t.id === id) ?? getNetworkTypeFromLibrary(id);
            if (type) setNetworkTypeEditorTarget(type);
          }}
          onClose={() => setSizeOpen(false)}
        />
      )}

      {ruleStampPick && (
        <StampPickerDialog
          title="Stamp for the rule"
          initialCategory="terminal"
          initialDisciplineGroup={disciplineGroup}
          labelLanguage={labelLanguage}
          customStampDefinitions={customStampDefinitions}
          userStampDefinitions={userStampLibrary.definitions}
          showBuiltIn={showBuiltInStamps}
          libraryRecordIds={userStampLibrary.allRecordIds}
          resolveIconUrl={resolveStampIconUrl}
          onPick={(definition) => {
            ruleStampPick.onPick(definition.id);
            setRuleStampPick(null);
          }}
          onClose={() => setRuleStampPick(null)}
        />
      )}

      {globalPropertiesOpen && (
        <GlobalPropertiesDialog
          definitions={customPropertyDefs}
          onSave={handleSaveCustomPropertyDefs}
          onClose={() => setGlobalPropertiesOpen(false)}
        />
      )}

      {pendingLibraryFolder && (
        <LibrarySourceDialog
          category={pendingLibraryFolder.category}
          defaultName={pendingLibraryFolder.name}
          defaultDiscipline={defaultDisciplineFor(disciplineGroup)}
          busy={libraryFolderBusy}
          showBuiltIn={showBuiltInStamps}
          onChangeShowBuiltIn={setShowBuiltInStamps}
          onSubmit={(name, discipline) => void handleConfirmLibraryFolder(name, discipline)}
          onCancel={() => {
            if (!libraryFolderBusy) setPendingLibraryFolder(null);
          }}
        />
      )}

      {libraryFoldersOpen && (
        <LibraryFoldersDialog
          available={userStampLibrary.available}
          sources={userStampLibrary.sources}
          records={userStampLibrary.records}
          busySourceId={syncingSourceId}
          onSync={(source) => void handleSyncLibrarySource(source)}
          onRemove={(source) => void handleRemoveLibrarySource(source)}
          onShowHidden={(source) => void handleShowHiddenStamps(source)}
          showBuiltIn={showBuiltInStamps}
          onChangeShowBuiltIn={setShowBuiltInStamps}
          onAddFolder={(category) => {
            setLibraryFoldersOpen(false);
            void handleLoadUserFolder(category);
          }}
          onClose={() => setLibraryFoldersOpen(false)}
        />
      )}

      {manageBuildingsOpen && (
        <ManageBuildingsDialog
          building={{
            ...buildingHook,
            forgetRecent: (id: string) => {
              buildingHook.forgetRecent(id);
              if (canStoreHandles) void pdfHandleStore?.deleteBuilding(id);
              if (id === openBuildingIdRef.current) {
                storedKeysRef.current = new Set();
                setSheetFilesVersion((n) => n + 1);
              }
            },
          }}
          onClose={() => setManageBuildingsOpen(false)}
          fileAccess={fileAccess}
          pdfEngine={pdfEngine}
          onOpenSheet={openSheet}
          onRebuildSummaries={(run) => handleRebuildSummaries(undefined, run)}
          activeSheetLevelId={currentSheetLevelId(buildingHook.building?.file ?? null, sceneRef.current?.getProjectUuid() ?? null, pageIndex)}
          openDocuments={openDocumentRows(documents, fileTargetsRef.current, buildingHook.building?.file ?? null, { documentId: activeDocumentId, pageIndex })}
          sheetFiles={sheetFiles}
          riserConflictKeys={risers.conflictKeys}
          liveRiserNetworks={liveRiserNetworks}
        />
      )}

      {duplicatePrompt && (
        <DuplicateDocumentDialog
          fileName={duplicatePrompt.fileName}
          storedName={duplicatePrompt.storedName}
          storedPath={duplicatePrompt.storedPath}
          onUseAsCopy={() => {
            sceneRef.current?.commitProjectUuid(duplicatePrompt.documentId, makeProjectUuid(() => crypto.randomUUID()), { inFile: false });
            setStatus(`${duplicatePrompt.fileName} is now a separate document. It gets its new id when you save it.`);
            setDuplicatePrompt(null);
          }}
          onSameFile={() => {
            const moved = updateRef.current((f) => withMovedLocation(f, duplicatePrompt.projectUuid, duplicatePrompt.location));
            if (buildingRef.current !== null) setStatus(`Updated the location of ${duplicatePrompt.storedName} in ${buildingRef.current.file.name}.`);
            setDuplicatePrompt(null);
            void moved.then(async () => {
              const { snapshot, documentId, file, target, projectUuidInFile, idInFile, loadMismatch } = duplicatePrompt;
              if (!snapshot || sceneRef.current?.getActiveDocumentId() !== documentId) return;
              if (!shouldWriteSummaryOnOpen({ projectUuidInFile, loadMismatch, outcome: { kind: 'none' }, afterSameFile: true })) return;
              await writeSummaryOnOpen(snapshot, file, target, idInFile);
            });
          }}
          onCancel={() => setDuplicatePrompt(null)}
        />
      )}

      {quantitiesScopeDialog && (
        <QuantitiesScopeDialog
          building={scopeBuilding && { id: scopeBuilding.id, name: scopeBuilding.name, levels: scopeBuilding.levels.map((level) => ({ id: level.id, name: level.name })) }}
          buildings={scopeBuildingChoices(
            buildingHook.building ? { id: buildingHook.building.file.id, name: buildingHook.building.file.name } : null,
            buildingHook.recent.map(({ id, name }) => ({ id, name })),
          )}
          busy={buildingHook.busy}
          message={buildingHook.message}
          onSelectBuilding={(id) => {
            if (id === buildingHook.building?.file.id) return;
            const entry = buildingHook.recent.find((r) => r.id === id);
            if (!entry) return;
            setQuantitiesScopeDialog({});
            void buildingHook.openRecent(entry);
          }}
          onOpenFile={() => void buildingHook.open()}
          onManage={() => {
            setQuantitiesScopeDialog(null);
            setManageBuildingsOpen(true);
          }}
          onCancel={() => setQuantitiesScopeDialog(null)}
          onExport={(scope) => {
            setQuantitiesScopeDialog(null);
            const doc = sceneRef.current?.getDocuments().find((d) => d.id === activeDocumentId);
            if (needsSaveBeforeExport(scope, doc)) {
              setExportSaveAsk({
                scope,
                building: scopeBuilding,
                needsSaveAs: activeDocumentId === null || !fileTargetsRef.current.has(activeDocumentId),
              });
              return;
            }
            void runExportQuantities(scope, scopeBuilding);
          }}
        />
      )}

      {exportSaveAsk && (
        <SaveBeforeExportDialog
          needsSaveAs={exportSaveAsk.needsSaveAs}
          onCancel={() => setExportSaveAsk(null)}
          onSave={() => {
            const ask = exportSaveAsk;
            setExportSaveAsk(null);
            void (async () => {
              const saved = await handleSave();
              if (!saved) return;
              const inFile = sceneRef.current?.getDocuments().find((d) => d.id === sceneRef.current?.getActiveDocumentId())?.projectUuidInFile === true;
              if (!inFile) {
                setStatus('Saved, but the document has no id in the file yet, so the export did not run. Try Save again, then export.');
                return;
              }
              try {
                const fresh = buildingStore ? await readBuildingForExport(buildingStore) : undefined;
                await runExportQuantities(ask.scope, fresh ?? ask.building);
              } catch (err) {
                setStatus(`Failed to read the building: ${(err as Error).message}`);
              }
            })();
          }}
        />
      )}

      {elementEditorTarget && (
        <ElementEditorDialog
          definition={
            elementEditorTarget.mode === 'edit'
              ? customStampDefinitions.find((d) => d.id === elementEditorTarget.definitionId)
              : elementEditorTarget.mode === 'duplicate'
                ? elementEditorTarget.seed
                : elementEditorTarget.mode === 'edit-user'
                  ? elementEditorTarget.definition
                  : undefined
          }
          existingCustomDefinitions={customStampDefinitions}
          labelLanguage={labelLanguage}
          initialLabels={
            elementEditorTarget.mode === 'edit'
              ? stampLabelLayouts[elementEditorTarget.definitionId]
              : elementEditorTarget.mode === 'duplicate'
                ? stampLabelLayouts[elementEditorTarget.seed.id]
                : elementEditorTarget.mode === 'edit-user'
                  ? stampLabelLayouts[elementEditorTarget.definition.id]
                  : undefined
          }
          labelPropertyContext={labelPropertyContext}
          countLostPortConnections={(def) => sceneRef.current?.countLostPortConnections(def.id, def.ports) ?? 0}
          onSave={elementEditorTarget.mode === 'edit-user' ? (built, labels) => void handleSaveUserStamp(built, labels) : handleSaveElementDefinition}
          isNameTaken={(label) => userStampLabelTaken(label, [...STAMP_LIBRARY, ...customStampDefinitions, ...userStampLibrary.definitions])}
          onSaveAs={(built, labels) => void handleSaveUserStampAs(built, labels)}
          onClose={() => setElementEditorTarget(null)}
        />
      )}

      {replacePickerOpen && (
        <StampPickerDialog
          title="Replace stamp"
          initialCategory={selection[0]?.category === 'equipment' ? 'equipment' : 'terminal'}
          initialDisciplineGroup={disciplineGroup}
          labelLanguage={labelLanguage}
          customStampDefinitions={customStampDefinitions}
          userStampDefinitions={userStampLibrary.definitions}
          showBuiltIn={showBuiltInStamps}
          libraryRecordIds={userStampLibrary.allRecordIds}
          resolveIconUrl={resolveStampIconUrl}
          onPick={(definition) => void handleReplaceStamps(definition)}
          onClose={() => setReplacePickerOpen(false)}
        />
      )}

      {labelEditorStamp && labelEditorDefinition && (
        <StampLabelsDialog
          definition={labelEditorDefinition}
          iconUrl={labelEditorDefinition.iconRef.startsWith('data:') ? labelEditorDefinition.iconRef : resolveStampIconUrl(labelEditorDefinition.iconRef)}
          stamp={labelEditorStamp}
          initialLabels={sceneRef.current?.getStampLabelLayouts()[labelEditorDefinition.id] ?? []}
          propertyContext={labelPropertyContext}
          onSave={(labels) => {
            sceneRef.current?.setStampLabelLayout(labelEditorDefinition.id, labels);
            setLabelEditorStampId(null);
          }}
          onClose={() => setLabelEditorStampId(null)}
        />
      )}

      {networkTypeEditorTarget && (
        <NetworkTypeEditorDialog
          key={networkTypeEditorTarget.id}
          networkType={networkTypeEditorTarget}
          onSave={handleSaveNetworkType}
          onDuplicate={handleDuplicateNetworkType}
          capacityInfo={(id) => sceneRef.current?.countCapacitiesOfType(id) ?? { convertible: 0, mixed: 0 }}
          onConvertCapacities={(id, from, to) => { sceneRef.current?.convertCapacitiesOfType(id, from, to); }}
          onClose={() => setNetworkTypeEditorTarget(null)}
        />
      )}

      {schematicPanelId && (
        <SchematicDialog
          panelId={schematicPanelId}
          panels={panels}
          circuits={circuits}
          panelSections={panelSections}
          circuitTypes={circuitTypes}
          stamps={allStamps}
          customStampDefinitions={customStampDefinitions}
          schematics={schematics}
          projectFields={schematicProjectFields}
          onAddSchematic={(schematic) => sceneRef.current?.addSchematic(schematic)}
          onUpdateSchematic={(schematic) => sceneRef.current?.updateSchematic(schematic)}
          onRemoveSchematic={(schematicId) => sceneRef.current?.removeSchematic(schematicId)}
          onProjectFieldChange={(fieldId, value) => sceneRef.current?.setSchematicProjectField(fieldId, value)}
          customTemplates={customSchematicTemplates}
          onCustomTemplatesChange={setCustomSchematicTemplates}
          customSymbols={customSchematicSymbols}
          onCustomSymbolsChange={setCustomSchematicSymbols}
          templateId={schematicTemplateId}
          onTemplateIdChange={setSchematicTemplateId}
          onClose={() => setSchematicPanelId(null)}
        />
      )}
      {circuitTypesOpen && (
        <CircuitTypesDialog sceneRef={sceneRef} circuitTypes={circuitTypes} circuits={circuits} panels={panels} onClose={() => setCircuitTypesOpen(false)} />
      )}

      {correspondingSourceUrl && (
        <div className="mep-source-footer">
          MEPSketcher is AGPLv3 licensed.{' '}
          <a href={correspondingSourceUrl} target="_blank" rel="noreferrer">
            View the source code for this exact version
          </a>
          .
        </div>
      )}
    </div>
  );
}
