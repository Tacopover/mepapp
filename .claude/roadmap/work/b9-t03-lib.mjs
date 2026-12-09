// Helpers of the B9-T03 real-click path. Setup (PDFs, scale, empty building file) uses the scene API and the dev hook.
// Every drawing step (stamps, capacity, segments, Make riser, Draw from, drawing into the ring) is a real click or real typing.
import { placeOneStamp } from '/root/MepApp/.claude/worktrees/buildings-b8/.claude/roadmap/browser/r3-lib.mjs';
import { switchTo, screenOf, SUPPLY, RETURN } from '/root/MepApp/.claude/worktrees/buildings-b8/.claude/roadmap/work/b8-t05-lib.mjs';
export { switchTo, screenOf, SUPPLY, RETURN };

export const W = '/root/MepApp/.claude/worktrees/buildings-b8/fixtures/pdfs/';
export const PDFS = [
  { pdf: '00_arch_ground_floor.pdf', name: 'l0.pdf' },
  { pdf: '01_arch_first_floor.pdf', name: 'l1.pdf' },
  { pdf: 'arch_simple_A4.pdf', name: 'l2.pdf' },
];

/** Opens `n` PDFs as empty levels, sets the scale, saves each. Returns { uuids }. */
export async function openLevels(t, n) {
  const { page, check, idle, menu, until, statusText } = t;
  const uuids = [];
  for (let i = 0; i < n; i++) {
    await t.openPdf(W + PDFS[i].pdf, PDFS[i].name);
    await placeOneStamp(t, page.viewportSize().width < 900 ? { x: 200, y: 500 } : undefined);
    await page.evaluate(() => {
      const s = window.__mepSketchScene;
      const p = s.exportProject();
      p.stamps = [];
      p.segments = [];
      p.fittings = [];
      p.portGroups = [];
      p.terminalCapacities = {};
      s.loadProjectFromJson(p);
    });
    await idle(1000);
    await page.evaluate(() => window.__mepSketchScene.setCalibration({ pageUnitsPerRealUnit: 0.01 }));
    uuids.push(await page.evaluate(() => window.__mepSketchScene.getProjectUuid()));
    await menu('Save');
    await until(async () => /Saved |Failed/.test(await statusText()), `save ${PDFS[i].name}`);
    await idle(800);
  }
  check(uuids.every((u) => u) && new Set(uuids).size === n, `${n} documents with ${n} ids`, JSON.stringify(uuids));
  return { uuids };
}

/** A building file with n levels and no riser. */
export function emptyBuilding(uuids) {
  const n = uuids.length;
  return JSON.stringify({
    schemaVersion: 1,
    id: 'b-b9t03',
    name: 'Tower',
    levels: Array.from({ length: n }, (_, i) => ({ id: `l${i}`, name: `Level ${i}`, elevationMm: i * 3000 })),
    sheets: Array.from({ length: n }, (_, i) => ({ id: `s${i}`, levelId: `l${i}`, projectUuid: uuids[i], pageIndex: 0, displayName: `Sheet ${i}`, location: { fileName: PDFS[i].name, path: PDFS[i].name } })),
    risers: [],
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

/** View: zoom 1, world point (x, H - y) in the middle of the canvas (view setup only). */
export async function centerView(page, x = 420, y = 420, zoom = 1) {
  await page.evaluate(([x, y, zoom]) => {
    const s = window.__mepSketchScene;
    const H = s.getDisplayedPageSize().heightPt;
    const r = s.app.canvas.getBoundingClientRect();
    s.world.scale.set(zoom);
    s.world.x = (window.innerWidth < 900 ? 150 - r.left : r.width / 2) - x * zoom;
    s.world.y = r.height / 2 - (H - y) * zoom;
    s.zoomBy(1);
  }, [x, y, zoom]);
  await page.waitForTimeout(300);
}

/** World point of a screen distance from the page top: y measured from the top of the page like the other checks use H - y. */
export const worldAt = async (page, x, yFromBottom) => {
  const H = await page.evaluate(() => window.__mepSketchScene.getDisplayedPageSize().heightPt);
  return { x, y: H - yFromBottom };
};

export async function clickWorld(page, p, opts = {}) {
  const at = await screenOf(page, p);
  await page.mouse.click(at.x, at.y, opts);
  return at;
}

export async function tool(page, title) {
  await page.locator(`button.mep-rail-btn[title="${title}"]`).first().click();
  await page.waitForTimeout(250);
}

/** Places one terminal stamp with real clicks (the stamp panel tile, then the canvas). Returns its id. */
export async function placeTerminal(t, p, tile = 'D3 Ventilation Grille Round Supply') {
  const { page, idle } = t;
  const before = await page.evaluate(() => window.__mepSketchScene.exportProject().stamps.map((s) => s.id));
  await page.locator('button.mep-rail-btn[title="Stamp"]').first().click();
  await idle(500);
  await page.locator('.mep-stamp-tile', { hasText: tile }).first().click();
  await idle(1000);
  await clickWorld(page, p);
  await idle(700);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
  const after = await page.evaluate(() => window.__mepSketchScene.exportProject().stamps.map((s) => ({ id: s.id, pos: s.transform.position })));
  return after.find((s) => !before.includes(s.id));
}

/** Types a capacity into the real Capacity input of the selected stamp, then presses Enter. */
export async function setCapacity(t, p, value) {
  const { page, idle } = t;
  await tool(page, 'Select');
  await clickWorld(page, p);
  await idle(400);
  const input = page.locator('.mep-field-row', { has: page.locator('label', { hasText: /^Capacity$/ }) }).locator('input').first();
  await input.fill(String(value));
  await page.keyboard.press('Enter');
  await idle(400);
  await page.keyboard.press('Tab');
  await idle(300);
}

export const projectOf = (page) => page.evaluate(() => {
  const p = window.__mepSketchScene.exportProject();
  return {
    stamps: p.stamps.map((s) => ({ id: s.id, cap: p.terminalCapacities?.[s.id] ?? s.capacity ?? null, cat: s.category })),
    segments: p.segments.map((s) => ({ id: s.id, t: s.networkTypeId, a: s.endpointA, b: s.endpointB })),
    fittings: p.fittings.map((f) => ({ id: f.id, at: f.position })),
  };
});
