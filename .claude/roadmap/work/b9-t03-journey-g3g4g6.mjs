// B9-T03 journey G3, G4, G6, G8 (Draw from, a second network far away, zoom, empty level, refused Draw from). Args: width [full|plain]
import { session, prepare, resetLevel1, sh, dockTab, dockText, hintsOf, A, lastSeg, ringsOf, solvedOf, solveFlow, tool, screenOf, centerView, width, full, log } from './b9-t03-journey-lib.mjs';

const t = await session();
const { page, idle, check } = t;
let steps = 0;
const S = (what) => { steps++; console.log(`STEP ${steps} ${what}`); };
const HINT = '[data-testid="props-not-joined-hint"]';
const body = async () => (await page.evaluate(() => document.body.innerText)).split('\n').map((x) => x.trim()).filter(Boolean);
const diff = (a, b) => ({ gone: a.filter((x) => !b.includes(x)), added: b.filter((x) => !a.includes(x)) });
const clean = (s) => s.replace(/\n(?:[A-Z][A-Za-z]+(?: [A-Za-z]+)*\n)+/g, ' [list] ');
const clickPx = async (p, dx = 0, dy = 0) => {
  const at = await screenOf(page, p);
  const x = Math.round(at.x + dx);
  const y = Math.round(at.y + dy);
  await page.mouse.click(x, y);
  return { x, y };
};
const ctx = await prepare(t);
log('H', ctx.H, 'anchor', JSON.stringify(ctx.anchor), 'full', full);
const lookAt = (z) => centerView(page, ctx.anchor.x + (z >= 2 ? 5 : 60), ctx.H - ctx.anchor.y, z);
const empty = () => clickPx(A(ctx, 60, -450));

// ---------------- G8: empty Level 1, where is the riser? (ring hidden)
await resetLevel1(t, ctx);
await lookAt(width < 900 ? 0.5 : 1);
{
  log('G8 Level 1 start: rings visible with the Select tool =', (await ringsOf(page)).length);
  const at = await screenOf(page, ctx.anchor);
  await page.mouse.click(at.x, at.y, { button: 'right' });
  await idle(500);
  const menuText = await page.locator('.mep-context-menu, [role="menu"]').allInnerTexts().catch(() => []);
  log('G8 right-click where the riser is (no ring on screen): menu =', JSON.stringify(menuText));
  await sh(t, 'g8-empty-level-rightclick-riser-place');
  await page.keyboard.press('Escape');
  await tool(page, 'Segment');
  log('G8 Segment tool active: rings visible =', (await ringsOf(page)).length);
  await sh(t, 'g8-empty-level-segment-tool');
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
}

// ---------------- G4 + G3: a second network of the same type, far from the ring; then Draw from
await resetLevel1(t, ctx);
await lookAt(width < 900 ? 0.5 : 1);
steps = 0;
const narrow = width < 900;
const farA = A(ctx, narrow ? 100 : 200, -250);
const farB = A(ctx, narrow ? 250 : 420, -250);
await tool(page, 'Segment'); S('Segment tool');
await clickPx(farA); S('start of the far network');
await clickPx(farB); S('end of the far network');
await page.keyboard.press('Escape'); S('Escape');
await tool(page, 'Select'); S('Select tool');
log('G4 rings visible after the far segment:', JSON.stringify(await ringsOf(page)));
const far = await lastSeg(page);
await clickPx(far.mid); S('click the far segment');
await idle(500);
await dockTab(page, 'Properties');
log('G4 PANEL far network:', clean(await dockText(page)));
check((await hintsOf(page, HINT)).length === 0, 'G4 the far network shows no not-joined hint');
await sh(t, 'g4-far-network-selected');
// Draw from
steps = 0;
const ringAt = (await ringsOf(page))[0];
const rp = await screenOf(page, ringAt);
await page.mouse.click(rp.x, rp.y, { button: 'right' }); S('right-click the ring');
await idle(500);
const menuTxt = await page.locator('.mep-context-menu, [role="menu"]').allInnerTexts().catch(() => []);
log('G3 ring menu:', JSON.stringify(menuTxt));
await sh(t, 'g3-ring-menu');
const before = await body();
await page.getByRole('button', { name: /^\s*Draw from\s*$/ }).first().click(); S('Draw from');
await idle(1500);
log('G3 hint count right after Draw from:', (await hintsOf(page, HINT)).length, ' screen change:', JSON.stringify(diff(before, await body())));
await sh(t, 'g3-after-draw-from');
await clickPx(A(ctx, 220, 0)); S('click the end of the new segment');
await idle(500);
await page.keyboard.press('Escape'); S('Escape');
await tool(page, 'Select'); S('Select tool');
const nseg = await lastSeg(page);
await clickPx(nseg.mid); S('click the new segment');
await idle(500);
await dockTab(page, 'Properties');
log('G3 PANEL new segment:', clean(await dockText(page)));
check((await hintsOf(page, HINT)).length === 0, 'G3 the Draw from segment never shows the not-joined hint');
await sh(t, 'g3-new-segment-selected');
await solveFlow(t); S('Networks tab'); S('Solve flow'); S('Properties tab');
log('G3 solved capacity after Draw from:', await solvedOf(page), ' steps', steps);
log('G3 PANEL after Solve flow:', clean(await dockText(page)));
await sh(t, 'g3-after-solve');
await empty();
await clickPx(far.mid);
await idle(400);
log('G4 PANEL far network after the join of the other:', clean(await dockText(page)));
check((await hintsOf(page, HINT)).length === 0, 'G4 the far network still shows no hint after the join');
// Draw from the ring again: the ring is gone
log('G3 rings after Draw from:', JSON.stringify(await ringsOf(page)));

// ---------------- G8: Draw from refused (page scale differs from Level 0)
await resetLevel1(t, ctx);
await lookAt(width < 900 ? 0.5 : 1);
await tool(page, 'Segment');
await clickPx(farA);
await clickPx(farB);
await page.keyboard.press('Escape');
await tool(page, 'Select');
await page.evaluate(() => window.__mepSketchScene.setCalibration({ pageUnitsPerRealUnit: 0.02 }));
await idle(600);
{
  const rr = await ringsOf(page);
  log('G8 scale changed on Level 1: rings visible =', rr.length);
  if (rr.length) {
    const p = await screenOf(page, rr[0]);
    await page.mouse.click(p.x, p.y, { button: 'right' });
    await idle(500);
    const b0 = await body();
    await page.getByRole('button', { name: /^\s*Draw from\s*$/ }).first().click();
    await idle(1500);
    log('G8 Draw from with another page scale: screen change:', JSON.stringify(diff(b0, await body())));
    await sh(t, 'g8-draw-from-refused-scale');
  }
}
await page.evaluate(() => window.__mepSketchScene.setCalibration({ pageUnitsPerRealUnit: 0.01 }));

// ---------------- G6: zoom far out and far in
for (const z of [0.1, 0.25, 1, 4]) {
  await resetLevel1(t, ctx, false);
  await lookAt(z);
  await tool(page, 'Segment');
  // my first click is by eye inside the dashed ring (the ring does not show yet on an empty level, so I click where Level 0 has the riser)
  const startPx = await clickPx(ctx.anchor, 4, 4);
  await clickPx(ctx.anchor, 4 + (narrow ? 90 : 150), 4);
  await idle(400);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
  const g = await lastSeg(page);
  const dist = Math.hypot(g.a.x - ctx.anchor.x, g.a.y - ctx.anchor.y);
  await clickPx(g.mid);
  await idle(500);
  await dockTab(page, 'Properties');
  const h = await hintsOf(page, HINT);
  log(`G6 zoom ${z}: start fitting ${dist.toFixed(1)} pt from the ring; hint count ${h.length}`);
  await sh(t, `g6-zoom-${String(z).replace('.', '_')}-selected`);
  // follow the hint
  const b1 = await body();
  const fit = await page.evaluate((id) => { const p = window.__mepSketchScene.exportProject(); const s = p.segments.find((x) => x.id === id); return p.fittings.find((f) => f.id === s.endpointA.fittingId).position; }, g.id);
  await tool(page, 'Segment');
  await clickPx(fit);
  const rr = (await ringsOf(page))[0];
  if (rr) await clickPx(rr);
  await idle(1200);
  const d = diff(b1, await body());
  log(`G6 zoom ${z}: after following the hint, screen change:`, JSON.stringify(d.added.filter((x) => !/segments,/.test(x))), 'rings left', (await ringsOf(page)).length);
  await sh(t, `g6-zoom-${String(z).replace('.', '_')}-after-join`);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
}
// zoom while the segment stays selected
await resetLevel1(t, ctx, false);
await lookAt(1);
await tool(page, 'Segment');
await clickPx(ctx.anchor, 6, 4);
await clickPx(ctx.anchor, narrow ? 90 : 160, 4);
await page.keyboard.press('Escape');
await tool(page, 'Select');
{
  const g = await lastSeg(page);
  await clickPx(g.mid);
  await idle(400);
  await dockTab(page, 'Properties');
  for (const z of [0.1, 0.25, 4, 1]) {
    await page.evaluate((zz) => { const s = window.__mepSketchScene; s.world.scale.set(zz); s.zoomBy(1); }, z);
    await idle(400);
    log(`G6 zoom ${z} with the segment selected: hint count`, (await hintsOf(page, HINT)).length);
  }
  await sh(t, 'g6-zoom-back-selected');
}
check(t.errors2.length === 0, 'no page error', t.errors2.slice(0, 3).join(' | '));
await t.finish();
