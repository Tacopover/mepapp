// UI review of B9-T03: how far from the ring centre must the right-click be ("a little off its centre")? Which menu opens at each offset?
// Run: node .claude/roadmap/browser/with-server.mjs <this> <width>
import { open } from '/root/MepApp/.claude/worktrees/buildings-b8/.claude/roadmap/browser/lib.mjs';
import { openLevels, emptyBuilding, loadBuilding, centerView, worldAt, clickWorld, tool, placeTerminal, setCapacity, projectOf, switchTo, screenOf } from './b9-t03-lib.mjs';

const width = Number(process.argv[2] ?? 1600);
const t = await open({ width, height: width < 900 ? 900 : 1000, seed: { 'mepapp.realStore': '1' } });
const { page, check, idle } = t;
await t.start();
const { uuids } = await openLevels(t, 2);
await switchTo(t, 'l1.pdf');
const empty1 = await page.evaluate(() => JSON.parse(JSON.stringify(window.__mepSketchScene.exportProject())));
await loadBuilding(t, emptyBuilding(uuids));
await switchTo(t, 'l0.pdf');
const ZOOM0 = width < 900 ? 0.5 : 1;
await centerView(page, 420, 420, ZOOM0);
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
const anchor = (await projectOf(page)).fittings.find((f) => f.id === 'fitting-2').at;
{
  const at = await screenOf(page, anchor);
  await page.mouse.click(at.x, at.y, { button: 'right' });
  await idle(500);
  await page.getByRole('button', { name: /Make riser/ }).first().click();
  await idle(1500);
}
await t.menu('Save');
await t.until(async () => /Saved |Failed/.test(await t.statusText()), 'save l0');
await idle(800);
const BJ = (await page.evaluate(() => window.__mepBuilding.read())).json;

for (const zoom of width < 900 ? [0.5, 0.25] : [1, 0.25]) {
  await switchTo(t, 'l1.pdf');
  await page.evaluate((p) => window.__mepSketchScene.loadProjectFromJson(p), empty1);
  await idle(800);
  await loadBuilding(t, BJ);
  await switchTo(t, 'l1.pdf');
  await centerView(page, 420, 420, zoom);
  await tool(page, 'Segment');
  await clickWorld(page, anchor);
  await clickWorld(page, { x: anchor.x + 200, y: anchor.y });
  await idle(400);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
  const rows = [];
  for (const d of [0, 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 30]) {
    const at = await screenOf(page, anchor);
    await tool(page, 'Select');
    await page.mouse.click(at.x, at.y - d, { button: 'right' });
    await idle(300);
    const items = await page.locator('.mep-draw-from-menu-btn').allInnerTexts();
    rows.push(`${d}px: ${items.map((x) => x.replace(/\s+/g, ' ').trim()).join(' / ') || '(no menu)'}`);
    if (d === 8) await page.screenshot({ path: `/tmp/mepapp-shots/B9-T03-uireview-band-8px-zoom${zoom}-${width}.png` });
    await page.keyboard.press('Escape');
    await idle(200);
    await page.mouse.click(at.x + 300, at.y + 200);
    await idle(200);
  }
  console.log(`BAND zoom ${zoom} width ${width}`);
  rows.forEach((r) => console.log('BAND', r));
  const ring = await page.evaluate(() => window.__mepSketchScene.getVisibleRiserAnchors().map((a) => a.anchorPt));
  console.log('BAND ring points', JSON.stringify(ring), 'fittings', JSON.stringify((await projectOf(page)).fittings.map((f) => f.at)));
}
await t.finish();
