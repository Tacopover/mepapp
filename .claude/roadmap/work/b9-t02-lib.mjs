// Helpers for the B9-T02 checks: 2 or 3 levels from real PDFs, one riser for each network type (R1 supply air, R2 return air).
// Setup (documents, scale, project JSON of a level, building file) uses the scene API and the dev hook only.
// The scenario of the user: Level 0 has two terminals on segments that join, the riser fitting sits on the stub;
// Level 1 has one segment from the riser fitting and nothing else (its far end is the only open end).
import { placeOneStamp } from '/root/MepApp/.claude/worktrees/buildings-b8/.claude/roadmap/browser/r3-lib.mjs';
export { SUPPLY, RETURN, switchTo, focusRings, marksOf, pictOf, waitMarks, screenOf } from './b8-t05-lib.mjs';
import { SUPPLY, RETURN } from './b8-t05-lib.mjs';

export const W = '/root/MepApp/.claude/worktrees/buildings-b8/fixtures/pdfs/';
export const SHOTS = '/root/MepApp/.claude/worktrees/buildings-b8/.claude/roadmap/work/shots-b9/';
export const PDFS = [
  { pdf: '00_arch_ground_floor.pdf', name: 'l0.pdf' },
  { pdf: '01_arch_first_floor.pdf', name: 'l1.pdf' },
  { pdf: 'arch_simple_A4.pdf', name: 'l2.pdf' },
];
/** The scenario of the user. Level 0: two terminals (no open end). Level 1: one segment from the riser fitting, its far end is the open end. */
export const USER_SPECS = [{ terminals: [100, 200] }, { terminals: [] }];

/** The project JSON of a level. spec: { terminals: number[], openEnd?: boolean (one more open end beside the junction), equipment?: boolean (a source stamp) }. Each type in `types` gets its own network: tag '' at y 300 (riser fitting rf), tag '2' at y 520 (riser fitting rf2). */
export function levelProject(page, spec, types) {
  return page.evaluate(
    ([spec, types]) => {
      const scene = window.__mepSketchScene;
      const H = scene.getDisplayedPageSize().heightPt;
      const p = scene.exportProject();
      if (!window.__base) window.__base = JSON.parse(JSON.stringify(p.stamps[0]));
      const base = JSON.parse(JSON.stringify(window.__base));
      delete base.routingTargets;
      delete base.autoPlaced;
      const scaleOf = (s) => [s.transform.scale?.x ?? 1, s.transform.scale?.y ?? 1];
      const placeAt = (port, at) => {
        const [sx, sy] = scaleOf(base);
        return { x: at.x - (port.fractionX - 0.5) * base.nativeWidth * sx, y: at.y - (port.fractionY - 0.5) * base.nativeHeight * sy };
      };
      const inPort = { id: 'in', name: 'In', fractionX: 0, fractionY: 0.5 };
      const outPort = { id: 'out', name: 'Out', fractionX: 1, fractionY: 0.5 };
      const stamps = [];
      const segments = [];
      const fittings = [];
      const caps = {};
      const fit = (id) => ({ kind: 'fitting', fittingId: id });
      const port = (elementId, portId) => ({ kind: 'port', elementId, portId });
      const seg = (id, type, a, b, from, to) => ({ id, pageIndex: 0, networkTypeId: type.id, shape: 'round', diameter: 200, endpointA: a, endpointB: b, geometry: [from, to] });
      const stamp = (id, category, ports, prt, at) => {
        const s = JSON.parse(JSON.stringify(base));
        s.id = id;
        s.category = category;
        s.ports = ports;
        s.transform = { ...s.transform, position: placeAt(prt, at) };
        stamps.push(s);
      };
      types.forEach((type, n) => {
        const tag = n === 0 ? '' : String(n + 1);
        const y = 300 + n * 220;
        const rf = { x: 300, y: H - y };
        const j = { x: rf.x + 150, y: rf.y };
        fittings.push({ id: `rf${tag}`, pageIndex: 0, position: rf, kind: 'junction' }, { id: `j${tag}`, pageIndex: 0, position: j, kind: 'junction' });
        segments.push(seg(`s1${tag}`, type, fit(`rf${tag}`), fit(`j${tag}`), rf, j));
        spec.terminals.forEach((c, k) => {
          const at = { x: j.x + 150, y: j.y + (k - (spec.terminals.length - 1) / 2) * 90 };
          stamp(`t${tag}${k}`, 'terminal', [inPort], inPort, at);
          caps[`t${tag}${k}`] = c;
          segments.push(seg(`s${k + 2}${tag}`, type, fit(`j${tag}`), port(`t${tag}${k}`, 'in'), j, at));
        });
        if (spec.openEnd) {
          const o = { x: j.x, y: j.y - 100 };
          fittings.push({ id: `o${tag}`, pageIndex: 0, position: o, kind: 'junction' });
          segments.push(seg(`s9${tag}`, type, fit(`j${tag}`), fit(`o${tag}`), j, o));
        }
        if (spec.equipment) {
          const at = { x: j.x, y: j.y + 130 };
          stamp(`src${tag}`, 'equipment', [outPort], outPort, at);
          segments.push(seg(`s8${tag}`, type, fit(`j${tag}`), port(`src${tag}`, 'out'), j, at));
        }
      });
      p.stamps = stamps;
      p.segments = segments;
      p.fittings = fittings;
      p.portGroups = [];
      p.terminalCapacities = caps;
      p.networkTypes = types;
      return p;
    },
    [spec, types],
  );
}

/** Opens the PDFs, draws each level, sets the scale, saves each. Returns { uuids, anchors }. */
export async function setup(t, specs, types) {
  const { page, check, idle, menu, until, statusText } = t;
  async function save(label) {
    await menu('Save');
    await until(async () => /Saved |Failed/.test(await statusText()), `save ${label}`);
    await idle(800);
  }
  const uuids = [];
  const anchors = {};
  for (const [i, spec] of specs.entries()) {
    await t.openPdf(W + PDFS[i].pdf, PDFS[i].name);
    await placeOneStamp(t, page.viewportSize().width < 900 ? { x: 200, y: 500 } : undefined);
    const p = await levelProject(page, spec, types);
    await page.evaluate((p) => window.__mepSketchScene.loadProjectFromJson(p), p);
    await idle(1200);
    await page.evaluate(() => window.__mepSketchScene.setCalibration({ pageUnitsPerRealUnit: 0.01 }));
    if (i === 0) {
      const ppmm = await page.evaluate(() => window.__mepSketchScene.getCalibration().pageUnitsPerRealUnit);
      types.forEach((_, n) => {
        anchors[`r${n + 1}`] = { xMm: Math.round((300 / ppmm) * 100) / 100, yMm: Math.round(((300 + n * 220) / ppmm) * 100) / 100 };
      });
    }
    uuids.push(await page.evaluate(() => window.__mepSketchScene.getProjectUuid()));
    await save(PDFS[i].name);
  }
  check(uuids.every((u) => u) && new Set(uuids).size === specs.length, `${specs.length} documents with ${specs.length} ids`, JSON.stringify(uuids));
  return { uuids, anchors };
}

/** The building JSON. overrides: { r1: { sourceLevelId, flow }, ... } is merged into the riser. */
export function buildingJson(uuids, anchors, types, overrides = {}) {
  const n = uuids.length;
  const member = (i, fittingId) => ({ levelId: `l${i}`, sheetId: `s${i}`, pageIndex: 0, fittingId });
  return JSON.stringify({
    schemaVersion: 1,
    id: 'b-b9t02',
    name: 'Tower',
    levels: Array.from({ length: n }, (_, i) => ({ id: `l${i}`, name: `Level ${i}`, elevationMm: i * 3000 })),
    sheets: Array.from({ length: n }, (_, i) => ({ id: `s${i}`, levelId: `l${i}`, projectUuid: uuids[i], pageIndex: 0, displayName: `Sheet ${i}`, location: { fileName: PDFS[i].name, path: PDFS[i].name } })),
    risers: types.map((type, k) => ({
      id: `r${k + 1}`, name: `R${k + 1}`, networkTypeId: type.id, networkType: type, anchorMm: anchors[`r${k + 1}`], flow: 'unknown', topEnd: 'member', bottomEnd: 'member', endAllowanceMm: 0,
      members: Array.from({ length: n }, (_, i) => member(i, k === 0 ? 'rf' : `rf${k + 1}`)), pending: [],
      ...(overrides[`r${k + 1}`] ?? {}),
    })),
  });
}

export async function loadBuilding(t, json) {
  const { page, idle } = t;
  await page.evaluate((j) => window.__mepBuilding.load(j), json);
  await idle(600);
  await page.evaluate(async () => {
    const read = async (sheet) => { try { return await (await (await navigator.storage.getDirectory()).getFileHandle(sheet.location.fileName)).getFile(); } catch { return undefined; } };
    await window.__mepBuilding.rebuildSummaries(read);
  });
  await idle(800);
}

/** Changes what level `i` draws (shown through the real switcher, then loaded with the scene API: setup only). */
export async function applyLevel(t, i, spec, types) {
  const { page, idle } = t;
  const { switchTo, focusRings } = await import('./b8-t05-lib.mjs');
  await switchTo(t, PDFS[i].name);
  const p = await levelProject(page, spec, types);
  await page.evaluate((p) => window.__mepSketchScene.loadProjectFromJson(p), p);
  await idle(800);
  await focusRings(page);
}
