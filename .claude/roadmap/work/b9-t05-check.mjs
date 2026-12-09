// B9-T05: a START click of the Segment tool on a free ring joins the riser (F1), a click on the fitting that already is the start
// sends the attach and makes no segment (F2), a right-click on a free ring with a fitting under it opens the ring menu (F3).
// Level 0 is drawn with real clicks (two terminals 100 and 200, joined, one stub, Make riser on its end). Level 1 is drawn with real clicks.
// Setup (PDFs, scale, empty building file, reset of Level 1, a plain fitting on the ring for the old-drawing cases) uses the scene API and the dev hook only.
// Production store (mepapp.realStore only, no devPlatform, no webLike).
// Run: node .claude/roadmap/browser/with-server.mjs .claude/roadmap/work/b9-t05-check.mjs [width]
import { open } from '/root/MepApp/.claude/worktrees/buildings-b8/.claude/roadmap/browser/lib.mjs';
import { openLevels, emptyBuilding, loadBuilding, centerView, worldAt, clickWorld, tool, placeTerminal, setCapacity, projectOf, switchTo, screenOf, RETURN } from './b9-t03-lib.mjs';

const width = Number(process.argv[2] ?? 1600);
const sfx = width === 1600 ? '' : `-${width}`;
const ZOOM = width < 900 ? 0.5 : 1;
const SHOTS = '/root/MepApp/.claude/worktrees/buildings-b8/.claude/roadmap/work/shots-b9/';
const NAME = 'Supply Air riser 1';
const HINT_SEL = '[data-testid="props-not-joined-hint"]';
const JOINED_SEL = '[data-testid="props-segment-riser-hint"]';
const REFUSAL = `${NAME} takes only Supply Air. This segment is Return Air.`;

const t = await open({ width, height: width < 900 ? 900 : 1000, seed: { 'mepapp.realStore': '1' } });
const errors = [];
t.page.on('pageerror', (e) => errors.push(String(e)));
await t.start();
const { page, check, idle } = t;
check((await page.evaluate(() => localStorage.getItem('mepapp.devPlatform'))) === null, 'devPlatform flag is not set');
check((await page.evaluate(() => localStorage.getItem('mepapp.webLike'))) === null, 'webLike flag is not set');

const snap = async (name) => {
  const path = `${SHOTS}B9-T05-${name}${sfx}.png`;
  await page.screenshot({ path });
  console.log(`SHOT ${path}`);
};
async function dockTab(label) {
  await page.locator('.mep-dock-tab-label', { hasText: new RegExp(`^${label}$`) }).click();
  await page.waitForTimeout(350);
}
const hints = async (sel) => (await page.locator(sel).allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());

/** Level 0 with real clicks. Returns the page point of the riser fitting (the ring on the other levels). */
async function drawLevel0() {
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

const { uuids } = await openLevels(t, 2);
await switchTo(t, 'l1.pdf');
const empty1 = await page.evaluate(() => JSON.parse(JSON.stringify(window.__mepSketchScene.exportProject())));
await loadBuilding(t, emptyBuilding(uuids));
const { anchor, stamps } = await drawLevel0();
check(stamps.length === 2 && stamps.map((s) => s.cap).sort().join() === '100,200', 'Level 0: two terminals with capacity 100 and 200', JSON.stringify(stamps));
const marks0 = await page.evaluate(() => [...window.__mepSketchScene.getRiserMarks()].map(([k, v]) => v.name));
check(marks0.length === 1 && marks0[0] === NAME, 'Level 0: Make riser made one riser', JSON.stringify(marks0));
await t.menu('Save');
await t.until(async () => /Saved |Failed/.test(await t.statusText()), 'save l0');
await idle(800);
const BJ = (await page.evaluate(() => window.__mepBuilding.read())).json;
const L0FITTING = 'fitting-2';

const A = (dx, dy) => ({ x: anchor.x + dx, y: anchor.y + dy });
async function resetLevel1() {
  await switchTo(t, 'l1.pdf');
  await page.evaluate((p) => window.__mepSketchScene.loadProjectFromJson(p), empty1);
  await page.evaluate(() => window.__mepSketchScene.setActiveNetworkType({ id: 'supply-air', name: 'Supply Air', discipline: 'ventilation', units: 'CFM', defaultCapacity: 100, color: '#2196f3', lineWidthPt: 2, linePattern: 'solid' }));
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
/** A far network of the riser type: the ring is visible only when a segment of its type is on the page (D-B-63). */
const makeRingVisible = () => seg([A(120, -160), A(240, -160)]);
const rings = () => page.evaluate(() => window.__mepSketchScene.getVisibleRiserAnchors().map((a) => a.anchorPt));
const proj = () =>
  page.evaluate(() => {
    const p = window.__mepSketchScene.exportProject();
    return { segments: p.segments.map((s) => ({ id: s.id, t: s.networkTypeId, a: s.endpointA, b: s.endpointB, g: s.geometry })), fittings: p.fittings.map((f) => ({ id: f.id, at: f.position })) };
  });
const members = async () => JSON.parse((await page.evaluate(() => window.__mepBuilding.read())).json).risers.map((r) => r.members.map((m) => m.levelId).sort().join());
const memberNow = async () => {
  for (let i = 0; i < 20; i++) {
    const m = await members();
    if (m[0] === 'l0,l1') return m;
    await page.waitForTimeout(250);
  }
  return members();
};
const marksNow = () => page.evaluate(() => [...window.__mepSketchScene.getRiserMarks()].map(([id, m]) => ({ id, name: m.name })));
const refusalNow = () => page.evaluate(() => window.__mepSketchScene.riserAnchorRefusal?.text ?? null);
const lastSeg = async () => {
  const p = await proj();
  const x = p.segments[p.segments.length - 1];
  return { id: x.id, mid: { x: (x.g[0].x + x.g[x.g.length - 1].x) / 2, y: (x.g[0].y + x.g[x.g.length - 1].y) / 2 }, a: x.g[0], b: x.g[x.g.length - 1], x };
};
const select = async (p) => {
  await tool(page, 'Select');
  await clickWorld(page, p);
  await idle(500);
  await dockTab('Properties');
};
const solved = () =>
  page.evaluate(() => {
    const row = [...document.querySelectorAll('.mep-field-row')].find((r) => /^solved capacity/i.test(r.querySelector('label')?.textContent?.trim() ?? ''));
    return row?.querySelector('input')?.value ?? null;
  });
async function solveFlow() {
  await dockTab('Networks');
  await page.locator('button.mep-icon-btn', { hasText: /Solve flow/ }).click();
  await idle(700);
  await dockTab('Properties');
  await idle(400);
}
const pict = (a) => {
  if (!a) return 'none';
  const P = { 1: ['up', 'up'], 2: ['none', 'up'], 3: ['up', 'none'], 4: ['down', 'down'], 5: ['none', 'down'], 6: ['down', 'none'], 7: ['down', 'up'], 8: ['up', 'down'] };
  return Object.entries(P).find(([, v]) => v[0] === a.below && v[1] === a.above)?.[0] ?? '?';
};
const markArrows = () =>
  page.evaluate(() => [...window.__mepSketchScene.getRiserMarks()].map(([id, m]) => ({ id, arrows: m.arrows ?? null, inferred: m.arrowsInferred === true })));
const toastCount = (re) => page.getByText(re).count();
/** Puts a plain fitting on the ring and a supply segment from it (an old drawing: the start was never joined). Setup only. */
async function oldDrawing(offset = 0) {
  await page.evaluate(([a, off]) => {
    const s = window.__mepSketchScene;
    const p = s.exportProject();
    p.fittings = [{ id: 'fitting-70', pageIndex: 0, position: { x: a.x + off, y: a.y }, kind: 'junction' }, { id: 'fitting-71', pageIndex: 0, position: { x: a.x + 200, y: a.y + 18 }, kind: 'junction' }];
    p.segments = [{ id: 'segment-70', pageIndex: 0, networkTypeId: 'supply-air', shape: 'round', diameter: 200, endpointA: { kind: 'fitting', fittingId: 'fitting-70' }, endpointB: { kind: 'fitting', fittingId: 'fitting-71' }, geometry: [{ x: a.x + off, y: a.y }, { x: a.x + 200, y: a.y + 18 }] }];
    s.loadProjectFromJson(p);
  }, [anchor, offset]);
  await idle(800);
  await loadBuilding(t, BJ);
  await switchTo(t, 'l1.pdf');
  await centerView(page, 420, 420, ZOOM);
}

// ------------------------------------------------------------ S0 (F4): an empty Level 1: the ring shows while the Segment tool is active with the riser type
await resetLevel1();
{
  await tool(page, 'Select');
  check((await rings()).length === 0, 'S0 empty Level 1, Select tool: the ring stays hidden (D-B-63)', JSON.stringify(await rings()));
  await tool(page, 'Segment');
  await idle(300);
  check((await rings()).length === 1, 'S0 empty Level 1, Segment tool with the riser type: the ring is visible', JSON.stringify(await rings()));
  await snap('empty-level-ring-with-segment-tool');
  await tool(page, 'Select');
  await idle(300);
  check((await rings()).length === 0, 'S0 back to the Select tool: the ring is hidden again', JSON.stringify(await rings()));
  await page.evaluate((r) => window.__mepSketchScene.setActiveNetworkType(r), RETURN);
  await tool(page, 'Segment');
  await idle(300);
  check((await rings()).length === 0, 'S0 empty Level 1, Segment tool with another type: the ring stays hidden', JSON.stringify(await rings()));
  await tool(page, 'Select');
  await page.evaluate(() => window.__mepSketchScene.setActiveNetworkType({ id: 'supply-air', name: 'Supply Air', discipline: 'ventilation', units: 'CFM', defaultCapacity: 100, color: '#2196f3', lineWidthPt: 2, linePattern: 'solid' }));
  await tool(page, 'Segment');
  await idle(300);
  await clickWorld(page, A(3 / ZOOM, -2 / ZOOM));
  await clickWorld(page, A(200, 18));
  await idle(1500);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
  const g = await lastSeg();
  const f = (await proj()).fittings.find((x) => x.id === g.x.a.fittingId);
  check(f && Math.hypot(f.at.x - anchor.x, f.at.y - anchor.y) <= 0.5, 'S0 the first segment on an empty level starts on the ring', JSON.stringify([f, anchor]));
  check((await memberNow())[0] === 'l0,l1', 'S0 the riser has a member on Level 1', JSON.stringify(await members()));
  await select(g.mid);
  await solveFlow();
  check((await solved()) === '300', 'S0 Solve flow shows capacity 300 on the first segment of the empty level', String(await solved()));
}

// ------------------------------------------------------------ S1 (F1): a real start click next to the ring centre joins the riser
await resetLevel1();
await makeRingVisible();
check((await rings()).length === 1, 'S1 the ring is visible once a segment of its type is on the page', JSON.stringify(await rings()));
const before1 = await proj();
await tool(page, 'Segment');
const startAt = await clickWorld(page, A(3 / ZOOM, -2 / ZOOM));
await idle(400);
{
  const p = await proj();
  check(p.fittings.length === before1.fittings.length && p.segments.length === before1.segments.length, 'S1 the first click changes nothing yet (no fitting, no segment)', JSON.stringify([p.fittings.length, p.segments.length]));
  check((await members())[0] === 'l0', 'S1 the first click adds no riser member yet', JSON.stringify(await members()));
}
await clickWorld(page, A(200, 18));
await idle(1500);
await page.keyboard.press('Escape');
await tool(page, 'Select');
const s1 = await lastSeg();
{
  const p = await proj();
  const f = p.fittings.find((x) => x.id === s1.x.a.fittingId);
  const d = f ? Math.hypot(f.at.x - anchor.x, f.at.y - anchor.y) : 999;
  check(d <= 0.5, `S1 the segment starts on the ring (${d.toFixed(2)} pt from the ring centre) though the click was off by 3 screen px`, JSON.stringify([f, anchor, startAt]));
  check((await memberNow())[0] === 'l0,l1', 'S1 the riser has a member on Level 1 (building file)', JSON.stringify(await members()));
  check((await toastCount(/Supply Air riser 1 attached on Level 1/)) > 0, 'S1 the toast says that the riser is attached on Level 1');
  check((await rings()).length === 0, 'S1 the ring is gone after the join', JSON.stringify(await rings()));
  const mk = await marksNow();
  check(mk.length === 1 && mk[0].name === NAME && mk[0].id === s1.x.a.fittingId, 'S1 the start fitting of the new segment is the riser fitting of Level 1', JSON.stringify(mk));
}
await select(s1.mid);
{
  check((await hints(HINT_SEL)).length === 0, 'S1 no not-joined hint');
  const j = await hints(JOINED_SEL);
  check(j.length === 1 && /network of riser Supply Air riser 1/.test(j[0]), 'S1 the joined hint shows', JSON.stringify(j));
  await solveFlow();
  const cap = await solved();
  check(cap === '300', 'S1 Level 1 segment: Solve flow shows capacity 300 (100 + 200 from Level 0)', String(cap));
  const inferred = await hints('[data-testid="props-direction-inferred-hint"]');
  check(inferred.length === 1, 'S1 Level 1 segment: the direction is inferred from the only open end', JSON.stringify(inferred));
  const m1 = await markArrows();
  check(m1.length === 1 && pict(m1[0].arrows) === '6' && m1[0].inferred, 'S1 Level 1 ring: supply "goes down" (6), inferred', JSON.stringify(m1));
  await snap('start-click-joined');
  await switchTo(t, 'l0.pdf');
  await idle(900);
  const m0 = await markArrows();
  check(m0.length === 1 && m0[0].id === L0FITTING && pict(m0[0].arrows) === '5' && m0[0].inferred, 'S1 Level 0 ring: supply "comes down" (5), inferred', JSON.stringify(m0));
  await switchTo(t, 'l1.pdf');
}
// undo of the segment takes the member back (one undo step)
{
  await page.locator('button.mep-rail-btn[title="Undo"]').click();
  await idle(1500);
  const p = await proj();
  check(p.segments.length === before1.segments.length && (await members())[0] === 'l0', 'S1 Undo: the segment and the riser member go together', JSON.stringify([p.segments.length, await members()]));
  check((await rings()).length === 1, 'S1 Undo: the ring is back', JSON.stringify(await rings()));
}

// ------------------------------------------------------------ S2: Escape after the first click leaves nothing
await resetLevel1();
await makeRingVisible();
const before2 = await proj();
await tool(page, 'Segment');
await clickWorld(page, A(2, 1));
await idle(400);
await page.keyboard.press('Escape');
await idle(400);
{
  const p = await proj();
  check(p.fittings.length === before2.fittings.length && p.segments.length === before2.segments.length, 'S2 Escape after the first click: no fitting and no segment', JSON.stringify([p.fittings.length, p.segments.length]));
  check((await members())[0] === 'l0' && (await marksNow()).length === 0, 'S2 Escape: no riser member and no riser mark', JSON.stringify([await members(), await marksNow()]));
  check((await rings()).length === 1, 'S2 Escape: the ring is still visible and free');
  await tool(page, 'Select');
}

// ------------------------------------------------------------ S3: a ring of another network type: the start is refused with the text of the end click
await resetLevel1();
await makeRingVisible();
await page.evaluate((r) => window.__mepSketchScene.setActiveNetworkType(r), RETURN);
await idle(500);
const before3 = await proj();
await tool(page, 'Segment');
await clickWorld(page, A(2, 1));
await idle(500);
const startRefusal = await refusalNow();
{
  const p = await proj();
  check(startRefusal === REFUSAL, 'S3 start click on a ring of another type: the refusal text is shown', JSON.stringify(startRefusal));
  check(p.fittings.length === before3.fittings.length && p.segments.length === before3.segments.length, 'S3 nothing is placed', JSON.stringify([p.fittings.length, p.segments.length]));
  check((await members())[0] === 'l0', 'S3 no join');
  const tip = await page.evaluate(() => {
    const s = window.__mepSketchScene;
    const b = s.riserAnchorTip?.container.getBounds();
    const r = s.app.canvas.getBoundingClientRect();
    const t2 = s.riserAnchorTip;
    const a = s.getVisibleRiserAnchors()[0];
    const g = a ? s.world.toGlobal(a.anchorPt) : null;
    const lb = t2?.container.getLocalBounds();
    return b ? { x: b.x, right: b.x + b.width, top: b.y, canvas: s.app.screen.width, rectLeft: r.left, rectWidth: r.width, textW: t2.text.width, ring: g, pos: { x: t2.container.x, y: t2.container.y }, scale: s.world.scale.x, local: lb ? { x: lb.x, w: lb.width } : null, visible: t2.container.visible } : null;
  });
  console.log('TIP', JSON.stringify(tip));
  check(tip && tip.visible && tip.x >= 48 && tip.right <= tip.canvas && tip.top >= 0, 'S3 the refusal tip lies inside the canvas and clear of the left rail (48 px)', JSON.stringify(tip));
  await snap('refused-start');
  await page.keyboard.press('Escape');
}
{
  // the end click: the same text
  await tool(page, 'Segment');
  await clickWorld(page, A(200, 18));
  await clickWorld(page, A(0, 0));
  await idle(500);
  const endRefusal = await refusalNow();
  check(endRefusal === startRefusal, 'S3 the end click on the same ring shows the same text', JSON.stringify([endRefusal, startRefusal]));
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
}

// ------------------------------------------------------------ S4: a start click far from the ring does not join
await resetLevel1();
await makeRingVisible();
await seg([A(120 / ZOOM, 90 / ZOOM), A(300, 90 / ZOOM)]);
{
  const g = await lastSeg();
  const f = (await proj()).fittings.find((x) => x.id === g.x.a.fittingId);
  check(Math.hypot(f.at.x - anchor.x, f.at.y - anchor.y) > 50 && (await members())[0] === 'l0', 'S4 a start click 120 screen px from the ring does not join', JSON.stringify([f, await members()]));
  check((await rings()).length === 1, 'S4 the ring is still free');
}

// ------------------------------------------------------------ S4b: a start click on the dashed line of the ring (13 screen px from its centre) joins
await resetLevel1();
await makeRingVisible();
await tool(page, 'Segment');
await clickWorld(page, A(0, 13 / ZOOM));
await clickWorld(page, A(200, 18));
await idle(1500);
await page.keyboard.press('Escape');
await tool(page, 'Select');
{
  const g = await lastSeg();
  const f = (await proj()).fittings.find((x) => x.id === g.x.a.fittingId);
  check(f && Math.hypot(f.at.x - anchor.x, f.at.y - anchor.y) <= 0.5 && (await memberNow())[0] === 'l0,l1', 'S4b a start click 13 screen px from the ring centre joins the riser and starts on the ring centre', JSON.stringify([f, await members()]));
}

// ------------------------------------------------------------ S5 (F3): right-click a free ring with a fitting under it: the ring menu
await resetLevel1();
await oldDrawing(0);
check((await rings()).length === 1, 'S5 old drawing: the ring is visible with a plain fitting on it', JSON.stringify(await rings()));
{
  await tool(page, 'Select');
  for (const [label, dx, dy] of [['centre', 0, 0], ['5 screen px off', 5 / ZOOM, 0], ['14 screen px off (away from the segment)', -14 / ZOOM, 0]]) {
    const at = await screenOf(page, A(dx, dy));
    await page.mouse.click(at.x, at.y, { button: 'right' });
    await idle(500);
    const texts = (await page.locator('.mep-draw-from-menu-btn').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());
    check(texts.some((x) => /^Draw from$/.test(x)) && !texts.some((x) => /Make riser|Remove fitting|Delete/.test(x)), `S5 right-click ${label}: the ring menu (Draw from, no Make riser)`, JSON.stringify(texts));
    if (label === 'centre') await snap('ring-menu-on-fitting');
    await page.keyboard.press('Escape');
    await idle(300);
  }
  const at = await screenOf(page, A(0, 0));
  await page.mouse.click(at.x, at.y, { button: 'right' });
  await idle(500);
  await page.getByRole('button', { name: /^\s*Draw from\s*$/ }).first().click();
  await idle(1500);
  check((await memberNow())[0] === 'l0,l1', 'S5 Draw from joins the riser on the plain fitting', JSON.stringify(await members()));
  await clickWorld(page, A(220, -60));
  await idle(500);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
  check((await rings()).length === 0 && (await marksNow()).length === 1 && (await marksNow())[0].id === 'fitting-70', 'S5 the riser mark is the old fitting, the ring is gone', JSON.stringify(await marksNow()));
}

// ------------------------------------------------------------ S6 (F2): a start click on the fitting on the ring, then the ring again: no zero-length segment
await resetLevel1();
await oldDrawing(0);
{
  const before = await proj();
  await tool(page, 'Segment');
  await clickWorld(page, A(0, 0));
  await idle(300);
  await clickWorld(page, A(0, 0));
  await idle(600);
  const mid = await proj();
  check(mid.segments.length === before.segments.length && mid.fittings.length === before.fittings.length, 'S6 a second click on the ring makes no segment and no fitting', JSON.stringify([mid.segments.length, mid.fittings.length]));
  check((await memberNow())[0] === 'l0,l1', 'S6 the second click on the ring joins the riser at once', JSON.stringify(await members()));
  await clickWorld(page, A(220, -60));
  await idle(1500);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
  const p = await proj();
  const added = p.segments.filter((s) => !before.segments.some((b) => b.id === s.id));
  check(added.length === 1 && added[0].a.fittingId === 'fitting-70', 'S6 the next click makes one segment from the old fitting', JSON.stringify(added));
  check(p.segments.every((s) => Math.hypot(s.g[0].x - s.g[s.g.length - 1].x, s.g[0].y - s.g[s.g.length - 1].y) > 1), 'S6 no zero-length segment exists');
  check((await memberNow())[0] === 'l0,l1' && (await marksNow()).some((m) => m.id === 'fitting-70'), 'S6 the old fitting joined the riser', JSON.stringify([await members(), await marksNow()]));
}

// ------------------------------------------------------------ S7: an unjoined end 8 screen px from the ring: Segment tool, click the end, click the ring joins
await resetLevel1();
await oldDrawing(8 / ZOOM);
{
  const before = await proj();
  await tool(page, 'Segment');
  await clickWorld(page, A(8 / ZOOM, 0));
  await clickWorld(page, A(0, 0));
  await idle(1500);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
  const p = await proj();
  const added = p.segments.filter((s) => !before.segments.some((b) => b.id === s.id));
  check(added.length === 1 && added[0].a.fittingId === 'fitting-70', 'S7 the click on the end picks the end (not the ring) and the click on the ring ends the segment there', JSON.stringify(added));
  check((await memberNow())[0] === 'l0,l1' && (await rings()).length === 0, 'S7 the riser joined, the ring is gone', JSON.stringify([await members(), await rings()]));
}

// ------------------------------------------------------------ S8: Draw from, then a click on the same spot makes no zero-length segment
await resetLevel1();
await makeRingVisible();
{
  await tool(page, 'Select');
  const at = await screenOf(page, A(0, 0));
  await page.mouse.click(at.x, at.y, { button: 'right' });
  await idle(500);
  await page.getByRole('button', { name: /^\s*Draw from\s*$/ }).first().click();
  await idle(1500);
  const before = await proj();
  await clickWorld(page, A(0, 0));
  await idle(500);
  const after = await proj();
  check(after.segments.length === before.segments.length, 'S8 a click on the spot of the start makes no segment', JSON.stringify([before.segments.length, after.segments.length]));
  await clickWorld(page, A(220, -60));
  await idle(500);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
  const p = await proj();
  check(p.segments.length === before.segments.length + 1 && p.segments.every((s) => Math.hypot(s.g[0].x - s.g[s.g.length - 1].x, s.g[0].y - s.g[s.g.length - 1].y) > 1), 'S8 the next click makes one normal segment, no zero-length one exists', JSON.stringify(p.segments.length));
}

check(errors.length === 0, 'no page error', errors.slice(0, 3).join(' | '));
await t.finish();
