// UI review of B9-T03 (own script of the ui-reviewer). One run for one width: node .claude/roadmap/browser/with-server.mjs <this> <width>
// Real clicks for drawing, Make riser, Draw from, selection, dock resize. Scene API only for setup and reading.
import { open } from '/root/MepApp/.claude/worktrees/buildings-b8/.claude/roadmap/browser/lib.mjs';
import { openLevels, emptyBuilding, loadBuilding, centerView, worldAt, clickWorld, tool, placeTerminal, setCapacity, projectOf, switchTo, screenOf, PDFS } from './b9-t03-lib.mjs';

const width = Number(process.argv[2] ?? 1600);
const ZOOM = width < 900 ? 0.5 : 1;
const NAME = 'Supply Air riser 1';
const NAME80 = 'Supply Air riser with a very long name that goes on and on and on for 80 chars ok';
const HINT_SEL = '[data-testid="props-not-joined-hint"]';
const JOINED_SEL = '[data-testid="props-segment-riser-hint"]';
const t = await open({ width, height: width < 900 ? 900 : 1000, seed: { 'mepapp.realStore': '1' } });
const { page, check, idle } = t;
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await t.start();
const shot = async (name) => {
  const path = `/tmp/mepapp-shots/B9-T03-uireview-${name}-${width}.png`;
  await page.screenshot({ path });
  console.log(`SHOT ${path}`);
};
const dockTab = async (label) => {
  await page.locator('.mep-dock-tab-label', { hasText: new RegExp(`^${label}$`) }).click();
  await page.waitForTimeout(350);
};
const log = (...a) => console.log('MEASURE', ...a);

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
  return fe;
}

const { uuids } = await openLevels(t, 2);
await switchTo(t, 'l1.pdf');
const empty1 = await page.evaluate(() => JSON.parse(JSON.stringify(window.__mepSketchScene.exportProject())));
await loadBuilding(t, emptyBuilding(uuids));
const anchor = await drawLevel0();
await t.menu('Save');
await t.until(async () => /Saved |Failed/.test(await t.statusText()), 'save l0');
await idle(800);
const BJ = (await page.evaluate(() => window.__mepBuilding.read())).json;
const BJ_LONG = (() => { const b = JSON.parse(BJ); b.risers.forEach((r) => (r.name = NAME80)); return JSON.stringify(b); })();
const H = await page.evaluate(() => window.__mepSketchScene.getDisplayedPageSize().heightPt);

async function resetLevel1(json = BJ) {
  await switchTo(t, 'l1.pdf');
  await page.evaluate((p) => window.__mepSketchScene.loadProjectFromJson(p), empty1);
  await idle(800);
  await loadBuilding(t, json);
  await switchTo(t, 'l1.pdf');
  await centerView(page, 420, 420, ZOOM);
}
const A = (dx, dy) => ({ x: anchor.x + dx, y: anchor.y + dy });
const seg = async (pts) => {
  await tool(page, 'Segment');
  for (const p of pts) await clickWorld(page, p);
  await idle(500);
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
};
const lastSeg = () => page.evaluate(() => {
  const p = window.__mepSketchScene.exportProject();
  const x = p.segments[p.segments.length - 1];
  const g = x.geometry;
  const f = p.fittings.find((q) => q.id === x.endpointA.fittingId)?.position;
  return { id: x.id, mid: { x: (g[0].x + g[g.length - 1].x) / 2, y: (g[0].y + g[g.length - 1].y) / 2 }, fit: f };
});
const select = async (p) => {
  await tool(page, 'Select');
  await clickWorld(page, p);
  await idle(500);
  await dockTab('Properties');
};
const hintsOf = async (sel) => (await page.locator(sel).allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());

/** Layout measure of the hint in the dock. */
async function measure(label) {
  const m = await page.evaluate(() => {
    const body = document.querySelector('.mep-dock-body');
    const h = document.querySelector('[data-testid="props-not-joined-hint"]');
    const other = document.querySelector('[data-testid="props-at-most-hint"]');
    if (!body || !h) return { body: !!body, hint: !!h };
    const cs = getComputedStyle(h);
    const r = h.getBoundingClientRect();
    const br = body.getBoundingClientRect();
    const prev = h.previousElementSibling;
    const next = h.nextElementSibling;
    const pr = prev?.getBoundingClientRect();
    const nr = next?.getBoundingClientRect();
    const ocs = other ? getComputedStyle(other) : null;
    const lh = parseFloat(cs.lineHeight);
    const kids = [...h.parentElement.children].map((c) => c.getAttribute('data-testid') ?? c.className ?? c.tagName);
    return {
      hint: true,
      text: h.innerText.replace(/\s+/g, ' ').trim(),
      left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), height: Math.round(r.height),
      lines: Math.round(r.height / lh),
      scrollW: h.scrollWidth, clientW: h.clientWidth,
      bodyScrollW: body.scrollWidth, bodyClientW: body.clientWidth,
      bodyRight: Math.round(br.right), bodyLeft: Math.round(br.left),
      color: cs.color, size: cs.fontSize, lineHeight: cs.lineHeight, marginBottom: cs.marginBottom,
      otherColor: ocs?.color, otherSize: ocs?.fontSize, otherMargin: ocs?.marginBottom,
      otherLeft: other ? Math.round(other.getBoundingClientRect().left) : null,
      gapPrev: pr ? Math.round(r.top - pr.bottom) : null, gapNext: nr ? Math.round(nr.top - r.bottom) : null,
      prev: prev?.getAttribute('data-testid') ?? prev?.className ?? null,
      next: next?.className ?? next?.tagName ?? null,
      overflowX: cs.overflowX, whiteSpace: cs.whiteSpace,
      dockW: Math.round(document.querySelector('.mep-dock')?.getBoundingClientRect().width ?? 0),
      kids: kids.slice(0, 9),
    };
  });
  log(label, JSON.stringify(m));
  if (m.hint) {
    check(m.scrollW <= m.clientW, `${label}: no horizontal overflow in the hint`, `${m.scrollW}/${m.clientW}`);
    check(m.bodyScrollW <= m.bodyClientW, `${label}: no horizontal scroll in the dock body`, `${m.bodyScrollW}/${m.bodyClientW}`);
    check(m.right <= m.bodyRight && m.left >= m.bodyLeft, `${label}: hint inside the dock body`, `${m.left}..${m.right} in ${m.bodyLeft}..${m.bodyRight}`);
  }
  return m;
}

// ---- 1: first text (near)
await resetLevel1();
await seg([A(-25, 18), A(200, 18)]);
let g = await lastSeg();
await select(g.mid);
await shot('01-first-text-segment');
let m = await measure('near-segment');
check(m.hint && m.color === m.otherColor && m.size === m.otherSize && m.marginBottom === m.otherMargin, 'near: hint style equals the at-most hint (color, size, margin)', JSON.stringify([m.color, m.otherColor, m.size, m.otherSize]));
check(m.prev === 'props-at-most-hint' && m.gapPrev === 8, 'near: follows the at-most hint, gap 8 px', JSON.stringify([m.prev, m.gapPrev]));
check(m.next === 'mep-field-row' && m.gapNext === 0, 'near: next is the Network Type row', JSON.stringify([m.next, m.gapNext]));
log('text near', m.text);

// ---- fitting selected (near)
await select(g.fit);
await shot('04-fitting-near');
log('fitting near title', await page.locator('.mep-dock-body b').first().innerText().catch(() => ''));
m = await measure('near-fitting');
log('fitting near prev/next', m.prev, m.next, m.gapPrev, m.gapNext);

// ---- narrow dock (drag the real resize handle to the right: min width 280)
{
  const hb = await page.locator('.mep-resize-handle').boundingBox();
  await page.mouse.move(hb.x + 5, hb.y + 200);
  await page.mouse.down();
  await page.mouse.move(hb.x + 600, hb.y + 200, { steps: 8 });
  await page.mouse.up();
  await idle(500);
  await select(g.mid);
  await shot('05-narrow-dock-near');
  m = await measure('narrow-near');
  log('narrow dock lines', m.lines, 'dockW', m.dockW);
}

// ---- 2: second text (on ring) at the narrow dock, then widen again
await resetLevel1();
await seg([A(0, 0), A(200, 0)]);
g = await lastSeg();
await select(g.mid);
await shot('02-second-text-narrow-dock');
m = await measure('on-ring-narrow');
{
  const hb = await page.locator('.mep-resize-handle').boundingBox();
  await page.mouse.move(hb.x + 5, hb.y + 200);
  await page.mouse.down();
  await page.mouse.move(hb.x - 140, hb.y + 200, { steps: 8 });
  await page.mouse.up();
  await idle(500);
}
await select(g.mid);
await shot('02b-second-text');
m = await measure('on-ring');
check(m.hint && m.color === m.otherColor, 'on-ring: hint grey like the at-most hint');
log('text on-ring', m.text);
await select(g.fit);
await shot('04b-fitting-on-ring');
await measure('on-ring-fitting');

// ---- follow the second text with real clicks: right-click off centre, Draw from, Escape
await tool(page, 'Select');
{
  const at = await screenOf(page, anchor);
  await page.mouse.click(at.x, at.y - (width < 900 ? 12 : 16), { button: 'right' });
  await idle(500);
  await shot('06-ring-menu');
  const items = await page.locator('.mep-ctx-menu button, [role="menu"] button, .mep-context-menu button').allInnerTexts().catch(() => []);
  log('ring menu items', JSON.stringify(items));
  await page.getByRole('button', { name: /^\s*Draw from\s*$/ }).first().click();
  await idle(1500);
  await shot('07-after-draw-from');
  log('props after Draw from', (await page.locator('.mep-dock-body').innerText()).replace(/\s+/g, ' ').slice(0, 200));
  log('statusbar/toast text', (await page.locator('body').innerText()).split('\n').filter((l) => /attached|Draw|Click|end point/i.test(l)).join(' | ').slice(0, 300));
  await page.keyboard.press('Escape');
  await tool(page, 'Select');
}
await select(g.mid);
await shot('03-joined');
check((await hintsOf(HINT_SEL)).length === 0 && (await hintsOf(JOINED_SEL)).length === 1, 'joined: only the joined hint shows', JSON.stringify(await hintsOf(JOINED_SEL)));
{
  const j = await page.evaluate(() => {
    const h = document.querySelector('[data-testid="props-segment-riser-hint"]');
    const cs = getComputedStyle(h);
    const r = h.getBoundingClientRect();
    return { color: cs.color, size: cs.fontSize, h: Math.round(r.height), sw: h.scrollWidth, cw: h.clientWidth };
  });
  log('joined hint', JSON.stringify(j));
}

// ---- 6: long riser name, both texts
await resetLevel1(BJ_LONG);
await seg([A(-25, 18), A(200, 18)]);
g = await lastSeg();
await select(g.mid);
await shot('08-long-name-first-text');
m = await measure('long-near');
await resetLevel1(BJ_LONG);
await seg([A(0, 0), A(200, 0)]);
g = await lastSeg();
await select(g.mid);
await shot('09-long-name-second-text');
m = await measure('long-on-ring');
// narrow dock with long name
{
  const hb = await page.locator('.mep-resize-handle').boundingBox();
  await page.mouse.move(hb.x + 5, hb.y + 200);
  await page.mouse.down();
  await page.mouse.move(hb.x + 600, hb.y + 200, { steps: 8 });
  await page.mouse.up();
  await idle(500);
  await select(g.mid);
  await shot('10-long-name-narrow-dock');
  m = await measure('long-on-ring-narrow');
  log('long narrow lines', m.lines, 'dockW', m.dockW);
}

// ---- empty level state (no segment): ring hidden, no hint, nothing selected
await resetLevel1();
await shot('11-empty-level');
log('empty level props', (await page.locator('.mep-dock-body').innerText()).replace(/\s+/g, ' ').slice(0, 120));

check(errors.length === 0, 'no page error', errors.slice(0, 3).join(' | '));
await t.finish();
