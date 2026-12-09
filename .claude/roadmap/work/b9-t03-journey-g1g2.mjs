// B9-T03 journey G1, G2, G7, G8 (written from the goals). Args: width [full|plain] [center|off]
// center: the first click of my segment is on the middle of the ring (integer pixel). off: 10 px beside the middle.
import { risersText, session, prepare, resetLevel1, sh, dockTab, dockText, hintsOf, dockTabs, A, lastSeg, ringsOf, solvedOf, selectAt, solveFlow, drawSeg, tool, screenOf, width, full, log } from './b9-t03-journey-lib.mjs';

const mode = process.argv[4] ?? 'off';
const t = await session();
const { page, idle, check } = t;
let steps = 0;
const S = (what) => { steps++; console.log(`STEP ${steps} ${what}`); };
const sfx = mode;
const shm = (name) => sh(t, `${name}-${sfx}`);
const body = async () => (await page.evaluate(() => document.body.innerText)).split('\n').map((x) => x.trim()).filter(Boolean);
const diff = (a, b) => ({ gone: a.filter((x) => !b.includes(x)), added: b.filter((x) => !a.includes(x)) });
const clean = (s) => s.replace(/\n(?:[A-Z][A-Za-z]+(?: [A-Za-z]+)*\n)+/g, ' [list] ');
const clickPx = async (p, dx = 0, dy = 0, mods = []) => {
  const at = await screenOf(page, p);
  const x = Math.round(at.x + dx);
  const y = Math.round(at.y + dy);
  for (const m of mods) await page.keyboard.down(m);
  await page.mouse.click(x, y);
  for (const m of mods) await page.keyboard.up(m);
  return { x, y };
};
const ctx = await prepare(t);
log('H', ctx.H, 'anchor', JSON.stringify(ctx.anchor), 'full', full, 'mode', mode);

// ---------------- G8 first: Level 1 before any drawing (ring hidden when the level is empty)
await resetLevel1(t, ctx);
{
  log('Level 1 at start: rings visible =', (await ringsOf(page)).length);
  log('Level 1 screen text with riser or ring:', JSON.stringify((await body()).filter((x) => /riser|ring/i.test(x))));
  await dockTab(page, 'Properties');
  log('Properties on Level 1 with nothing selected:', (await dockText(page)).slice(0, 300));
  log('dock tabs', JSON.stringify(await dockTabs(page)));
  await shm('g8-level1-start');
  log('Risers tab (Menu, Manage Buildings, Risers) before any drawing:', (await risersText(t, `g8-level1-start-risers-tab-${sfx}`)).slice(0, 900));
}

// ---------------- G1: draw a segment starting at the riser
steps = 0;
await tool(page, 'Segment'); S('click Segment tool');
const ringPt = (await ringsOf(page))[0] ?? ctx.anchor;
if (mode === 'center') await clickPx(ringPt);
else await clickPx(ringPt, -10, 6);
S('click start at the riser');
await clickPx(A(ctx, 200, 18)); S('click end');
await idle(500);
await page.keyboard.press('Escape'); S('Escape');
await tool(page, 'Select'); S('click Select tool');
await shm('g1-after-draw');
log('rings after the draw:', JSON.stringify(await ringsOf(page)));
const s1 = await lastSeg(page);
const dist = Math.hypot(s1.a.x - ctx.anchor.x, s1.a.y - ctx.anchor.y);
log('segment start fitting', JSON.stringify(s1.ea), 'distance to the ring (pt):', dist.toFixed(2));
await clickPx(A(ctx, 80, -300));
await clickPx(s1.mid); S('click the segment');
await idle(500);
await dockTab(page, 'Properties');
log('PANEL after select (unjoined):', clean(await dockText(page)));
await shm('g1-select-segment-unjoined');
const hint1 = await hintsOf(page, '[data-testid="props-not-joined-hint"]');
check(hint1.length === 1, 'G1 the first Properties view explains why (not joined)', JSON.stringify(hint1));
await solveFlow(t); S('Networks tab'); S('Solve flow'); S('Properties tab');
log('solved capacity after Solve flow:', await solvedOf(page));
await shm('g1-after-solve-unjoined');
log('Risers tab, unjoined (3 clicks to open):', (await risersText(t, `g1-risers-tab-unjoined-${sfx}`)).slice(0, 1200));
const unjoinedSteps = steps;

// ---------------- G7 (unjoined): my first fitting, then two segments
await drawSeg(t, [A(ctx, -25, -60), A(ctx, 200, -60)]);
const s2 = await lastSeg(page);
const fitPos = await page.evaluate((id) => {
  const p = window.__mepSketchScene.exportProject();
  const s = p.segments.find((x) => x.id === id);
  return p.fittings.find((f) => f.id === s.endpointA.fittingId)?.position ?? null;
}, s1.id);
await tool(page, 'Select');
await clickPx(fitPos);
await idle(500);
await dockTab(page, 'Properties');
log('G7 PANEL first fitting (unjoined):', clean(await dockText(page)));
await shm('g7-fitting-unjoined');
await clickPx(s1.mid);
await idle(300);
await clickPx(s2.mid, 0, 0, ['Shift']);
await idle(500);
log('G7 PANEL two segments (both unjoined, near the ring):', clean(await dockText(page)));
await shm('g7-two-segments-unjoined');
await clickPx(A(ctx, 80, -300));
await idle(300);

// ---------------- G1 fix: follow the hint (Segment tool, click the end next to the ring, click the ring)
steps = 0;
const before = await body();
await tool(page, 'Segment'); S('Segment tool');
await clickPx(fitPos); S('click the end of the network next to the ring');
await shm('g1-fix-after-end-click');
const ring2 = (await ringsOf(page))[0];
await clickPx(ring2); S('click the ring');
await idle(1200);
await shm('g1-fix-after-ring-click');
const after = await body();
log('screen text change after the ring click:', JSON.stringify(diff(before, after)));
await page.keyboard.press('Escape'); S('Escape');
await tool(page, 'Select'); S('Select tool');
log('rings after the join attempt:', JSON.stringify(await ringsOf(page)));
const proj = await page.evaluate(() => { const p = window.__mepSketchScene.exportProject(); return { fit: p.fittings.length, ms: p.segments.map((s) => [s.id, Math.round(Math.hypot(s.geometry[0].x - s.geometry[s.geometry.length - 1].x, s.geometry[0].y - s.geometry[s.geometry.length - 1].y))]) }; });
log('segments after the attempt (id, length pt)', JSON.stringify(proj));
await clickPx(A(ctx, 80, -300));
await clickPx(s1.mid); S('click the segment');
await idle(500);
await dockTab(page, 'Properties');
log('PANEL after the attempt, before Solve flow:', clean(await dockText(page)));
await shm('g2-after-attempt-before-solve');
await solveFlow(t); S('Networks tab'); S('Solve flow'); S('Properties tab');
const cap = await solvedOf(page);
log('solved capacity after the attempt:', cap);
log('PANEL after Solve flow:', clean(await dockText(page)));
await shm('g2-after-attempt-after-solve');
check(cap === '300', 'G2 capacity 300', String(cap));
const inf = await hintsOf(page, '[data-testid="props-direction-inferred-hint"]');
check(inf.length === 1, 'G2 the screen says the direction is a guess', JSON.stringify(inf));
log('G2 inferred hint:', JSON.stringify(inf));
log('G1 steps: to first read with the hint', unjoinedSteps, ' fix path incl. check:', steps);

// G7 after: first fitting, two segments
await tool(page, 'Select');
await clickPx(fitPos);
await idle(500);
await dockTab(page, 'Properties');
log('G7 PANEL first fitting after the attempt:', clean(await dockText(page)));
await shm('g7-fitting-after');
await clickPx(s1.mid);
await idle(300);
await clickPx(s2.mid, 0, 0, ['Shift']);
await idle(500);
log('G7 PANEL two segments after:', clean(await dockText(page)));
await shm('g7-two-segments-after');
log('Risers tab after:', (await risersText(t, `g2-risers-tab-after-${sfx}`)).slice(0, 1400));
await page.locator('button.mep-rail-btn[title="Undo"]').click();
await idle(1200);
log('rings after Undo:', JSON.stringify(await ringsOf(page)));
check(t.errors2.length === 0, 'no page error', t.errors2.slice(0, 3).join(' | '));
await t.finish();
