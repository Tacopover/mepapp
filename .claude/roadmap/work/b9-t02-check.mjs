// B9-T02: the screens show a direction that comes from the only open end as "inferred".
// The scenario of the user: Level 0 with two terminals on joined segments and the riser fitting on the stub; Level 1 with one segment from the riser fitting.
// Two risers: R1 supply air (solid), R2 return air (dashed). Production store (mepapp.realStore only, no devPlatform, no webLike).
// Setup (PDFs, projects, building file) uses the scene API and the dev hook only. Real DOM: the switcher, select the segment on the canvas,
// the Networks tab and Solve flow, Manage Buildings, tab Risers, Set by hand, the Source level list, Use the flow solve.
// Run: node .claude/roadmap/browser/with-server.mjs .claude/roadmap/work/b9-t02-check.mjs [width]
import { open } from '/root/MepApp/.claude/worktrees/buildings-b8/.claude/roadmap/browser/lib.mjs';
import { setup, buildingJson, loadBuilding, applyLevel, switchTo, focusRings, waitMarks, screenOf, SUPPLY, RETURN, USER_SPECS, SHOTS } from './b9-t02-lib.mjs';

const width = Number(process.argv[2] ?? 1600);
const sfx = width === 1600 ? '' : `-${width}`;
const t = await open({ width, height: width < 900 ? 900 : 1000, seed: { 'mepapp.realStore': '1' } });
const { page, check, idle, menu } = t;
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await t.start();
check((await page.evaluate(() => localStorage.getItem('mepapp.devPlatform'))) === null, 'devPlatform flag is not set');
check((await page.evaluate(() => localStorage.getItem('mepapp.webLike'))) === null, 'webLike flag is not set');

const dlg = page.locator('.mep-modal');
const snap = async (name, locator) => {
  const path = `${SHOTS}B9-T02-${name}${sfx}.png`;
  await (locator ?? page).screenshot({ path });
  console.log(`SHOT ${path}`);
};
const TYPES = [SUPPLY, RETURN];
const { uuids, anchors } = await setup(t, USER_SPECS, TYPES);
const baseBuilding = buildingJson(uuids, anchors, TYPES);

const marks = () =>
  page.evaluate(() => Object.fromEntries([...window.__mepSketchScene.getRiserMarks()].map(([id, m]) => [id, { arrows: m.arrows ?? null, inferred: m.arrowsInferred === true }])));
const pict = (a) => {
  if (!a) return 'none';
  const P = { 1: ['up', 'up'], 2: ['none', 'up'], 3: ['up', 'none'], 4: ['down', 'down'], 5: ['none', 'down'], 6: ['down', 'none'], 7: ['down', 'up'], 8: ['up', 'down'] };
  return Object.entries(P).find(([, v]) => v[0] === a.below && v[1] === a.above)?.[0] ?? '?';
};
/** Polls until every mark in `expected` ({ fittingId: [pictogram, inferred] }) matches. */
async function waitState(expected, ms = 5000) {
  const end = Date.now() + ms;
  let got = {};
  while (Date.now() < end) {
    const m = await marks();
    got = Object.fromEntries(Object.keys(expected).map((k) => [k, [pict(m[k]?.arrows), m[k]?.inferred ?? false]]));
    if (Object.entries(expected).every(([k, v]) => got[k][0] === v[0] && got[k][1] === v[1])) return { ok: true, got };
    await page.waitForTimeout(150);
  }
  return { ok: false, got };
}
async function openRisers() {
  await menu('Manage Buildings…');
  await dlg.waitFor({ state: 'visible', timeout: 8000 });
  await idle(500);
  await dlg.getByRole('tab', { name: /^Risers/ }).click();
  await idle(900);
}
async function closeDialog() {
  await page.keyboard.press('Escape');
  await idle(500);
}
async function pickLane(id) {
  await dlg.locator(`[data-riser-id="${id}"] .mep-rd-lane-label`).click();
  await idle(400);
}
const boxText = async () => (await dlg.locator('[data-testid="riser-flow-text"]').innerText()).trim();
const notes = async () => (await dlg.locator('[data-testid="riser-flow-note"]').allInnerTexts()).map((x) => x.trim());
const mainLine = async () => (await dlg.locator('[data-testid="riser-capacity-main"]').innerText()).trim();
const laneAria = (id) => dlg.locator(`[data-riser-id="${id}"]`).getAttribute('aria-label');
const heads = () =>
  dlg.locator('[data-testid="riser-span-arrow"]').evaluateAll((els) =>
    els.map((e) => ({
      lane: e.closest('[data-riser-id]')?.getAttribute('data-riser-id'),
      dir: e.getAttribute('data-direction'),
      inferred: e.getAttribute('data-inferred'),
      title: e.querySelector('title')?.textContent ?? null,
      fill: getComputedStyle(e).fill,
      stroke: getComputedStyle(e).stroke,
    })),
  );
const NOTE1 = 'Check the direction. A dead end or an unfinished network also has one open end. The arrows with an empty head show this guess.';
const NOTE_HIDDEN = 'To confirm or change it, click Set by hand and choose a source level.';
const NOTE_SHOWN = 'To confirm or change it, choose a level in the list "Source level".';

// ------------------------------------------------------------ S1: the scenario of the user (K = 1)
await loadBuilding(t, baseBuilding);
for (const i of [0, 1]) await applyLevel(t, i, USER_SPECS[i], TYPES);
{
  await switchTo(t, 'l1.pdf');
  const r1 = await waitState({ rf: ['6', true], rf2: ['3', true] });
  check(r1.ok, 'S1 Level 1: supply ring "goes down" (6) and return ring "comes up" (3), both inferred', JSON.stringify(r1.got));
  await snap('canvas-level1-inferred');
  await switchTo(t, 'l0.pdf');
  const r0 = await waitState({ rf: ['5', true], rf2: ['2', true] });
  check(r0.ok, 'S1 Level 0: supply ring "comes down" (5) and return ring "goes up" (2), both inferred', JSON.stringify(r0.got));
  await snap('canvas-level0-inferred');
}
// the ring on Level 1: Properties row "Arrows" says Inferred (not "From the flow solve")
{
  await switchTo(t, 'l1.pdf');
  await page.locator('button.mep-rail-btn[title="Select"]').click();
  await idle(100);
  const H = await page.evaluate(() => window.__mepSketchScene.getDisplayedPageSize().heightPt);
  const at = await screenOf(page, { x: 300, y: H - 300 });
  await page.mouse.click(at.x, at.y);
  await idle(500);
  const rows = await page.evaluate(() => [...document.querySelectorAll('.mep-field-row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()));
  check(rows.some((r) => /^Arrows\s*Inferred$/.test(r)), 'S1 ring Properties: the row Arrows says Inferred', JSON.stringify(rows.filter((r) => /arrows|main level/i.test(r))));
  check(rows.some((r) => /^Main level\s*Level 1 \(inferred\)$/i.test(r)), 'S1 ring Properties: the row Main level says Level 1 (inferred)', JSON.stringify(rows.filter((r) => /main level/i.test(r))));
  await page.keyboard.press('Escape');
  await idle(300);
}
// the segment on Level 1, select, Networks tab, Solve flow, Properties
async function solveOn(levelFile, segId) {
  await switchTo(t, levelFile);
  await page.locator('button.mep-rail-btn[title="Select"]').click();
  await idle(100);
  const mid = await page.evaluate((id) => {
    const s = window.__mepSketchScene.exportProject().segments.find((x) => x.id === id);
    const a = s.geometry[0];
    const b = s.geometry[s.geometry.length - 1];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }, segId);
  const at = await screenOf(page, mid);
  await page.mouse.click(at.x, at.y);
  await idle(400);
  const hintBefore = await page.locator('[data-testid="props-direction-inferred-hint"]').count();
  await page.locator('.mep-dock-tab-label', { hasText: /^Networks$/ }).click();
  await idle(300);
  await page.locator('button.mep-icon-btn', { hasText: /Solve flow/ }).click();
  await idle(500);
  await page.locator('.mep-dock-tab-label', { hasText: /^Properties$/ }).click();
  await idle(400);
  const solved = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.mep-field-row')].find((r) => /^solved capacity/i.test(r.querySelector('label')?.textContent?.trim() ?? ''));
    return row?.querySelector('input')?.value ?? null;
  });
  const hint = (await page.locator('[data-testid="props-direction-inferred-hint"]').allInnerTexts()).map((x) => x.trim());
  const results = await page.evaluate(() => window.__mepSketchScene.getFlowResult().map((r) => ({ inferred: r.directionInferred === true, dir: r.segmentDirection, cap: r.segmentCapacity })));
  const heads = await page.evaluate(() => {
    const layer = window.__mepSketchScene.doc.flowLabelLayer;
    const gs = layer.children.filter((c) => !('text' in c));
    return { total: gs.length, filled: gs.filter((g) => g.context?.instructions?.some((i) => i.action === 'fill')).length };
  });
  return { solved, hint, hintBefore, results, heads };
}
{
  const a = await solveOn('l1.pdf', 's1');
  check(a.solved === '300', 'S1 Level 1 supply segment: Solve flow shows capacity 300', String(a.solved));
  const mine = a.results.find((r) => 's1' in r.cap);
  check(a.heads.total === 1 && a.heads.filled === 1, 'S1 the overlay holds one graphic and it has a fill (the closed empty triangle, not the open V)', JSON.stringify(a.heads));
  check(mine?.inferred === true && mine.dir.s1 === 'AtoB', 'S1 the result is inferred and the structural direction runs toward the open end (rf to j)', JSON.stringify(mine?.dir));
  check(a.hintBefore === 0, 'S1 before Solve flow the segment has no inferred hint (no arrowhead is shown yet)', String(a.hintBefore));
  check(a.hint.length === 1 && a.hint[0] === 'Inferred from the only open end. Check the direction in Manage Buildings, tab Risers.', 'S1 Properties of the segment shows the inferred hint', JSON.stringify(a.hint));
  await snap('segment-level1-solved');
  const b = await solveOn('l1.pdf', 's12');
  check(b.solved === '300' && b.hint.length === 1, 'S1 Level 1 return segment: capacity 300 and the inferred hint', JSON.stringify([b.solved, b.hint]));
  const c = await solveOn('l0.pdf', 's1');
  check(c.solved === '300' && c.hint.length === 1, 'S1 Level 0 supply stub segment: capacity 300 and the inferred hint', JSON.stringify([c.solved, c.hint]));
  await snap('segment-level0-solved');
}
await page.keyboard.press('Escape');
await idle(300);

// ------------------------------------------------------------ S2: the Risers tab (box, capacity, diagram, legend)
await openRisers();
{
  await pickLane('r1');
  check((await boxText()) === 'Away from Level 1 · inferred from the only open end', 'S2 R1 box line 1 (supply)', await boxText());
  const n = await notes();
  check(n.length === 2 && n[0] === NOTE1 && n[1] === NOTE_HIDDEN, 'S2 R1 notes (selects hidden)', JSON.stringify(n));
  check((await mainLine()) === 'Main level: Level 1 (inferred)', 'S2 R1 capacity: Main level: Level 1 (inferred)', await mainLine());
  check((await laneAria('r1')).endsWith(', flow away from Level 1, inferred'), 'S2 R1 lane label tail', await laneAria('r1'));
  const h = await heads();
  check(h.length === 2 && h.every((x) => x.inferred === 'true'), 'S2 the diagram has 2 heads for R1 and each has data-inferred', JSON.stringify(h.filter((x) => x.lane === 'r1')));
  check(h.filter((x) => x.lane === 'r1').every((x) => /\(inferred\)$/.test(x.title ?? '')), 'S2 R1 head titles end with (inferred)', JSON.stringify(h.map((x) => x.title)));
  check(h.filter((x) => x.lane === 'r1').every((x) => x.fill !== 'rgb(33, 150, 243)' && x.stroke === 'rgb(33, 150, 243)'), 'S2 the inferred head is empty: its fill is not the lane color and its outline is', JSON.stringify(h.filter((x) => x.lane === 'r1').map((x) => [x.fill, x.stroke])));
  check((await dlg.locator('[data-testid="riser-legend-inferred"]').innerText()).trim() === 'inferred flow', 'S2 the legend has the row "inferred flow"');
  await snap('risers-tab-inferred', dlg);
  await pickLane('r2');
  check((await boxText()) === 'Toward Level 1 · inferred from the only open end', 'S2 R2 box line 1 (return) has the same words, other sense', await boxText());
  check((await laneAria('r2')).endsWith(', flow toward Level 1, inferred'), 'S2 R2 lane label tail', await laneAria('r2'));
}
await closeDialog();

// ------------------------------------------------------------ S3: a hand-set main level wins and shows no inferred mark; the way back
await openRisers();
{
  await pickLane('r1');
  await dlg.locator('[data-testid="riser-set-by-hand"]').first().click();
  await idle(500);
  const n0 = await notes();
  check(n0.includes(NOTE_SHOWN), 'S3 with the lists shown the note names the list "Source level"', JSON.stringify(n0));
  const opts = await dlg.locator('[data-testid="riser-source-select"] option').allInnerTexts();
  check(JSON.stringify(opts.map((x) => x.trim())) === JSON.stringify(['From the flow solve', 'Level 1', 'Level 0']), 'S3 the list keeps "From the flow solve" and offers only member levels', JSON.stringify(opts));
  await dlg.locator('[data-testid="riser-source-select"]').selectOption({ label: 'Level 0' });
  await idle(1300);
  check((await boxText()) === 'Away from Level 0 · Set by hand', 'S3 hand-set level 0: box says Set by hand', await boxText());
  check((await notes()).every((x) => x !== NOTE1), 'S3 no inferred note after the hand-set level', JSON.stringify(await notes()));
  check((await mainLine()) === 'Main level: Level 0', 'S3 Main level has no inferred mark', await mainLine());
  const h = await heads();
  check(h.filter((x) => x.lane === 'r1').every((x) => x.inferred === null), 'S3 R1 heads are filled (no data-inferred)', JSON.stringify(h.filter((x) => x.lane === 'r1')));
  await snap('risers-tab-handset', dlg);
  await closeDialog();
  const m = await waitState({ rf: ['2', false], rf2: ['2', true] });
  check(m.ok, 'S3 on the canvas the hand-set riser has filled arrows, the other riser stays inferred', JSON.stringify(m.got));
  await openRisers();
  await pickLane('r1');
  await dlg.locator('[data-testid="riser-use-solve"]').click();
  await idle(1300);
  check((await boxText()) === 'Away from Level 1 · inferred from the only open end', 'S3 Use the flow solve: the inferred text is back', await boxText());
}
await closeDialog();

// ------------------------------------------------------------ S4: K = 2 (a second open end on Level 0): no arrows and the reason
await applyLevel(t, 0, { terminals: [100, 200], openEnd: true }, TYPES);
await openRisers();
{
  await pickLane('r1');
  await idle(800);
  check((await boxText()) === 'No arrows yet: more than one open end and no source level.', 'S4 K = 2: the box says why there is no arrow', await boxText());
  check((await notes())[0] === 'A network with one open end gets an arrow, marked inferred. With more than one open end the app cannot guess.', 'S4 K = 2: the note', JSON.stringify(await notes()));
  check((await heads()).length === 0, 'S4 K = 2: no head in the diagram');
  const hints4 = (await dlg.locator('[data-testid="riser-capacity-hint"]').allInnerTexts()).map((x) => x.trim());
  check(hints4[0] === 'No source level yet: the network has more than one open end. Each span shows the largest flow for any source position.', 'S4 K = 2: the capacity block names the reason in its first hint (above the fold)', JSON.stringify(hints4[0]));
  check((await dlg.locator('[data-testid="riser-legend-inferred"]').count()) === 0, 'S4 K = 2: no inferred row in the legend');
  await snap('risers-tab-two-open-ends', dlg);
}
await closeDialog();
{
  const m = await waitState({ rf: ['none', false], rf2: ['none', false] });
  check(m.ok, 'S4 K = 2: no ring arrow on the canvas', JSON.stringify(m.got));
}
// back to K = 1
await applyLevel(t, 0, USER_SPECS[0], TYPES);
{
  const m = await waitState({ rf: ['5', true], rf2: ['2', true] });
  check(m.ok, 'S4 back to one open end: the inferred arrows come back', JSON.stringify(m.got));
}

// ------------------------------------------------------------ S5: equipment wins: no inferred mark
await applyLevel(t, 0, { terminals: [100, 200], equipment: true }, TYPES);
await openRisers();
{
  await pickLane('r1');
  await idle(800);
  check((await boxText()) === 'Away from Level 0 · from the flow solve', 'S5 equipment on Level 0: the old text, no inferred word', await boxText());
  check((await notes()).length === 0, 'S5 no inferred note', JSON.stringify(await notes()));
  check((await mainLine()) === 'Main level: Level 0', 'S5 Main level has no mark', await mainLine());
  const h = await heads();
  check(h.length >= 1 && h.every((x) => x.inferred === null), 'S5 filled heads', JSON.stringify(h));
  check((await dlg.locator('[data-testid="riser-legend-inferred"]').count()) === 0, 'S5 no inferred row in the legend');
  await snap('risers-tab-equipment', dlg);
}
await closeDialog();
{
  const m = await waitState({ rf: ['2', false] });
  check(m.ok, 'S5 canvas: filled arrows (equipment), not inferred', JSON.stringify(m.got));
  const e = await solveOn('l0.pdf', 's1');
  const er = e.results.find((r) => 's1' in r.cap);
  check(er?.inferred === false && e.hint.length === 0, 'S5 equipment: the segment result is not inferred and Properties has no inferred hint', JSON.stringify([er?.inferred, e.hint]));
  check(e.heads.total === 1 && e.heads.filled === 0, 'S5 equipment: the overlay holds the open V (one graphic, no fill)', JSON.stringify(e.heads));
  await page.keyboard.press('Escape');
  await idle(300);
}
await applyLevel(t, 0, USER_SPECS[0], TYPES);

// ------------------------------------------------------------ S6: a ring with a pair set by hand stays filled in an inferred group
{
  const members = [0, 1].map((i) => ({ levelId: `l${i}`, sheetId: `s${i}`, pageIndex: 0, fittingId: 'rf', ...(i === 0 ? { arrows: { below: 'none', above: 'up' } } : {}) }));
  await loadBuilding(t, buildingJson(uuids, anchors, TYPES, { r1: { members } }));
  await switchTo(t, 'l0.pdf');
  const m = await waitState({ rf: ['2', false], rf2: ['2', true] });
  check(m.ok, 'S6 a ring with a pair set by hand is filled (not inferred); the same riser on Level 1 stays inferred', JSON.stringify(m.got));
  await switchTo(t, 'l1.pdf');
  const m1 = await waitState({ rf: ['6', true] });
  check(m1.ok, 'S6 Level 1 ring of the same riser stays inferred', JSON.stringify(m1.got));
  await loadBuilding(t, baseBuilding);
}

// ------------------------------------------------------------ S7: zoom 0.25, 1 and 4 (screenshots of the ring with the empty head)
await switchTo(t, 'l1.pdf');
for (const z of [0.25, 1, 4]) {
  await page.evaluate((z) => {
    const s = window.__mepSketchScene;
    const H = s.getDisplayedPageSize().heightPt;
    const r = s.app.canvas.getBoundingClientRect();
    const w = { x: 300, y: H - 300 };
    s.world.scale.set(z);
    s.world.x = r.width / 2 - w.x * z;
    s.world.y = r.height / 2 - w.y * z;
    s.zoomBy(1);
  }, z);
  await idle(600);
  await snap(`zoom-${String(z).replace('.', '_')}`);
}
await focusRings(page);

check(errors.length === 0, 'no page error', errors.slice(0, 3).join(' | '));
t.finish();
