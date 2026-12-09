// B9-T03: the real click path of the user and the "not joined" hint.
// Level 0 is drawn with real clicks (two terminals with capacity 100 and 200, joined segments, one stub, Make riser on its end).
// Level 1 is drawn with real clicks: a segment that starts next to the riser ring (a plain start click does not join the riser),
// then select, Properties, the hint, then the way out of the hint (Segment tool: the end of the network, then the ring).
// Setup (PDFs, scale, empty building file, reset of Level 1) uses the scene API and the dev hook only.
// Production store (mepapp.realStore only, no devPlatform, no webLike).
// Run: node .claude/roadmap/browser/with-server.mjs .claude/roadmap/work/b9-t03-check.mjs [width]
import { open } from '/root/MepApp/.claude/worktrees/buildings-b8/.claude/roadmap/browser/lib.mjs';
import { openLevels, emptyBuilding, loadBuilding, centerView, worldAt, clickWorld, tool, placeTerminal, setCapacity, projectOf, switchTo, screenOf, PDFS, W } from './b9-t03-lib.mjs';

const width = Number(process.argv[2] ?? 1600);
const sfx = width === 1600 ? '' : `-${width}`;
const ZOOM = width < 900 ? 0.5 : 1;
const SHOTS = '/root/MepApp/.claude/worktrees/buildings-b8/.claude/roadmap/work/shots-b9/';
const NAME = 'Supply Air riser 1';
const HINT = `This network is not joined to riser ${NAME}. Use the Segment tool. Click the end of this network next to the dashed ring. Then click the ring.`;
const HINT_SEL = '[data-testid="props-not-joined-hint"]';
const JOINED_SEL = '[data-testid="props-segment-riser-hint"]';

async function session() {
  const t = await open({ width, height: width < 900 ? 900 : 1000, seed: { 'mepapp.realStore': '1' } });
  t.errors2 = [];
  t.page.on('pageerror', (e) => t.errors2.push(String(e)));
  await t.start();
  return t;
}
const snap = async (t, name, clip) => {
  const path = `${SHOTS}B9-T03-${name}${sfx}.png`;
  await t.page.screenshot({ path });
  console.log(`SHOT ${path}`);
};
async function dockTab(page, label) {
  await page.locator('.mep-dock-tab-label', { hasText: new RegExp(`^${label}$`) }).click();
  await page.waitForTimeout(350);
}
const hints = async (page, sel) => (await page.locator(sel).allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());

/** Level 0 with real clicks. Returns the page point of the riser fitting (the ring on the other levels). */
async function drawLevel0(t) {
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
  return { anchor: fe, stamps: (await projectOf(page)).stamps };
}

// ------------------------------------------------------------ S6: no building file: no ring, no hint
{
  const u = await session();
  const { page: p2, idle: idle2, check: check2 } = u;
  await u.openPdf(W + PDFS[1].pdf, 'l1.pdf');
  await centerView(p2, 420, 420, ZOOM);
  await p2.evaluate(() => window.__mepSketchScene.setCalibration({ pageUnitsPerRealUnit: 0.01 }));
  const Hh = await p2.evaluate(() => window.__mepSketchScene.getDisplayedPageSize().heightPt);
  await tool(p2, 'Segment');
  await clickWorld(p2, { x: 400, y: Hh - 420 });
  await clickWorld(p2, { x: 600, y: Hh - 420 });
  await idle2(400);
  await p2.keyboard.press('Escape');
  await tool(p2, 'Select');
  const g = await p2.evaluate(() => {
    const s = window.__mepSketchScene.exportProject().segments;
    const x = s[s.length - 1].geometry;
    return { x: (x[0].x + x[1].x) / 2, y: (x[0].y + x[1].y) / 2 };
  });
  await clickWorld(p2, g);
  await idle2(500);
  await dockTab(p2, 'Properties');
  check2((await p2.locator(HINT_SEL).count()) === 0, 'S6 no building file: no not-joined hint');
  check2((await p2.evaluate(() => window.__mepSketchScene.getRiserAnchors().length)) === 0, 'S6 no building file: no ring');
  await u.page.screenshot({ path: `${SHOTS}B9-T03-no-building${sfx}.png` });
  console.log(`SHOT ${SHOTS}B9-T03-no-building${sfx}.png`);
  check2(u.errors2.length === 0, 'S6 no page error', u.errors2.slice(0, 3).join(' | '));
  await u.finish();
  globalThis.__uFail = process.exitCode;
}
const t = await session();
const { page, check, idle } = t;
check((await page.evaluate(() => localStorage.getItem('mepapp.devPlatform'))) === null, 'devPlatform flag is not set');
check((await page.evaluate(() => localStorage.getItem('mepapp.webLike'))) === null, 'webLike flag is not set');

// ------------------------------------------------------------ setup and Level 0 (real clicks)
const { uuids } = await openLevels(t, 2);
await switchTo(t, 'l1.pdf');
const empty1 = await page.evaluate(() => JSON.parse(JSON.stringify(window.__mepSketchScene.exportProject())));
await loadBuilding(t, emptyBuilding(uuids));
const { anchor, stamps } = await drawLevel0(t);
check(stamps.length === 2 && stamps.map((s) => s.cap).sort().join() === '100,200', 'Level 0: two terminals with capacity 100 and 200 typed into the real input', JSON.stringify(stamps));
const marks0 = await page.evaluate(() => [...window.__mepSketchScene.getRiserMarks()].map(([k, v]) => v.name));
check(marks0.length === 1 && marks0[0] === NAME, 'Level 0: Make riser made one riser with the name used in the hint', JSON.stringify(marks0));
await t.menu('Save');
await t.until(async () => /Saved |Failed/.test(await t.statusText()), 'save l0');
await idle(800);
const BJ = (await page.evaluate(() => window.__mepBuilding.read())).json;

const H = await page.evaluate(() => window.__mepSketchScene.getDisplayedPageSize().heightPt);
async function resetLevel1() {
  await switchTo(t, 'l1.pdf');
  await page.evaluate((p) => window.__mepSketchScene.loadProjectFromJson(p), empty1);
  await idle(800);
  await loadBuilding(t, BJ);
  await switchTo(t, 'l1.pdf');
  await centerView(page, 420, 420, ZOOM);
}
const seg = async (pts) => {
  await tool(page, 'Segment');
  for (const p of pts) await clickWorld(page, p);
  await idle(500);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
};
const lastSeg = () =>
  page.evaluate(() => {
    const s = window.__mepSketchScene.exportProject().segments;
    const x = s[s.length - 1];
    const g = x.geometry;
    return { id: x.id, mid: { x: (g[0].x + g[g.length - 1].x) / 2, y: (g[0].y + g[g.length - 1].y) / 2 }, a: g[0], b: g[g.length - 1] };
  });
const select = async (p) => {
  await tool(page, 'Select');
  await clickWorld(page, p);
  await idle(500);
  await dockTab(page, 'Properties');
};
const noHint = async (what, kind) => {
  const title = await page.locator(".mep-dock-body b").first().innerText().catch(() => "");
  check(title.startsWith(kind) && (await hints(page, HINT_SEL)).length === 0, what, title);
};
const rings = () => page.evaluate(() => window.__mepSketchScene.getVisibleRiserAnchors().map((a) => a.anchorPt));
const solved = async () =>
  page.evaluate(() => {
    const row = [...document.querySelectorAll('.mep-field-row')].find((r) => /^solved capacity/i.test(r.querySelector('label')?.textContent?.trim() ?? ''));
    return row?.querySelector('input')?.value ?? null;
  });
async function solveFlow() {
  await dockTab(page, 'Networks');
  await page.locator('button.mep-icon-btn', { hasText: /Solve flow/ }).click();
  await idle(700);
  await dockTab(page, 'Properties');
  await idle(400);
}
const A = (dx, dy) => ({ x: anchor.x + dx, y: anchor.y + dy });
// B9-T05: a start click of the Segment tool on the ring now joins the riser, so an unjoined network with its start on the ring
// (an old drawing) is made with the scene API (setup only). S1 and the other real-click cases keep a start 25 screen px or more from the ring.
async function plainSeg(a, b) {
  await page.evaluate(([a, b]) => {
    const s = window.__mepSketchScene;
    const p = s.exportProject();
    p.fittings = [...p.fittings, { id: 'fitting-80', pageIndex: 0, position: a, kind: 'junction' }, { id: 'fitting-81', pageIndex: 0, position: b, kind: 'junction' }];
    p.segments = [...p.segments, { id: 'segment-80', pageIndex: 0, networkTypeId: 'supply-air', shape: 'round', diameter: 200, endpointA: { kind: 'fitting', fittingId: 'fitting-80' }, endpointB: { kind: 'fitting', fittingId: 'fitting-81' }, geometry: [a, b] }];
    s.loadProjectFromJson(p);
  }, [a, b]);
  await idle(800);
  await loadBuilding(t, BJ);
  await switchTo(t, 'l1.pdf');
}

// ------------------------------------------------------------ S1: the path of the user: start next to the ring, end to the right
await resetLevel1();
check((await rings()).length === 0, 'S1 empty Level 1: the ring is not visible yet (a ring shows only when a segment of its type is on the page)');
await seg([A(-25, 18), A(200, 18)]);
check((await rings()).length === 1, 'S1 after the first segment the ring shows', JSON.stringify(await rings()));
const s1 = await lastSeg();
await select(s1.mid);
{
  const h = await hints(page, HINT_SEL);
  check(h.length === 1 && h[0] === HINT, 'S1 the selected segment shows the not-joined hint with the riser name', JSON.stringify(h));
  check((await hints(page, JOINED_SEL)).length === 0, 'S1 no "on the network of riser" hint at the same time');
  await solveFlow();
  const cap = await solved();
  const h2 = await hints(page, HINT_SEL);
  check(cap === 'at most 0', 'S1 Solve flow: the capacity is "at most 0" (the report of the user)', String(cap));
  check(h2.length === 1 && h2[0] === HINT, 'S1 after Solve flow the hint stays', JSON.stringify(h2));
  const propsText = await page.locator('.mep-dock-body').innerText();
  const iNo = propsText.indexOf('No source yet');
  const iHint = propsText.indexOf('This network is not joined');
  const iType = propsText.indexOf('NETWORK TYPE') >= 0 ? propsText.indexOf('NETWORK TYPE') : propsText.toUpperCase().indexOf('NETWORK TYPE');
  check(iNo >= 0 && iHint > iNo && iType > iHint, 'S1 the order is: No source yet, the new hint, then the Network Type field', JSON.stringify([iNo, iHint, iType]));
  await snap(t, 'unjoined-segment-hint');
}
// the fitting at the start of the segment
{
  const fit = await page.evaluate((id) => {
    const p = window.__mepSketchScene.exportProject();
    const s = p.segments.find((x) => x.id === id);
    return p.fittings.find((f) => f.id === s.endpointA.fittingId)?.position ?? null;
  }, s1.id);
  await select(fit);
  const h = await hints(page, HINT_SEL);
  check(h.length === 1 && h[0] === HINT, 'S1 the selected start fitting shows the same hint', JSON.stringify(h));
  await snap(t, 'unjoined-fitting-hint');
}
// zoom does not change the hint
for (const z of [0.25, 2]) {
  await page.evaluate((z) => {
    const s = window.__mepSketchScene;
    s.world.scale.set(z);
    s.zoomBy(1);
  }, z);
  await idle(500);
  const sc = await page.evaluate(() => window.__mepSketchScene.world.scale.x);
  check(Math.abs(sc - z) < 0.01 && (await hints(page, HINT_SEL)).length === 1, `S1 zoom ${z} (read back ${sc.toFixed(2)}): the hint stays while the fitting is selected`);
}
await centerView(page, 420, 420, ZOOM);

// the way out of the hint: Segment tool, click the end of the network, click the ring
{
  const fit = await page.evaluate((id) => {
    const p = window.__mepSketchScene.exportProject();
    const s = p.segments.find((x) => x.id === id);
    return p.fittings.find((f) => f.id === s.endpointA.fittingId).position;
  }, s1.id);
  await tool(page, 'Segment');
  await clickWorld(page, fit);
  await clickWorld(page, anchor);
  await idle(1500);
  const toast = await page.getByText(/Supply Air riser 1 attached on Level 1/).count();
  check(toast > 0, 'S1 way out: the toast says that the riser is attached on Level 1', String(toast));
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
  check((await rings()).length === 0, 'S1 way out: the ring is gone after the join', JSON.stringify(await rings()));
  await select(s1.mid);
  check((await hints(page, HINT_SEL)).length === 0, 'S1 joined: no not-joined hint');
  const j = await hints(page, JOINED_SEL);
  check(j.length === 1 && /network of riser Supply Air riser 1/.test(j[0]), 'S1 joined: the "on the network of riser" hint shows instead', JSON.stringify(j));
  await solveFlow();
  const cap = await solved();
  check(cap === '300', 'S1 joined: Solve flow shows capacity 300 (100 + 200 from Level 0)', String(cap));
  const inferred = await hints(page, '[data-testid="props-direction-inferred-hint"]');
  check(inferred.length === 1, 'S1 joined: the direction is inferred from the only open end', JSON.stringify(inferred));
  await snap(t, 'joined-segment');
}
// undo of the join: the ring and the hint come back
{
  await page.locator('button.mep-rail-btn[title="Undo"]').click();
  await idle(1500);
  const r = await rings();
  await select(s1.mid);
  const h = await hints(page, HINT_SEL);
  check(r.length === 1 && h.length === 1, 'S1 Undo of the join: the ring and the hint come back', JSON.stringify([r.length, h]));
}

// ------------------------------------------------------------ S2: the correct path (Draw from): no hint at any time
await resetLevel1();
await seg([{ x: 560, y: H - 640 }, { x: 760, y: H - 640 }]);
const far = await lastSeg();
check(Math.min(Math.hypot(far.a.x - anchor.x, far.a.y - anchor.y), Math.hypot(far.b.x - anchor.x, far.b.y - anchor.y)) > 100, 'S2 the far network is more than 100 pt from the ring', JSON.stringify([far.a, far.b, anchor]));
await select(far.mid);
await noHint('S2 a plain network far from the ring shows no hint', 'Segment');
{
  await tool(page, 'Select');
  const at = await screenOf(page, (await rings())[0]);
  await page.mouse.click(at.x, at.y, { button: 'right' });
  await idle(500);
  await page.getByRole('button', { name: /^\s*Draw from\s*$/ }).first().click();
  await idle(1500);
  check((await hints(page, HINT_SEL)).length === 0, 'S2 directly after Draw from: no hint');
  await clickWorld(page, A(220, 0));
  await idle(500);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
  const n = await lastSeg();
  await select(n.mid);
  check((await hints(page, HINT_SEL)).length === 0, 'S2 the segment drawn with Draw from shows no not-joined hint');
  const j = await hints(page, JOINED_SEL);
  check(j.length === 1, 'S2 it shows the joined hint', JSON.stringify(j));
  await select(far.mid);
  await noHint('S2 the far network still shows no hint', 'Segment');
}

// ------------------------------------------------------------ S3: the distance rule at 50 pt (hint) and 100 pt (no hint)
await resetLevel1();
await seg([A(0, 50), A(200, 50)]);
await select((await lastSeg()).mid);
check((await hints(page, HINT_SEL)).length === 1, 'S3 a network 50 pt from the ring shows the hint');
await resetLevel1();
await seg([A(0, 100), A(200, 100)]);
await select((await lastSeg()).mid);
await noHint('S3 a network 100 pt from the ring shows no hint', 'Segment');

// ------------------------------------------------------------ S4: several segments selected: no hint
await resetLevel1();
await seg([A(-25, 18), A(200, 18)]);
const m1 = await lastSeg();
await seg([A(-25, -60), A(200, -60)]);
const m2 = await lastSeg();
await select(m1.mid);
await page.keyboard.down('Shift');
await clickWorld(page, m2.mid);
await page.keyboard.up('Shift');
await idle(500);
{ const title = await page.locator('.mep-dock-body b').first().innerText().catch(() => ''); check(!/^Segment ·/.test(title) && (await hints(page, HINT_SEL)).length === 0, 'S4 two segments selected (the panel is not the one-segment panel): no hint', title); }
await snap(t, 'two-selected');

// ------------------------------------------------------------ S5: a missing Level 0 summary or no data does not change the hint (the hint reads no flow data)
await resetLevel1();
await seg([A(-25, 18), A(200, 18)]);
await select((await lastSeg()).mid);
check((await hints(page, HINT_SEL)).length === 1, 'S5 the hint shows before any Solve flow (it reads no flow data)');

// ------------------------------------------------------------ S7: a real start click by eye next to the ring at zoom 0.25
await resetLevel1();
await plainSeg(A(-25, 18), A(200, 18));
await centerView(page, 420, 420, 0.25);
{
  const g = await lastSeg();
  await select(g.mid);
  const sc = await page.evaluate(() => window.__mepSketchScene.world.scale.x);
  const h = await hints(page, HINT_SEL);
  check(Math.abs(sc - 0.25) < 0.01 && h.length === 1 && h[0] === HINT, `S7 at zoom ${sc.toFixed(2)} a start click next to the ring gives the hint`, JSON.stringify(h));
  await snap(t, 'unjoined-zoom025');
}

// ------------------------------------------------------------ S8: the start click on the ring centre: the end lies on the ring (0 to 0.5 pt)
const ON_HINT = `This network is not joined to riser ${NAME}. The end of this network lies on the ring. Drag this end a short way away from the ring. The hint then shows how to join it.`;
for (const off of [0, 0.4]) {
  await resetLevel1();
  await plainSeg(A(off, 0), A(200, 0));
  await centerView(page, 420, 420, ZOOM);
  const g = await lastSeg();
  const endFitting = () =>
    page.evaluate((id) => {
      const p = window.__mepSketchScene.exportProject();
      const s = p.segments.find((x) => x.id === id);
      return p.fittings.find((f) => f.id === s.endpointA.fittingId).position;
    }, g.id);
  const fit = await endFitting();
  const d = Math.hypot(fit.x - anchor.x, fit.y - anchor.y);
  await select(g.mid);
  const h = await hints(page, HINT_SEL);
  check(d <= 0.5 && h.length === 1 && h[0] === ON_HINT, `S8 end ${d.toFixed(2)} pt from the ring: the second text (end lies on the ring)`, JSON.stringify([d, h]));
  if (off === 0) await snap(t, 'unjoined-on-ring');
  // the instruction: drag the end a short way away with the Select tool (a real drag)
  await tool(page, 'Select');
  const a = await screenOf(page, fit);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x - 25 * ZOOM, a.y + 14 * ZOOM, { steps: 8 });
  await page.mouse.up();
  await idle(700);
  const moved = await endFitting();
  await select((await lastSeg()).mid);
  const h2 = await hints(page, HINT_SEL);
  check(Math.hypot(moved.x - anchor.x, moved.y - anchor.y) > 0.5 && h2.length === 1 && h2[0] === HINT, 'S8 after the drag the hint shows the first text (the way to join)', JSON.stringify(h2));
  if (off === 0) await snap(t, 'unjoined-after-drag');
  // then the way of the first text joins the riser
  await tool(page, 'Segment');
  await clickWorld(page, moved);
  await clickWorld(page, anchor);
  await idle(1500);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
  check((await rings()).length === 0, 'S8 the two steps join the riser: the ring is gone', JSON.stringify(await rings()));
  await select(await page.evaluate((id) => { const g2 = window.__mepSketchScene.exportProject().segments.find((x) => x.id === id).geometry; return { x: (g2[0].x + g2[g2.length - 1].x) / 2, y: (g2[0].y + g2[g2.length - 1].y) / 2 }; }, g.id));
  const j = await hints(page, JOINED_SEL);
  check((await hints(page, HINT_SEL)).length === 0 && j.length === 1, 'S8 after the join: the joined hint shows, no not-joined hint', JSON.stringify(j));
}
check(t.errors2.length === 0, 'no page error in the main session', t.errors2.slice(0, 3).join(' | '));
await t.finish();
if (globalThis.__uFail) process.exitCode = 1;
