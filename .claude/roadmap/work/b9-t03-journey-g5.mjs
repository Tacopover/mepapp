// B9-T03 journey G5: I do not use buildings. Nothing about risers may appear. Args: width [full|plain]
import { session, sh, dockTab, dockText, hintsOf, lastSeg, ringsOf, tool, screenOf, centerView, width, full, log, W, PDFS, ZOOM, solveFlow, openLevels } from './b9-t03-journey-lib.mjs';

const t = await session();
const { page, idle, check, menu } = t;
const body = async () => (await page.evaluate(() => document.body.innerText)).split('\n').map((x) => x.trim()).filter(Boolean);
const RX = /riser|ring\b|dashed ring|joined/i;
const clickPx = async (p, dx = 0, dy = 0) => {
  const at = await screenOf(page, p);
  await page.mouse.click(Math.round(at.x + dx), Math.round(at.y + dy));
};
await t.openPdf(W + PDFS[1].pdf, 'l1.pdf');
await centerView(page, 420, 420, ZOOM);
await page.evaluate(() => window.__mepSketchScene.setCalibration({ pageUnitsPerRealUnit: 0.01 }));
const H = await page.evaluate(() => window.__mepSketchScene.getDisplayedPageSize().heightPt);
const n = full ? 30 : 2;
let steps = 0;
const S = (w) => { steps++; console.log(`STEP ${steps} ${w}`); };
// draw segments (full state: 30 segments)
await tool(page, 'Segment'); S('Segment tool');
for (let i = 0; i < n; i++) {
  const y = H - (300 + i * 20);
  await clickPx({ x: 400, y }); await clickPx({ x: 600, y });
  await page.keyboard.press('Escape');
  await tool(page, 'Segment');
}
S('draw segments');
await tool(page, 'Select');
const g = await lastSeg(page);
await clickPx(g.mid); S('click segment');
await idle(500);
await dockTab(page, 'Properties');
const txt = await dockText(page);
log('G5 PANEL one segment:', txt.replace(/\n(?:[A-Z][A-Za-z]+(?: [A-Za-z]+)*\n)+/g, ' [list] '));
check(!RX.test(txt), 'G5 Properties of a segment has no riser or ring words', (txt.match(RX) ?? [])[0]);
await sh(t, 'g5-segment');
log('G5 rings visible:', (await ringsOf(page)).length);
// a fitting
const f = await page.evaluate((id) => { const p = window.__mepSketchScene.exportProject(); const s = p.segments.find((x) => x.id === id); return p.fittings.find((x) => x.id === s.endpointA.fittingId).position; }, g.id);
await clickPx(f);
await idle(400);
const ftxt = await dockText(page);
log('G5 PANEL fitting:', ftxt.replace(/\n(?:[A-Z][A-Za-z]+\n)+/g, ' [list] '));
check(!RX.test(ftxt), 'G5 Properties of a fitting has no riser or ring words', (ftxt.match(RX) ?? [])[0]);
await sh(t, 'g5-fitting');
// right-click on the fitting
const at = await screenOf(page, f);
const b0 = await body();
await page.mouse.click(at.x, at.y, { button: 'right' });
await idle(500);
const b1 = await body();
const added = b1.filter((x) => !b0.includes(x));
log('G5 right-click on a fitting adds on screen:', JSON.stringify(added));
check(!added.some((x) => RX.test(x)), 'G5 the fitting menu has no riser entry', JSON.stringify(added.filter((x) => RX.test(x))));
await sh(t, 'g5-fitting-menu');
await page.keyboard.press('Escape');
await solveFlow(t);
const ntxt = await dockText(page);
log('G5 after Solve flow, Properties:', ntxt.replace(/\n(?:[A-Z][A-Za-z]+(?: [A-Za-z]+)*\n)+/g, ' [list] '));
await dockTab(page, 'Networks');
const nt = await dockText(page);
log('G5 Networks tab:', nt.slice(0, 600));
check(!RX.test(nt), 'G5 Networks tab has no riser words', (nt.match(RX) ?? [])[0]);
await sh(t, 'g5-networks-tab');
// all screen text
const all = (await body()).filter((x) => RX.test(x));
log('G5 any screen line with riser, ring or joined:', JSON.stringify(all));
// main menu
await page.locator('button.mep-menu-btn').click();
await idle(400);
const items = await page.locator('button.mep-menu-item').allInnerTexts();
log('G5 main menu items:', JSON.stringify(items.map((x) => x.trim())));
await sh(t, 'g5-main-menu');
await page.keyboard.press('Escape');
check(t.errors2.length === 0, 'no page error', t.errors2.slice(0, 3).join(' | '));
await t.finish();
