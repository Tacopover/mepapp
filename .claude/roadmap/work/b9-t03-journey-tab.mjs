// B9-T03 journey: does the dock show Properties by itself when I select a segment? (the first-time user starts on the MEP tab). Args: width
import { session, prepare, resetLevel1, sh, dockText, dockTabs, lastSeg, tool, screenOf, centerView, width, log, A } from './b9-t03-journey-lib.mjs';

const t = await session();
const { page, idle } = t;
const clickPx = async (p, dx = 0, dy = 0) => {
  const at = await screenOf(page, p);
  await page.mouse.click(Math.round(at.x + dx), Math.round(at.y + dy));
};
const ctx = await prepare(t);
await resetLevel1(t, ctx, false);
await centerView(page, ctx.anchor.x + 60, ctx.H - ctx.anchor.y, width < 900 ? 0.5 : 1);
const active = () => page.evaluate(() => document.querySelector('.mep-dock-tab[aria-selected="true"], .mep-dock-tab.on, .mep-dock-tab--active, [role="tab"][aria-selected="true"]')?.textContent ?? 'unknown');
log('dock tab at start:', await active());
await tool(page, 'Segment');
await clickPx(ctx.anchor, -10, 6);
await clickPx(ctx.anchor, width < 900 ? 90 : 150, 6);
await page.keyboard.press('Escape');
await tool(page, 'Select');
const g = await lastSeg(page);
await clickPx(g.mid);
await idle(600);
log('dock tab after selecting a segment:', await active());
log('dock text start:', (await dockText(page)).slice(0, 120).replace(/\n/g, ' | '));
await sh(t, 'tab-after-select');
await t.finish();
