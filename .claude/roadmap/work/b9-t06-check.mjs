// B9-T06: Redo after Undo of a riser join restores the riser member (start click, end click, Draw from).
// Level 0 is drawn with real clicks (two terminals 100 and 200, joined, one stub, Make riser on its end). Level 1 is drawn with real clicks.
// Undo and Redo are real clicks on the rail buttons. Setup (PDFs, scale, empty building file, reset of Level 1) uses the scene API and the dev hook only.
// Production store (mepapp.realStore only, no devPlatform, no webLike).
// Run: node .claude/roadmap/browser/with-server.mjs .claude/roadmap/work/b9-t06-check.mjs [width]
import { open } from '/root/MepApp/.claude/worktrees/buildings-b8/.claude/roadmap/browser/lib.mjs';
import { openLevels, emptyBuilding, loadBuilding, centerView, worldAt, clickWorld, tool, placeTerminal, setCapacity, projectOf, switchTo, screenOf } from './b9-t03-lib.mjs';

const width = Number(process.argv[2] ?? 1600);
const sfx = width === 1600 ? '' : `-${width}`;
const ZOOM = width < 900 ? 0.5 : 1;
const SHOTS = '/root/MepApp/.claude/worktrees/buildings-b8/.claude/roadmap/work/shots-b9/';
const NAME = 'Supply Air riser 1';
const HINT_SEL = '[data-testid="props-not-joined-hint"]';
const JOINED_SEL = '[data-testid="props-segment-riser-hint"]';

const t = await open({ width, height: width < 900 ? 900 : 1000, seed: { 'mepapp.realStore': '1' } });
const errors = [];
t.page.on('pageerror', (e) => errors.push(String(e)));
await t.start();
const { page, check, idle } = t;
check((await page.evaluate(() => localStorage.getItem('mepapp.devPlatform'))) === null, 'devPlatform flag is not set');
check((await page.evaluate(() => localStorage.getItem('mepapp.webLike'))) === null, 'webLike flag is not set');

const snap = async (name) => {
  const path = `${SHOTS}B9-T06-${name}${sfx}.png`;
  await page.screenshot({ path });
  console.log(`SHOT ${path}`);
};
async function dockTab(label) {
  await page.locator('.mep-dock-tab-label', { hasText: new RegExp(`^${label}$`) }).click();
  await page.waitForTimeout(350);
}
const hints = async (sel) => (await page.locator(sel).allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());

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
check(stamps.length === 2, 'Level 0: two terminals', JSON.stringify(stamps));
const marks0 = await page.evaluate(() => [...window.__mepSketchScene.getRiserMarks()].map(([k, v]) => v.name));
check(marks0.length === 1 && marks0[0] === NAME, 'Level 0: Make riser made one riser', JSON.stringify(marks0));
await t.menu('Save');
await t.until(async () => /Saved |Failed/.test(await t.statusText()), 'save l0');
await idle(800);
const BJ = (await page.evaluate(() => window.__mepBuilding.read())).json;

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
const makeRingVisible = () => seg([A(120, -160), A(240, -160)]);
const rings = () => page.evaluate(() => window.__mepSketchScene.getVisibleRiserAnchors().map((a) => a.anchorPt));
const proj = () =>
  page.evaluate(() => {
    const p = window.__mepSketchScene.exportProject();
    return { segments: p.segments.map((s) => ({ id: s.id, t: s.networkTypeId, a: s.endpointA, b: s.endpointB, g: s.geometry })), fittings: p.fittings.map((f) => ({ id: f.id, at: f.position })) };
  });
const members = async () => JSON.parse((await page.evaluate(() => window.__mepBuilding.read())).json).risers.map((r) => r.members.map((m) => m.levelId).sort().join());
/** Polls the building file until the member list equals `want` (a string such as 'l0,l1'); returns the last list. */
const memberIs = async (want) => {
  let m = await members();
  for (let i = 0; i < 24 && m[0] !== want; i++) {
    await page.waitForTimeout(250);
    m = await members();
  }
  return m;
};
const marksNow = () => page.evaluate(() => [...window.__mepSketchScene.getRiserMarks()].map(([id, m]) => ({ id, name: m.name })));
const lastSeg = async () => {
  const p = await proj();
  const x = p.segments[p.segments.length - 1];
  return { id: x.id, mid: { x: (x.g[0].x + x.g[x.g.length - 1].x) / 2, y: (x.g[0].y + x.g[x.g.length - 1].y) / 2 }, x };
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
const undo = async () => {
  await page.locator('button.mep-rail-btn[title="Undo"]').click();
  await idle(1200);
};
const redo = async () => {
  await page.locator('button.mep-rail-btn[title="Redo"]').click();
  await idle(1200);
};
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);

/** After a Redo of the join: member, mark, ring, hint and capacity are right. `label` names the scenario. */
async function expectJoined(label, g) {
  check((await memberIs('l0,l1'))[0] === 'l0,l1', `${label}: Redo brings the riser member back`, JSON.stringify(await members()));
  const mk = await marksNow();
  check(mk.length === 1 && mk[0].name === NAME, `${label}: Redo brings the riser mark back`, JSON.stringify(mk));
  check((await rings()).length === 0, `${label}: the ring is gone after Redo`, JSON.stringify(await rings()));
  await select(g.mid);
  check((await hints(HINT_SEL)).length === 0, `${label}: no not-joined hint after Redo`, JSON.stringify(await hints(HINT_SEL)));
  const j = await hints(JOINED_SEL);
  check(j.length === 1 && /network of riser Supply Air riser 1/.test(j[0]), `${label}: the joined hint shows after Redo`, JSON.stringify(j));
  await solveFlow();
  check((await solved()) === '300', `${label}: Solve flow shows capacity 300 after Redo`, String(await solved()));
}

// ------------------------------------------------------------ S1: start click join, Undo, Redo, then a second Undo and Redo Redo
await resetLevel1();
await makeRingVisible();
const before1 = await proj();
await tool(page, 'Segment');
await clickWorld(page, A(3 / ZOOM, -2 / ZOOM));
await clickWorld(page, A(200, 18));
await idle(1500);
await page.keyboard.press('Escape');
await tool(page, 'Select');
const s1 = await lastSeg();
check((await memberIs('l0,l1'))[0] === 'l0,l1', 'S1 start click: the riser has a member on Level 1', JSON.stringify(await members()));
await undo();
{
  const p = await proj();
  check(p.segments.length === before1.segments.length && (await members())[0] === 'l0', 'S1 Undo: the segment and the riser member go together', JSON.stringify([p.segments.length, await members()]));
  check((await rings()).length === 1, 'S1 Undo: the ring is back', JSON.stringify(await rings()));
}
await redo();
{
  const p = await proj();
  check(p.segments.length === before1.segments.length + 1, 'S1 Redo: the segment is back', JSON.stringify(p.segments.length));
  await expectJoined('S1', await lastSeg());
  await snap('redo-joined');
}
// two Undo steps back (the join, then the far segment) and two Redo steps forward
await undo();
await undo();
{
  const p = await proj();
  check(p.segments.length === before1.segments.length - 1 && (await members())[0] === 'l0', 'S1 second Undo: both segments gone, the member gone', JSON.stringify([p.segments.length, await members()]));
}
await redo();
await redo();
{
  const p = await proj();
  check(p.segments.length === before1.segments.length + 1, 'S1 Redo Redo: both segments are back', JSON.stringify(p.segments.length));
  check((await memberIs('l0,l1'))[0] === 'l0,l1', 'S1 Redo Redo: the riser member is back', JSON.stringify(await members()));
  check((await marksNow()).length === 1, 'S1 Redo Redo: the riser mark is back', JSON.stringify(await marksNow()));
}
// a second Undo and Redo of the join still works (the record is used once)
await undo();
check((await members())[0] === 'l0', 'S1 Undo again: member gone', JSON.stringify(await members()));
await redo();
check((await memberIs('l0,l1'))[0] === 'l0,l1', 'S1 Redo again: member back', JSON.stringify(await members()));

// ------------------------------------------------------------ S2: end click join, Undo, Redo
await resetLevel1();
await makeRingVisible();
await tool(page, 'Segment');
await clickWorld(page, A(200, 18));
await clickWorld(page, A(3 / ZOOM, -2 / ZOOM));
await idle(1500);
await page.keyboard.press('Escape');
await tool(page, 'Select');
const before2 = await proj();
check((await memberIs('l0,l1'))[0] === 'l0,l1', 'S2 end click: the riser has a member on Level 1', JSON.stringify(await members()));
const s2 = await lastSeg();
await undo();
check((await members())[0] === 'l0' && (await proj()).segments.length === before2.segments.length - 1, 'S2 Undo: the segment and the member go together', JSON.stringify(await members()));
await redo();
await expectJoined('S2', await lastSeg());
check(same((await proj()).segments.map((s) => s.id), before2.segments.map((s) => s.id)), 'S2 Redo: the same segment ids are back', '');
void s2;

// ------------------------------------------------------------ S3: Draw from, segment, Undo Undo, Redo Redo
await resetLevel1();
await makeRingVisible();
{
  await tool(page, 'Select');
  const at = await screenOf(page, A(0, 0));
  await page.mouse.click(at.x, at.y, { button: 'right' });
  await idle(500);
  await page.getByRole('button', { name: /^\s*Draw from\s*$/ }).first().click();
  await idle(1500);
  check((await memberIs('l0,l1'))[0] === 'l0,l1', 'S3 Draw from: the riser has a member on Level 1', JSON.stringify(await members()));
  await clickWorld(page, A(220, -60));
  await idle(500);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
  const joinedSeg = await lastSeg();
  const base = await proj();
  await undo();
  check((await proj()).segments.length === base.segments.length - 1 && (await members())[0] === 'l0,l1', 'S3 first Undo: the segment goes, the riser fitting and the member stay', JSON.stringify(await members()));
  await undo();
  check((await members())[0] === 'l0', 'S3 second Undo: the riser fitting goes and the member goes', JSON.stringify(await members()));
  await redo();
  check((await memberIs('l0,l1'))[0] === 'l0,l1', 'S3 first Redo: the riser fitting is back and the member is back', JSON.stringify(await members()));
  check((await marksNow()).length === 1, 'S3 first Redo: the riser mark is back', JSON.stringify(await marksNow()));
  await redo();
  check((await proj()).segments.length === base.segments.length, 'S3 second Redo: the segment is back', JSON.stringify((await proj()).segments.length));
  await expectJoined('S3', await lastSeg());
  void joinedSeg;
}

check(errors.length === 0, 'no page error', errors.slice(0, 3).join(' | '));
await t.finish();
