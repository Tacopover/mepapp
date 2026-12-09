// B9-T03 journey G6b: my first click is on the middle of the ring (integer pixel), at several zooms; then I follow the hint. Args: width
import { session, prepare, resetLevel1, sh, dockTab, hintsOf, lastSeg, ringsOf, tool, screenOf, centerView, width, log } from './b9-t03-journey-lib.mjs';

const t = await session();
const { page, idle, check } = t;
const HINT = '[data-testid="props-not-joined-hint"]';
const body = async () => (await page.evaluate(() => document.body.innerText)).split('\n').map((x) => x.trim()).filter(Boolean);
const clickPx = async (p, dx = 0, dy = 0) => {
  const at = await screenOf(page, p);
  await page.mouse.click(Math.round(at.x + dx), Math.round(at.y + dy));
};
const ctx = await prepare(t);
const narrow = width < 900;
for (const z of [0.5, 1, 2, 4]) {
  await resetLevel1(t, ctx, false);
  // a small view shift so the ring centre falls on a fractional pixel, as in real use
  await centerView(page, ctx.anchor.x + (z >= 2 || narrow ? 5 : 60) + 0.37 * z, ctx.H - ctx.anchor.y + 0.21, z);
  await tool(page, 'Segment');
  await clickPx(ctx.anchor);
  await clickPx(ctx.anchor, narrow ? 90 : 150, 0);
  await idle(400);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
  const g = await lastSeg(page);
  const d = Math.hypot(g.a.x - ctx.anchor.x, g.a.y - ctx.anchor.y);
  await clickPx(g.mid);
  await idle(400);
  await dockTab(page, 'Properties');
  const h = await hintsOf(page, HINT);
  const fit = await page.evaluate((id) => { const p = window.__mepSketchScene.exportProject(); const s = p.segments.find((x) => x.id === id); return p.fittings.find((f) => f.id === s.endpointA.fittingId).position; }, g.id);
  const b1 = await body();
  await tool(page, 'Segment');
  await clickPx(fit);
  const rr = (await ringsOf(page))[0];
  if (rr) await clickPx(rr);
  await idle(1200);
  const b2 = await body();
  const added = b2.filter((x) => !b1.includes(x) && !/segments,/.test(x));
  const left = (await ringsOf(page)).length;
  log(`G6b zoom ${z}: start fitting ${d.toFixed(2)} pt from the ring; hint shown ${h.length}; after the hint: text added ${JSON.stringify(added)}; rings left ${left}`);
  await sh(t, `g6b-zoom-${String(z).replace('.', '_')}-after`);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
}
check(t.errors2.length === 0, 'no page error');
await t.finish();
