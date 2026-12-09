# Test script B9: the flow direction from one open end

Written 2026-12-09 for the branch `worktree-buildings-b8` (part B9, tasks T01 to T06; this file is task T04). The earlier scripts `buildings-b7-test.md` and `buildings-b8-test.md` stay valid for the older features.

For one PC with Windows. Use Chrome or Edge. The agent ran real browser checks in a headless Chromium (no real window, no real tooltip, no Windows display scaling, no real mouse). The steps below cover exactly these gaps. The end of this file lists what the agent ran.

Do not merge this branch into `master`. `master` goes live at once. Tell the director when you finish the test.

## What B9 changes

1. A network that has exactly one open end now gets a flow direction. Before B9 it got numbers only. The open end is the source. The app marks this direction as **inferred** (a guess).
2. The riser arrows follow: the ring arrows, the arrows in the Risers tab and the arrowheads on segments.
3. The cause of your report: a start click of the Segment tool on a ring made a plain fitting. The segment was NOT joined to the riser, so Level 1 showed "at most 0" and no direction. Now a start click on a free ring joins the riser (T05). A hint shows for an unjoined network (T03).
4. Redo after Undo of a join joins the riser again (T06).
5. The Excel column "Flow set by" says "Inferred from the only open end" for such a riser (T04).

## How to use this script

Each step has the form: what to do, what you must see (after "Check:"), and a line with boxes. Tick one box for each step. Write the step number in your feedback (for example "A7 fail").

`[ ] pass   [ ] fail   note: `

Words in this script:
- An **open end** is the end of a duct or pipe with nothing connected to it (no stamp and no other segment). A riser fitting is not an open end.
- **K** is the number of open ends of the whole riser (all levels). K = 1 means one open end. K = 2 means two.
- **Inferred** means: the app guesses the direction from the only open end. The mark of an inferred direction is an **empty arrowhead** (white inside, colored edge). A direction from equipment or from a main level set by hand has a **filled** arrowhead.
- A **ring** is the circle that marks a riser on a level. A **dashed ring** means that the riser has no part on this level yet. A **solid ring** means that a segment of this level is joined to the riser.
- **Solve flow** is the button in the dock tab "Networks". Select a segment of the network after you click it.
- The **main level** is the level of the source. For K = 1 it is the level of the open end.
- The ring pictograms have the tooltip names of `buildings-b8-test.md` (Part 0, the table of eight pictograms). Used here: "Goes down" (6), "Comes down" (5), "Goes up" (2), "Comes up" (3).
- "Supply" arrows point away from the source. "Return" arrows point toward the source (the Flow direction of the network type, `buildings-b8-test.md` Part 1).

## Part S: setup

S1 Get the branch. In a terminal in the repository run `git fetch origin`, `git checkout worktree-buildings-b8`, `git pull`, `pnpm install` and `pnpm build`. Start the web app with `pnpm --filter @mepapp/web dev`. Open the address in Chrome or Edge. Check: the app opens.
`[ ] pass   [ ] fail   note: `

S2 Make a new building with two levels and no riser. Use steps 1 to 5 of `buildings-b4-test.md` (a building "Tower B9", "Level 0" and "Level 1", one real plan PDF for each level, both PDFs open (use the two PDFs that you used for Tower in the B4 script)). Do not draw a segment on the PDFs yet. On both pages set the scale 1:100 (Scale control in the status bar). Save both PDFs (Menu, Save). Check: each status line says "Saved". The header switcher lists both levels.
`[ ] pass   [ ] fail   note: `

S3 Open the dock tab "Networks". Set the unit of the network type Supply Air and of the network type Return Air to m³/h. Check: both types show the unit.
`[ ] pass   [ ] fail   note: `

S4 Use NO equipment source (no air handling unit, no fan) anywhere in this script. Check: neither level holds a stamp of category equipment. (An equipment source would win over the open end.)
`[ ] pass   [ ] fail   note: `

## Part A: your scenario with a supply type

Level 0 first. Pick the network type Supply Air.

A1 Place two terminals (for example "D3 Ventilation Grille Round Supply") about 6 cm apart on Level 0. Select each terminal. In the Properties panel type the capacity 100 in the field "Capacity" of the first one and 200 in the second one. Press Enter each time. Check: the field shows 100 and 200.
`[ ] pass   [ ] fail   note: `

A2 Choose the Segment tool (rail button "Segment"). Draw a segment from terminal 1 to a free point J. Draw a segment from terminal 2 to the fitting at J. Draw a trunk segment from J to a free point E about 5 cm away. Press Escape. Check: three segments, two terminals, one junction J, one end E. The end E has nothing connected.
`[ ] pass   [ ] fail   note: `

A3 Pick the Select tool. Right-click the fitting at E and click "Make riser". Check: a toast says `Supply Air riser 1 made on Level 0. Sheets line up only if the PDFs share the same origin and orientation.` A ring shows on the fitting.
`[ ] pass   [ ] fail   note: `

A4 Open the dock tab "Networks" and click "Solve flow". Select the trunk segment. Check: the field "Solved capacity" says 300. No arrowhead shows on the segments (the network has no open end yet, so no source). Write down what you see.
`[ ] pass   [ ] fail   note: `

A5 Go to Level 1 (document switcher in the header). The page is empty. Pick the network type Supply Air and click the Segment tool. Check: a dashed ring with the label "Supply Air riser 1" shows on the empty page (D-B-159). Click the Select tool. Check: the ring goes (it shows only on a level that has a segment of its type). Click the Segment tool again: the ring shows again.
`[ ] pass   [ ] fail   note: `

A6 With the Segment tool: click ON the ring (the start). Move the mouse and click a free point about 5 cm to the right (the end). Press Escape. Check: a toast says `Supply Air riser 1 attached on Level 1.` The ring is solid now. (Before B9 this start click made a plain fitting and no join.)
`[ ] pass   [ ] fail   note: `

A7 Zoom check with a real mouse. Undo the segment (rail button "Undo"). Click the Segment tool. Zoom to about 25 % (status bar). Click by eye on the centre of the ring, then click a free point. Check: the toast `attached` shows. Undo again, zoom to 100 %, repeat. Check: the same result at both zooms. Write down if the click ever misses the ring (the segment then is not joined: see Part E).
`[ ] pass   [ ] fail   note: `

A8 Wait 3 seconds. Look at the ring on Level 1. Zoom to 100 %. Check: one arrow to the lower left with an EMPTY head at the far end ("Goes down", pictogram 6). The shaft has the color of Supply Air. Go to Level 0. Check: the ring shows one arrow to the upper right with an EMPTY head at the ring ("Comes down", pictogram 5).
`[ ] pass   [ ] fail   note: `

A9 Go to Level 1. Click "Solve flow" (tab "Networks") and select the segment. Check: the field "Solved capacity" says 300. The arrowhead at the middle of the segment is a closed triangle, empty inside (teal edge). It points toward the riser fitting (away from the open end). Under the capacity two grey lines show: `Inferred from the only open end. Check the direction in Manage Buildings, tab Risers.` and `This segment is on the network of riser Supply Air riser 1. Select the riser fitting to see the connected total.` Before B9 this segment showed no capacity and no direction.
`[ ] pass   [ ] fail   note: `

A10 Click the riser fitting on Level 1. Check: the Properties panel shows a section "Riser Supply Air riser 1" with "Main level" = `Level 1 (inferred)`, "Connected total" = `300 m³/h (no concurrency factor)` and the row "Arrows" = `Inferred`. A grey line says `Inferred from the only open end. Check the direction in Manage Buildings, tab Risers.`
`[ ] pass   [ ] fail   note: `

A11 Go to Level 0. Click "Solve flow" and select the trunk segment. Check: "Solved capacity" says 300 and the arrowhead is empty and points away from the riser fitting (toward the terminals). Select the segment of terminal 1: capacity 100. Select the segment of terminal 2: capacity 200. All arrowheads point toward the terminals. The grey line `Inferred from the only open end...` shows for each.
`[ ] pass   [ ] fail   note: `

A12 Open Manage Buildings (Menu), tab "Risers (1)". Look at the diagram. Check: one arrow in the middle of the span, pointing down, with an EMPTY head. Hover it: the tooltip says `Flow goes down: Level 1 to Level 0 (inferred)`. The legend at the right has a row `inferred flow` with an empty triangle.
`[ ] pass   [ ] fail   note: `

A13 Click the lane. Scroll the card to the box "Flow direction". Check: line 1 says `Away from Level 1 · inferred from the only open end`. Two grey notes: `Check the direction. A dead end or an unfinished network also has one open end. The arrows with an empty head show this guess.` and `To confirm or change it, click Set by hand and choose a source level.` In the block "Capacity": `Main level: Level 1 (inferred)` and `Connected total: 300 m³/h (no concurrency factor)`. The row "Level 0 to Level 1" says 300 m³/h. Close the dialog (Escape).
`[ ] pass   [ ] fail   note: `

## Part B: the same with a return type

Return Air has the Flow direction "Return". Use a different place on each page, away from Part A.

B1 On Level 0 pick the network type Return Air. Do A1 and A2 again with Return Air (two terminals 100 and 200, three segments, end E2). Right-click the fitting at E2 and click "Make riser". Check: the toast says `Return Air riser 1 made on Level 0. ...`.
`[ ] pass   [ ] fail   note: `

B2 Go to Level 1. Pick Return Air and click the Segment tool. Check: a dashed ring "Return Air riser 1" shows. Click on it, then click a free point. Press Escape. Check: the toast says `Return Air riser 1 attached on Level 1.`
`[ ] pass   [ ] fail   note: `

B3 Wait 3 seconds. Check the ring on Level 1: one arrow to the lower left, EMPTY head at the ring ("Comes up", pictogram 3). On Level 0: one arrow to the upper right, EMPTY head at the far end ("Goes up", pictogram 2). The arrows are the opposite of Part A. The Supply Air rings did not change.
`[ ] pass   [ ] fail   note: `

B4 Click "Solve flow" on Level 1 and select the Return Air segment. Check: capacity 300. The empty arrowhead points toward the open end (away from the riser fitting). On Level 0 the arrowheads of the Return Air network point toward the riser fitting.
`[ ] pass   [ ] fail   note: `

B5 Open Manage Buildings, tab "Risers (2)". Check: two lanes. The Return Air lane has an empty head that points UP. Hover it: `Flow goes up: Level 0 to Level 1 (inferred)`. Click the Return Air lane: line 1 says `Toward Level 1 · inferred from the only open end`. The same grey notes show. The Supply Air lane still says `Away from Level 1 · inferred from the only open end`. The words of the notes are the same for both types.
`[ ] pass   [ ] fail   note: `

## Part C: two open ends (K = 2) give no arrows

C1 Close the dialog. Go to Level 1. Pick Supply Air. Click the Segment tool. Click the riser fitting of the Supply Air riser (a start on an existing fitting). Click a free point about 4 cm away. Press Escape. Check: a branch with a second open end now exists on Level 1.
`[ ] pass   [ ] fail   note: `

C2 Wait 3 seconds. Check: the Supply Air ring on Level 1 and on Level 0 shows no arrow. The Return Air rings keep their arrows. The ring stays.
`[ ] pass   [ ] fail   note: `

C3 Open Manage Buildings, tab Risers. Click the Supply Air lane. Check: line 1 says `No arrows yet: more than one open end and no source level.` A grey note says `A network with one open end gets an arrow, marked inferred. With more than one open end the app cannot guess.` The block "Capacity" says `Main level: not known yet (no source level)` and a hint: `No source level yet: the network has more than one open end. Each span shows the largest flow for any source position.` The diagram has no head on the Supply Air lane.
`[ ] pass   [ ] fail   note: `

C4 Close the dialog. On Level 1 click "Solve flow" and select a Supply Air segment. Check: the number says "at most ..." and no arrowhead shows.
`[ ] pass   [ ] fail   note: `

C5 Click the Undo button (rail) until the branch is gone. Wait 3 seconds. Check: the empty arrows of Part A come back on both levels. Write down if the arrows going away and coming back confuses you (the plan calls this a possible flicker).
`[ ] pass   [ ] fail   note: `

## Part D: a main level set by hand wins

D1 Open Manage Buildings, tab Risers. Click the Supply Air lane. Click "Set by hand" in the box "Flow direction". Choose "Level 0" in the list "Source level". Check: line 1 says `Away from Level 0 · Set by hand`. No inferred note shows. "Main level" says `Level 0` (no "inferred"). The head in the diagram is FILLED and points up. The Return Air lane keeps its empty head.
`[ ] pass   [ ] fail   note: `

D2 Close the dialog. Look at the Supply Air rings. Check: Level 0 shows "Goes up" (2) and Level 1 shows "Comes up" (3). The heads are FILLED (no inferred mark).
`[ ] pass   [ ] fail   note: `

D3 Open Manage Buildings, tab Risers, Supply Air lane. Click "Use the flow solve". Check: line 1 goes back to `Away from Level 1 · inferred from the only open end`. The empty heads come back on the rings.
`[ ] pass   [ ] fail   note: `

## Part E: the "not joined" hint

Use a second riser. On Level 0 pick Supply Air. Draw one segment from a free point to a free point, far from the Part A network. Make a riser on one end (the toast names "Supply Air riser 2"). Go to Level 1. Level 1 has a Supply Air segment, so the dashed ring "Supply Air riser 2" shows with every tool.

E1 Zoom to 100 %. Click the Segment tool. Click a free point about 40 px from the centre of the ring (clearly outside the ring). Click another free point. Press Escape. Select that segment with the Select tool. Check: the Properties panel shows `This network is not joined to riser Supply Air riser 2. Use the Segment tool. Click the end of this network next to the dashed ring. Then click the ring.` The ring is still dashed. Click the start fitting of the segment: the same hint shows.
`[ ] pass   [ ] fail   note: `

E2 Move the segment far away from the ring (select it, drag it about 15 cm). Check: the hint goes. Press the Undo button once (the move goes back). Check: the hint comes back. (The hint shows within 60 pt of the ring. This limit is provisional.)
`[ ] pass   [ ] fail   note: `

E3 Zoom to 25 % and then to 100 % with the segment selected. Check: the hint stays at both zooms. Write down at which zoom it goes, if it goes.
`[ ] pass   [ ] fail   note: `

## Part F: a ring of another type refuses a start click

F1 Pick the network type Return Air. Click the Segment tool. The ring "Supply Air riser 2" shows (the level has a Supply Air segment). Click on the ring. Check: a red tip shows `Supply Air riser 2 takes only Supply Air. This segment is Return Air.` Nothing is placed. Move the mouse and click a free point: no segment starts from the ring. Press Escape.
`[ ] pass   [ ] fail   note: `

## Part G: follow the hint, then Undo and Redo

G1 Pick Supply Air. Click the Segment tool. Click the end of the unjoined segment of step E1 (the end next to the ring). Click the ring. Check: a toast says `Supply Air riser 2 attached on Level 1.` The ring becomes solid. Press Escape. Select the segment: the hint now says `This segment is on the network of riser Supply Air riser 2. ...` and the "not joined" hint is gone.
`[ ] pass   [ ] fail   note: `

G2 Click the Undo button (rail) once. Check: the short segment goes. The ring is dashed again. Select the old segment: the "not joined" hint is back. Open Manage Buildings, tab Risers: "Supply Air riser 2" has one level.
`[ ] pass   [ ] fail   note: `

G3 Click the Redo button (rail) once. Check: the short segment is back. The ring is solid. The riser has two levels again in the Risers tab. The "not joined" hint is gone. (Before T06 the segment came back and the riser stayed unjoined.)
`[ ] pass   [ ] fail   note: `

G4 Redo after a page change (known gap). Click Undo once. Go to Level 0 and back to Level 1. Click Redo. Check: write down what you see. Expected: the segment comes back but the riser stays unjoined, and the "not joined" hint shows. If so, join it again with the hint. (Accepted gap F-B9-T06-2.)
`[ ] pass   [ ] fail   note: `

## Part H: the ring menu with a fitting under the ring

H1 Make sure "Supply Air riser 2" is joined as in G1 (or Redo). Click Undo once so that the ring is dashed again. Zoom to 400 %. Pick the Select tool. Drag the end fitting of the old segment so that it lies on the centre of the ring (within about 2 px). If you cannot hit it, say so and skip H1 to H3. Check: the Properties panel (segment selected) shows `This network is not joined to riser Supply Air riser 2. The end of this network lies on the ring. Drag this end a short way away from the ring. The hint then shows how to join it.`
`[ ] pass   [ ] fail   note: `

H2 Right-click the ring (near its centre, with the Select tool). Check: the ring menu opens with "Draw from". The menu has no "Make riser" (it is not the menu of the fitting).
`[ ] pass   [ ] fail   note: `

H3 Click "Draw from". Click a free point. Press Escape. Check: a segment starts at the ring. The ring is solid. The riser is joined (Risers tab: two levels). Click Undo, then Redo: the riser is joined again after Redo.
`[ ] pass   [ ] fail   note: `

## Part I: Excel

I1 Return to the state of Part A to Part D (riser 2 may stay). In the menu choose "Export quantities to Excel…". Choose the scope "Building". Click Export. Save the file. Open it in Excel (or another program that opens .xlsx files). Open the table "Risers". Check: the row of "Supply Air riser 1" has "Source level" = `Level 1`, "Flow direction" = `down` and "Flow set by" = `Inferred from the only open end`. (Before B9 the column said `From the open end`. Before T01 it said `Not known yet`.)
`[ ] pass   [ ] fail   note: `

I2 Look at the row of "Return Air riser 1". Check: "Source level" = `Level 1`, "Flow set by" = `Inferred from the only open end`, and "Flow direction" = `down`. The screen says `Toward Level 1` (the arrows point up) for this riser, and the Excel says `down`. This is the open question D-B-154 in Part L. Write down which one you want.
`[ ] pass   [ ] fail   note: `

I3 Set the Supply Air main level by hand (as in step D1) and export again. Check: the row of "Supply Air riser 1" says `Set by hand` in "Flow set by" and `Level 0` in "Source level". Click "Use the flow solve" when you finish.
`[ ] pass   [ ] fail   note: `

## Part J: old drawings, a closed level, display scaling

J1 (Optional: only if you have such a file.) Open a PDF that you saved with the B8 test build or earlier (with or with no riser). Check: it opens with no error. The ring arrows follow the new rule (a network with one open end now shows empty arrows). Nothing else changes.
`[ ] pass   [ ] fail   note: `

J2 A level that is not open. Save both levels. Close Level 1 with the close button in the document switcher (answer "Close anyway" if the app asks). Go to Level 0. Wait 3 seconds. Check: the Supply Air ring on Level 0 still shows the empty arrow (the app uses the saved summary of Level 1). Open Level 1 again (Manage Buildings, "Open").
`[ ] pass   [ ] fail   note: `

J3 Display scaling. Set the Windows display scaling to 125 % and to 150 % (Settings, System, Display, Scale), or use the browser zoom and write "browser zoom". Look at one ring with an empty head, one head in the Risers tab diagram and one segment arrowhead. Check: each head is clearly empty (not filled, not cut). The thin edge is clear.
`[ ] pass   [ ] fail   note: `

J4 Narrow window. Make the window 760 px wide. Open Manage Buildings, tab Risers, and click the Supply Air lane. Check: the box "Flow direction" wraps with no cut. The legend wraps under the diagram. Select a segment on the canvas: the grey hints in the Properties panel wrap with no cut.
`[ ] pass   [ ] fail   note: `

## Part K: known gaps (do not report as defects)

- **D-B-152:** a closed level whose stored summary holds a loop and one open end shows arrows. The arrows go away when you open the level (the live solve sees the loop). The stored summary has no loop data.
- **F-B9-T06-1:** a second Undo inside the short time of the join (after the app reads the summaries) can add a riser part for a fitting that no longer exists. A rare race. The first-draw path has the same gap.
- **F-B9-T06-2:** Redo after a page or document switch leaves the riser unjoined (step G4). The hint of Part E shows it. Undo of the last part deletes the riser, and Redo then says `This riser does not exist any more.`
- **NEAR_RING_PT = 60 pt is provisional.** At a zoom of 10 % a start click inside the ring can be 60.2 pt away and gets no hint (F-B9-T03-5). Tell me if you want a larger value.
- **F-B9-T05-2:** a start on a crossing of two segments makes a new fitting on each click, so two clicks on the same spot make a zero-length segment (older behavior).
- **F-B9-T02-3:** the head is about 3 px at zoom 25 % (arrows scale with the zoom, D-B-122). No message shows on the canvas when the arrows go away: the Risers tab says why. At 760 px the list "Source level" can be cut.
- **Library:** there is no return-water type and no sprinkler type (D-B-127). A water return pipe uses a copy of the type with Flow direction "Return".
- **Two open ends in a draft:** a half-drawn network has one open end at the pen tip. It gets an empty arrow. This is why the arrow is marked inferred.
- The second hint text of Part E (the end lies on the ring) is hard to reach by hand now. A real start click joins the ring.

## Part L: decisions to confirm

The app does what the second column says. To change one, tell the director the id and your option (for example "D-B-154 B"). All are provisional unless marked.

| Id | What the app does now |
|---|---|
| D-B-147 | A network with exactly one open end gets a direction and riser arrows. K >= 2 and K = 0 stay as before (numbers, no arrows). Order of the source: main level by hand, then equipment, then the one open end. |
| D-B-148 | For K = 1 the open end shows only as a direction word. The list "Source level" keeps "From the flow solve" and has no open-end choice. A main level by hand wins. |
| D-B-149 | Domain check: "one open end is the source" holds for supply air, return air, exhaust air, cold water and fire standpipes. It is doubtful for hydronic return pipes, drains, conduit and cable tray. |
| D-B-150 | An inferred direction has an empty head for every network type. The box says `Check the direction.` |
| D-B-151 | All network types alike (A). The alternative B gives no inferred arrow for conduit, cable tray, branch circuit, feeder, chilled and heating water. Tell me if you want B. |
| D-B-152 | A closed level with a loop and one open end shows arrows until you open it (A, no change to the stored summary). Alternative B writes a loop warning into the stored summary. |
| D-B-153 | The Excel follows the screen for K = 1 (source level, direction, "Flow set by"). |
| D-B-154 | The Excel "Flow direction" is the structural direction (`down` or `up` by the level of the source, no flip for a return type). The screen flips for a return type. Option B: the Excel applies the flow sense of the type (step I2). |
| D-B-155 | The segment arrowhead of an inferred direction is a closed empty triangle, and a grey hint shows in Properties. |
| D-B-156 | A riser with more than one open end says why it has no arrows (Part C). The words are the same for every type. |
| D-B-157 | A start click of the Segment tool on a free ring joins the riser, like the end click (Part A). |
| D-B-158 | The "not joined" hint shows within 60 pt of a free ring of the same type, at every zoom (Part E). |
| D-B-159 (answered A) | The ring shows while the Segment tool is active with the riser type, also on an empty level (step A5). |
| D-B-160 | A start click on a ring of another type is refused with a red tip (Part F). |
| D-B-161 | The join of a start click is made when the segment is made (second click). The first click changes nothing. A second click on the ring after a start joins at once and makes no segment. |
| D-B-162 | For a start click, a fitting or port nearer than the ring centre wins over the ring. For an end click the ring wins. |

## Part M: what to tell me

For every step that does not pass, send:
- the step number (for example "A9"),
- "pass", "fail" or "note",
- what you saw (one or two short sentences),
- a screenshot for each fail (for the arrows, zoom in so that the ring and the arrowhead fill the picture),
- for display scaling steps: which scale you used, or "browser zoom".

Also tell me:
- your answers to Part L (an id and an option, for example "D-B-154 B"),
- which browser and Windows version you used,
- when you are done, so that I can tell the director.

## What the agent ran headless (2026-12-09)

The agent ran a headless Chromium with real clicks, real typing and real right-clicks in the real web store. The agent set up the first levels with the scene API for some checks, and with real stamp and segment clicks for others. Check files are in `.claude/roadmap/work/` and screenshots are in `.claude/roadmap/work/shots-b9/`.

- `b9-t02-check.mjs` (T01 and T02): Parts A to D (ring arrows, diagram, box words, capacity and Properties rows, segment arrowhead, K = 2, hand-set level), at 1600, 1100 and 760 px.
- `b9-t03-check.mjs` and the journey files `b9-t03-journey-*.mjs` (T03): the real click path of the user, the "not joined" hint and both texts (Part E, step H1).
- `b9-t05-check.mjs` (T05): start click on a ring, second click on the ring, right-click on a ring with a fitting under it, ring on an empty level, another type (Parts A, F, H).
- `b9-t06-check.mjs` (T06): draw, Undo, Redo (Part G).
- Not run by the agent, so only you can test them: a real mouse click by eye on the ring at 25 % and 100 % (A7), Windows display scaling and the real thin edge of the empty head (J3), a closed level with a stored summary in a real browser profile (J2), the Excel file in real Excel (Part I), the tooltips (A12, B5), the 2 px drop of an end on a ring (H1), old PDFs from earlier builds (J1), Tauri.
