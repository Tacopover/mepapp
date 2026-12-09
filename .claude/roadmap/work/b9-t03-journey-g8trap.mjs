// B9-T03 journey G8 trap: the hint did not work (start click on the middle of the ring). What can I do next? Args: width
import { session, prepare, resetLevel1, sh, dockTab, dockText, hintsOf, lastSeg, ringsOf, tool, screenOf, centerView, solveFlow, solvedOf, A, width, log } from './b9-t03-journey-lib.mjs';

const t = await session();
const { page, idle, check } = t;
const HINT = '[data-testid="props-not-joined-hint"]';
const body = async () => (await page.evaluate(() => document.body.innerText)).split('\n').map((x) => x.trim()).filter(Boolean);
const clean = (s) => s.replace(/\n(?:[A-Z][A-Za-z]+(?: [A-Za-z]+)*\n)+/g, ' [list] ');
const clickPx = async (p, dx = 0, dy = 0) => {
  const at = await screenOf(page, p);
  await page.mouse.click(Math.round(at.x + dx), Math.round(at.y + dy));
};
const ctx = await prepare(t);
await resetLevel1(t, ctx, false);
await centerView(page, ctx.anchor.x + 60 + 0.37, ctx.H - ctx.anchor.y + 0.21, 1);
await tool(page, 'Segment');
await clickPx(ctx.anchor);
await clickPx(ctx.anchor, 150, 0);
await page.keyboard.press('Escape');
await tool(page, 'Select');
const g = await lastSeg(page);
const fit = await page.evaluate((id) => { const p = window.__mepSketchScene.exportProject(); const s = p.segments.find((x) => x.id === id); return p.fittings.find((f) => f.id === s.endpointA.fittingId).position; }, g.id);
await tool(page, 'Segment');
await clickPx(fit);
await clickPx((await ringsOf(page))[0]);
await idle(800);
await page.keyboard.press('Escape');
await tool(page, 'Select');
log('trap: rings', (await ringsOf(page)).length);
log('segments', JSON.stringify(await page.evaluate(() => window.__mepSketchScene.exportProject().segments.map((s) => [s.id, Math.round(Math.hypot(s.geometry[0].x - s.geometry[s.geometry.length - 1].x, s.geometry[0].y - s.geometry[s.geometry.length - 1].y))]))));
// second try with the same instruction
await tool(page, 'Segment');
await clickPx(fit);
await clickPx((await ringsOf(page))[0]);
await idle(800);
await page.keyboard.press('Escape');
await tool(page, 'Select');
log('after a second try: segments', JSON.stringify(await page.evaluate(() => window.__mepSketchScene.exportProject().segments.map((s) => [s.id, Math.round(Math.hypot(s.geometry[0].x - s.geometry[s.geometry.length - 1].x, s.geometry[0].y - s.geometry[s.geometry.length - 1].y))]))));
// now Draw from
const rp = await screenOf(page, (await ringsOf(page))[0]);
await page.mouse.click(rp.x, rp.y, { button: 'right' });
await idle(500);
const b0 = await body();
await sh(t, 'g8trap-ring-menu');
await page.getByRole('button', { name: /^\s*Draw from\s*$/ }).first().click();
await idle(1500);
await sh(t, 'g8trap-after-draw-from-click');
log('Draw from in the trapped state: screen change', JSON.stringify((await body()).filter((x) => !b0.includes(x))));
await page.keyboard.press('Escape');
await tool(page, 'Select');
await clickPx(g.mid);
await idle(500);
await dockTab(page, 'Properties');
log('PANEL after Draw from:', clean(await dockText(page)));
await sh(t, 'g8trap-after-draw-from');
await solveFlow(t);
log('solved', await solvedOf(page), ' hint count', (await hintsOf(page, HINT)).length);
await t.finish();
