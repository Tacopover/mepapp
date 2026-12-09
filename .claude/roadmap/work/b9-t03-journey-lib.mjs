// Shared parts of the B9-T03 journey scripts (written by the journey tester from the goals).
import { open } from '/root/MepApp/.claude/worktrees/buildings-b8/.claude/roadmap/browser/lib.mjs';
import { openLevels, emptyBuilding, loadBuilding, centerView, worldAt, clickWorld, tool, placeTerminal, setCapacity, projectOf, switchTo, screenOf, PDFS, W } from './b9-t03-lib.mjs';
export { openLevels, emptyBuilding, loadBuilding, centerView, worldAt, clickWorld, tool, placeTerminal, setCapacity, projectOf, switchTo, screenOf, PDFS, W };

export const width = Number(process.argv[2] ?? 1600);
export const full = process.argv[3] === 'full';
export const ZOOM = width < 900 ? 0.5 : 1;
export const NAME80 = 'Supply Air riser with a very long name that goes on and on and on for 80 chars ok';
export const log = (...a) => console.log('NOTE', ...a);

export async function session(extraSeed = { 'mepapp.realStore': '1' }) {
  const t = await open({ width, height: width < 900 ? 900 : 1000, seed: extraSeed });
  t.errors2 = [];
  t.page.on('pageerror', (e) => t.errors2.push(String(e)));
  await t.start();
  return t;
}

export const sh = (t, name) => t.shot(`B9-T03-journey-${name}-${width}${full ? '-full' : ''}`);

export async function dockTab(page, label) {
  await page.locator('.mep-dock-tab-label', { hasText: new RegExp(`^${label}$`) }).click();
  await page.waitForTimeout(350);
}
export const dockText = async (page) => (await page.locator('.mep-dock-body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ').trim();
export const hintsOf = async (page, sel) => (await page.locator(sel).allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());
export const dockTabs = (page) => page.locator('.mep-dock-tab-label').allInnerTexts();

/** Level 0 with real clicks (copied from the lead's script). Returns the page point of the riser fitting. */
export async function drawLevel0(t) {
  const { page, idle } = t;
  await switchTo(t, 'l0.pdf');
  await centerView(page, 420, 420, ZOOM);
  const T1 = await worldAt(page, 640, 500);
  const T2 = await worldAt(page, 640, 340);
  const J = await worldAt(page, 500, 420);
  const s1 = await placeTerminal(t, T1);
  const s2 = await placeTerminal(t, T2);
  await setCapacity(t, s1.pos, 100);
  await setCapacity(t, s2.pos, 200);
  await tool(page, 'Segment');
  await clickWorld(page, s1.pos);
  await clickWorld(page, J);
  await clickWorld(page, s2.pos);
  await idle(400);
  const f1 = (await projectOf(page)).fittings[0].at;
  await clickWorld(page, f1);
  await clickWorld(page, { x: f1.x - 160, y: f1.y });
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
  await idle(400);
  const fe = (await projectOf(page)).fittings.find((f) => f.id === 'fitting-2').at;
  const at = await screenOf(page, fe);
  await page.mouse.click(at.x, at.y, { button: 'right' });
  await idle(500);
  await page.getByRole('button', { name: /Make riser/ }).first().click();
  await idle(1500);
  return fe;
}

/** Setup of two levels, Level 0 drawn, saved. Returns the context. */
export async function prepare(t) {
  const { page, check, idle } = t;
  const { uuids } = await openLevels(t, 2);
  await switchTo(t, 'l1.pdf');
  const empty1 = await page.evaluate(() => JSON.parse(JSON.stringify(window.__mepSketchScene.exportProject())));
  await loadBuilding(t, emptyBuilding(uuids));
  const anchor = await drawLevel0(t);
  const l0 = await page.evaluate(() => { const p = window.__mepSketchScene.exportProject(); return { nts: p.networkTypes, tid: p.segments[0].networkTypeId }; });
  await t.menu('Save');
  await t.until(async () => /Saved |Failed/.test(await t.statusText()), 'save l0');
  await idle(800);
  let BJ = (await page.evaluate(() => window.__mepBuilding.read())).json;
  if (full) {
    const b = JSON.parse(BJ);
    b.risers.forEach((r) => (r.name = NAME80));
    BJ = JSON.stringify(b);
  }
  const H = await page.evaluate(() => window.__mepSketchScene.getDisplayedPageSize().heightPt);
  return { uuids, empty1, anchor, BJ, H, nts: l0.nts, typeId: l0.tid };
}

/** Level 1 empty again (setup), building loaded, Level 1 shown. In the full state: 30 extra plain segments of the same type far from the ring. */
export async function resetLevel1(t, ctx, withFull = full) {
  const { page, idle } = t;
  await switchTo(t, 'l1.pdf');
  const p = JSON.parse(JSON.stringify(ctx.empty1));
  if (withFull) {
    p.networkTypes = ctx.nts;
    const tid = ctx.typeId;
    p.segments = [];
    p.fittings = [];
    for (let i = 0; i < 30; i++) {
      const x = 80 + (i % 6) * 110;
      const y = ctx.H - (560 + Math.floor(i / 6) * 50);
      p.fittings.push({ id: `xf${i}a`, pageIndex: 0, position: { x, y }, kind: 'junction' }, { id: `xf${i}b`, pageIndex: 0, position: { x: x + 60, y }, kind: 'junction' });
      p.segments.push({ id: `xs${i}`, pageIndex: 0, networkTypeId: tid, shape: 'round', diameter: 200, endpointA: { kind: 'fitting', fittingId: `xf${i}a` }, endpointB: { kind: 'fitting', fittingId: `xf${i}b` }, geometry: [{ x, y }, { x: x + 60, y }] });
    }
  }
  await page.evaluate((pp) => window.__mepSketchScene.loadProjectFromJson(pp), p);
  await idle(800);
  await page.evaluate((j) => window.__mepBuilding.load(j), ctx.BJ);
  await idle(600);
  await page.evaluate(async () => {
    const read = async (sheet) => { try { return await (await (await navigator.storage.getDirectory()).getFileHandle(sheet.location.fileName)).getFile(); } catch { return undefined; } };
    await window.__mepBuilding.rebuildSummaries(read);
  });
  await idle(800);
  await switchTo(t, 'l1.pdf');
  await centerView(page, 420, 420, ZOOM);
}

export const A = (ctx, dx, dy) => ({ x: ctx.anchor.x + dx, y: ctx.anchor.y + dy });

export async function lastSeg(page) {
  return page.evaluate(() => {
    const s = window.__mepSketchScene.exportProject().segments;
    const x = s[s.length - 1];
    const g = x.geometry;
    return { id: x.id, type: x.networkTypeId, mid: { x: (g[0].x + g[g.length - 1].x) / 2, y: (g[0].y + g[g.length - 1].y) / 2 }, a: g[0], b: g[g.length - 1], ea: x.endpointA, eb: x.endpointB };
  });
}
export const ringsOf = (page) => page.evaluate(() => window.__mepSketchScene.getVisibleRiserAnchors().map((a) => a.anchorPt));
export const solvedOf = (page) =>
  page.evaluate(() => {
    const row = [...document.querySelectorAll('.mep-field-row')].find((r) => /^solved capacity/i.test(r.querySelector('label')?.textContent?.trim() ?? ''));
    return row?.querySelector('input')?.value ?? null;
  });
export async function selectAt(t, p) {
  const { page, idle } = t;
  await tool(page, 'Select');
  await clickWorld(page, p);
  await idle(500);
  await dockTab(page, 'Properties');
}
export async function solveFlow(t) {
  const { page, idle } = t;
  await dockTab(page, 'Networks');
  await page.locator('button.mep-icon-btn', { hasText: /Solve flow/ }).click();
  await idle(700);
  await dockTab(page, 'Properties');
  await idle(400);
}
export async function drawSeg(t, pts) {
  const { page, idle } = t;
  await tool(page, 'Segment');
  for (const p of pts) await clickWorld(page, p);
  await idle(500);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
}

/** Menu, Manage Buildings, tab Risers: returns the dialog text (cleaned) and closes the dialog with the Close button. */
export async function risersText(t, shotName) {
  const { page, idle, menu } = t;
  await menu('Manage Buildings…');
  const dlg = page.locator('.mep-modal');
  await dlg.waitFor({ state: 'visible', timeout: 8000 });
  await idle(500);
  await dlg.getByRole('tab', { name: /^Risers/ }).click();
  await idle(1200);
  const text = (await dlg.innerText()).replace(/[ \t]+/g, ' ').replace(/\n+/g, ' | ').trim();
  if (shotName) await sh(t, shotName);
  await dlg.getByRole('button', { name: /^Close$/ }).first().click();
  await idle(500);
  return text;
}
