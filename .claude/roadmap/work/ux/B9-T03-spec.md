# UX spec B9-T03: a hint when a network is not joined to the riser next to it

Small change: one grey hint line in the Properties panel. No new dialog, no new section, no new control. Read for this spec: `.claude/plans/buildings-b9-open-end-flow.md` (sections 2, 3, 5 T03, 7), `B9-T02-spec.md`, `PropertiesPanel.tsx` (segment branch lines 218 to 321, fitting branch lines 332 to 394), `riserSegmentHint.ts`, `App.tsx` (lines 2033 to 2065), `riserAnchors.ts`, `riserActions.ts` (`buildRiserAnchors`, `buildRiserMarks`), `useBuildingRisers.ts` (lines 575 to 611, 796 to 832), `scene.ts` (`getVisibleRiserAnchors`, `hitRiserAnchor`, `drawFromRiserAnchor`, `riserAnchorFittingId`), `dragSnap.ts`, `drawSegmentTool.ts` (lines 111 to 186), `sourceWord.ts`, `theme.css` (`.mep-hint`). Screenshots read: `/tmp/mepapp-shots/B9-T03-recon-D-plain-from-ring-position.png`, `-D-risers.png`, `-D2-start-on-visible-ring.png`, `-A-draw-from-ring.png`, `-A-ringmenu.png`, `-E-into-ring.png`.

Kept decisions: D-B-113 (same words for every network type), D-B-63 (a riser is joined by drawing into its ring; ring shows only on a level that has a segment of the riser type), D-B-94 (no direction when the level data is missing). No decision of the plan is re-opened.

Words in this spec. A **ring** is the dashed circle with the name of the riser. The canvas draws it on a level where the riser has no part yet. **Joined** means: the riser has a part (a riser fitting) in the network on this level. An **unjoined** network is a network of the riser type with no part of the riser, and with a fitting next to a free ring of that riser.

## 0. Findings from the code and the screenshots (they decide the design)

1. **The cause is real and the screen is silent.** A START click of the Segment tool does not snap to a ring. `resolveSnappedPoint` (`dragSnap.ts` line 31) snaps to a ring only when the tool has a pending start, so only for the END of a segment. A start click near a ring makes a plain fitting at the click point. The ring stays on the canvas with its name (screenshot D), so the segment looks as if it starts at the riser. The Risers tab says `No arrows. This riser has one level.` and the Properties panel says `at most 0` and `No source yet...`. No text says that the network is not joined.
2. **A ring exists only while the riser has no part on this level.** `buildRiserAnchors` (`riserActions.ts` line 223) skips a riser that has a member on the level of the shown sheet. So after the join the ring goes. This is the test for "joined" that the hint can use with no extra data: a free ring of the type, next to the network, means "not joined".
3. **The ring shows only when a segment of its type is on the shown page** (`visibleRiserAnchors`). A network that is a candidate for the hint is by definition such a segment, so the ring is visible when the hint shows. The hint needs no extra rule for this.
4. **The tool snap radius for a pending end is 12 screen px** (`DEFAULT_SNAP_RADIUS_SCREEN_PX`, divided by the zoom). The select hit radius of a ring is 6 pt (the marker) plus 12 screen px. At zoom 0.25 that is 54 pt. At zoom 1 it is 18 pt.
5. **Way out 1 works when the end is not on the ring.** Segment tool, click the end fitting (an existing fitting is a start target), click the ring: the pending end snaps to the ring, a new fitting is made at the ring, and the tool emits `riserAttachRequested` (`drawSegmentTool.ts` lines 135 and 175 to 178). The hook attaches the riser to that fitting (`useBuildingRisers.ts` lines 799 to 831). The result is one short extra segment from the end to the ring, and the riser is joined. This is not true when a fitting already sits within 0.5 pt of the ring: then `joinAnchor` is null (line 135), the click makes a segment from the fitting to itself, and no attach is sent. A real click cannot reach 0.5 pt by chance (no ring snap for a start click, no other snap to a ring), so I treat this as a finding for the director (Q3), not as a case of the hint. (Corrected in section 12.1: a real start click on the ring centre does reach this state. Section 13 sets the text for it.)
6. **Way out 2 works, but is worse for the usual case.** Right-click the ring, "Draw from": `drawFromRiserAnchor` makes a fitting at the ring (or uses a fitting within 0.5 pt), joins the riser, and arms a new segment from it. The old unjoined network stays unjoined until the user draws a segment from the ring to its end. The end of the old network is a few pt from the new ring fitting, so the second click can pick the wrong fitting at zoom 1 or less. Way 1 has no such problem (the ring is not a fitting before the end click). **The hint names way 1 only.** Way 2 stays a known path, not in the hint.
7. **The Properties panel has no flow dependence for this hint.** `segmentRiserHintLine` needs `riserFlow` (the stored summaries) to be non-null. The new hint needs only the building file, the shown sheet, the scene and the selection. It must not wait for `riserFlow` and must not depend on "Solve flow".
8. **The ring list of the scene is the right data.** `scene.getVisibleRiserAnchors()` already holds the free rings of the shown page with `riserId`, `label` (the riser name), `networkTypeId` and `anchorPt` (page pt). The network comes from `computeNetworks` (as `segmentRiserHintLine` does). Fitting positions come from `scene.getConnectivity().fittings` (filter by the fitting ids of the network and by the shown page index).

## 1. Concepts, derive or ask

| Concept | Does the user have it? | On screen? |
|---|---|---|
| Riser | Yes (B4 to B8). | Yes, by its name. |
| Ring (dashed circle with the riser name) | Yes. The canvas shows it. The app text already says "draw into the ring again" (`riserActions.ts` line 161). | Yes. |
| Draw from | Yes (menu entry of the ring). | Not in the hint (finding 6). |
| Segment tool | Yes (rail button "Segment"). | Yes. |
| Joined, not joined | Yes, an everyday word. | Yes, one sentence. |
| `RiserAnchor`, `riserAttachRequested`, member | No. Only the code has them. | No. |
| NEAR_RING_PT | No. Only the code has it. | No. |

| Value | Derived or asked | Reason |
|---|---|---|
| The hint (shown or not, which riser) | Derived | L1. Free ring of the type + a fitting of the network near it. No control. |
| The join itself | Asked, with the controls that exist today (Segment tool: end click, ring click) | A join needs a data decision (which fitting becomes the part, the position of the fitting, the scale check, the type check). The tool already makes it, with its checks. No "Join" button here (open idea, section 8). |

Entity by action table (the hint line, in the Properties panel):

| Entity | Create | Rename | Delete | Move | Open | Undo | Select |
|---|---|---|---|---|---|---|---|
| Not-joined hint | derived: a free ring of the network type is within NEAR_RING_PT of a fitting of the network | follows the riser name (the text reads the name; a rename in the Risers tab changes the text on the next render) | derived: goes when the network is joined (the ring goes), when the riser is deleted or detached to nothing, when the network or its segments are deleted (selection is empty) | derived: it goes when the user drags the fitting out of range and comes when the user drags it in; the hint reads the position of the moment | n/a | none, derived. Undo of the drawing removes the network: no selection, no hint. Undo of the join brings the ring and the hint back. | shows for one selected segment, and for one selected fitting that is not a riser fitting |

## 2. Trigger (exact)

A pure function (in `riserSegmentHint.ts`, next to `segmentRiserHint`; the file is the home of the segment hints) with these inputs: the free rings of the shown page (`getVisibleRiserAnchors()`), the network of the selection (from `computeNetworks`: `networkTypeId`, `fittingIds`), the positions of those fittings on the shown page, and NEAR_RING_PT. It returns the name of one riser or null.

1. Take the rings whose `networkTypeId` equals the `networkTypeId` of the network. (The ring list already holds only rings that are free on this level and visible.)
2. For each such ring, find the smallest distance (page pt) between `anchorPt` and any fitting of the network. A ring counts when this distance is `<= NEAR_RING_PT`.
3. No ring counts: no hint.
4. One or more rings count: name the nearest ring (the smallest distance). On a tie take the first ring in the list order (file order of the risers).
5. If `segmentRiserHint(names)` is not null for the same selection (the network is already on a riser of this level), show no not-joined hint. See 4.2.

**NEAR_RING_PT = 60 (page pt), one constant, not zoom dependent.** Reasons:
- The hint must not change when the user zooms. A zoom-dependent value would show the hint at one zoom and hide it at another while the same segment stays selected. The user would see a hint that comes and goes with the mouse wheel.
- 60 pt is above the ring hit radius at zoom 0.25 (54 pt), which is the usual zoom for a first look at a whole sheet. A click that hits the ring at zoom 0.25 or more gives the hint. It is 3 times the hit radius at zoom 1 (18 pt). A click inside the ring disk at zoom 0.1 can be farther than 60 pt: no hint there. Accepted: that zoom is rare, and Q1 removes the cause.
- 60 pt is about 21 mm on the printed page. A network of the same type that has a fitting that close to a free ring of that type is most likely meant for it. A false hint costs one grey line that the user can ignore.
- No distance rule is not an option: every other network of the type on the level would show the hint, with the name of a riser that is far away.

The implementer keeps the number in one named constant with a comment. A different value needs this spec to change.

Two rings near: the hint names the nearest only. The way out must point at one ring, and the user sees the name on the canvas. After the user joins the nearest riser, its ring goes. The hint then names the next ring if it is still near, or goes. Each riser is a separate join.

Two networks near one ring: each shows the hint when selected. After the first join, the ring goes (the riser has a part on this level). The second network then shows no hint. It is correct: a riser takes one part for each level (the app text `already has a part on this level` says it when the user tries).

## 3. Texts, word for word

The hint (the name is the riser name from the file, for example `Supply Air riser 1`; the same pattern as the existing hint `This segment is on the network of riser Supply Air riser 1.`):

```
This network is not joined to riser {name}. Use the Segment tool. Click the end of this network next to the dashed ring. Then click the ring.
```

Example: `This network is not joined to riser Supply Air riser 1. Use the Segment tool. Click the end of this network next to the dashed ring. Then click the ring.`

- Four short sentences. The first has 9 words and the name. Each of the other three is one instruction of 12 words or less. Same words for every network type (D-B-113): no "duct", no "pipe", no "supply".
- It uses only words the user has: riser, ring, Segment tool, network, end, join.
- It says what is true (not joined) and what to do. It does not say what the result is: the result shows at once (the ring goes, the hint goes, and the riser hint shows).
- Only the riser name is variable. A long name wraps with the paragraph (no cut, no ellipsis needed: a paragraph is not a list row).
- No tooltip. No `title`.
- `data-testid="props-not-joined-hint"`, element `<p className="mep-hint">` (same style as the other hints).

Texts that stay as they are: `No source yet...`, `Inferred from the only open end...`, `This segment is on the network of riser ...`, `Changing the network type retags...`. This task does not change the `No source yet` hint (it stays true: the network has no source on this level).

## 4. Place and order in the panel

### 4.1 Segment branch (one segment selected)

Order of the grey lines under the field "Solved capacity" (the first three exist today):

1. `props-at-most-hint` (`No source yet...`), if shown.
2. `props-direction-inferred-hint`, if shown.
3. **Slot 3, one of two (new): `props-segment-riser-hint` (joined) or `props-not-joined-hint` (not joined). Never both.**
4. The field "Network Type", and so on (unchanged).

The code in `PropertiesPanel.tsx` line 245 becomes one slot: the riser hint when it exists, else the not-joined hint when it exists.

Reason for the order: the user reads `at most 0` and `No source yet`, then the next paragraph says why the other levels do not reach this network. The not-joined hint sits in the same slot as the joined hint because both answer the same question: how does this network relate to a riser.

### 4.2 Why the two hints never show together

- The joined hint shows when the network holds a riser fitting of a riser that has a part on this sheet (`risersOfNetwork`) and the riser has spans.
- A ring is free only when its riser has no part on this level (finding 2). So the ring of the riser of the joined hint is never in the free list.
- Another riser of the same type can still have a free ring near the joined network (two risers in one shaft). Then both lines could be true. Decision (provisional, reason: noise): when the joined hint shows, the not-joined hint does not. Two risers side by side are common. A user who joined one riser did this on purpose. The second riser has its own check when the user selects a network that has no riser. This is rule 5 of section 2.
- Both hints are computed from the same selection, so the panel can test it in one place.

### 4.3 Fitting branch (one fitting selected)

Decision: **also show the hint for a selected fitting.** The user taps the dot at the start of the segment as often as the segment. Same function, same text, same style. Place: directly under `props-at-most-hint` (line 370) in the first section, before the section `props-riser-section`. Shown only when the fitting is not a riser fitting (`riserLines` is null): a riser fitting is joined by definition. The network is the network of the selected fitting (`fittingNetworkTypeId` already computes it; the same `computeNetworks` call gives the network). If the fitting is not on any network (no segment), no hint.

### 4.4 Several segments selected, rooms, circuits

No hint. A selection of several segments can span several networks, and the hint names one riser. The multi branch has no riser hint today either. Not applicable for rooms, circuits, panels.

## 5. Wireframe (Properties panel, selected segment, state unjoined and near)

The dock is resizable by the user. The numbers are lines of the paragraph. The hint is 11 px grey (`.mep-hint`), margin 0 0 8 px.

At 1600 px (dock about 420 px wide, as in screenshot D):

```
 Segment · segment-1
 ----------------------------------------------------------
 LENGTH                                   20000.00 mm
 SOLVED CAPACITY                              at most 0
 No source yet. Each number shows the largest flow for any source
 position. Numbers show different source positions. They do not add up
 at a fitting. An empty capacity counts as 0. Place source equipment to
 set the source.                                          <- existing, grey
 This network is not joined to riser Supply Air riser 1. Use the
 Segment tool. Click the end of this network next to the dashed ring.
 Then click the ring.                                     <- NEW, grey, 3 lines
 NETWORK TYPE                                  [Supply Air v]
 SHAPE                                         [Round v]
 ...
```

At 760 px (the dock is not wider than at 1600; the user may set it narrower): the same lines. The paragraph wraps to 4 or 5 lines. The fields below move down. Nothing is cut. The panel scrolls as it does today. At 1100 px: as at 1600.

Joined (for comparison, today): the slot shows `This segment is on the network of riser Supply Air riser 1. Select the riser fitting to see the connected total.`

Sections: no section is added. Major and minor: not applicable (a hint line inside the existing section).

## 6. State table

Row: the state of the selection and of the building. Column: what the user sees in slot 3 of the Properties panel.

| State | Slot 3 | Why |
|---|---|---|
| Unjoined, a fitting of the network within 60 pt of a free ring of the type | `props-not-joined-hint` with the name of the nearest ring | The case of the user. |
| Joined (the riser has a part in the network on this level) | `props-segment-riser-hint` (as today). No not-joined hint. | 4.2. |
| Far from every ring (every ring of the type farther than 60 pt) | nothing | A network that is not meant for the riser. |
| A second network of the type on the level, far from the ring | nothing | Same. |
| A second network near the ring of the first network that was joined | nothing (the ring is gone) | 2: the riser has its part on this level. |
| A level whose riser already has a part here (any network) | nothing for that riser (no free ring) | Finding 2. |
| Network of another type than the ring | nothing | Step 1 of the trigger. The tool would refuse it too (`takes only ...`). |
| No building file (the PDF is not in a building) | nothing | No rings exist (`buildRiserAnchors` needs the file and the sheet). L5: no riser concept without a building. |
| Page scale not set | nothing | `buildRiserAnchors` gives no ring without a scale. The tool toast says `HINT_NO_SCALE` when the user tries to join. |
| Level with missing data (a level of the riser with no PDF open or no summary) | the hint still shows if its trigger holds. Direction stays absent (D-B-94). | The hint does not read flow data. |
| Before "Solve flow" | the hint shows | The hint does not depend on Solve flow. It reads the file, the scene and the selection. |
| After "Solve flow" | the same | Same. |
| Selected fitting that is not a riser fitting, network unjoined and near | `props-not-joined-hint` in the fitting panel, under `props-at-most-hint` | 4.3. |
| Selected fitting that is a riser fitting | nothing (the section `props-riser-section` shows) | Joined by definition. |
| Several segments selected | nothing | 4.4. |
| Nothing selected | the panel shows `Select an element to see its properties.` (as today) | Unchanged. |
| Segment dragged or fitting moved while selected | the hint follows the new position (comes in range, goes out of range) | The hint reads the live position. The implementer must recompute on the scene change event that the panel already uses for the segment data, not only on a change of the selection id. |
| Undo of the join | ring and hint come back | Derived. |
| Riser deleted or detached from every level | no ring, no hint | Derived. |
| Riser renamed (Risers tab) | the text shows the new name | Derived. |
| Widths 1600, 1100, 760 px | the paragraph wraps, no cut | `.mep-hint` has no `nowrap`. |
| Error, loading, disabled | not applicable: the change adds no action and no async work | |

## 7. Journeys

Start of J1 to J5: web app, a building with Level 0 and Level 1, both PDFs open, scale set. Test scenario of the lead: Level 0 has two terminals with capacity 100 and 200, joined into one network, and "Make riser" on its end fitting (Supply Air riser 1). Steps count clicks. A click is one step. The setup (Level 0, Make riser) is "as in B7".

**J1: the path that failed, now with the hint. Goal: the user joins the segment on Level 1 to the riser. 3 clicks to join, 2 to read the result (plus 2 for Solve flow if the user wants it).**
Start: Level 1 shown, Select tool, the ring `Supply Air riser 1` visible after the first segment is drawn.
Drawing (what the user did, not a step of the fix): Segment tool, click on the ring position (start), click a point to the right (end), Escape.
1. Select tool, click the segment. Properties: `at most 0`, `No source yet...`, and below it the new hint with the name `Supply Air riser 1`. (2 clicks, the user does this anyway to look at the capacity.)
2. Click the Segment tool on the rail (1).
3. Click the end of the segment that is next to the ring (2).
4. Click the ring (3). The end snaps to the ring, a short segment appears, a toast says `Supply Air riser 1 attached on Level 1.` (existing text, the ring goes).
5. Escape, click the segment (2). Properties: no not-joined hint. The slot shows `This segment is on the network of riser Supply Air riser 1. Select the riser fitting to see the connected total.` and, with Solve flow (Networks tab, Solve flow: 2 clicks, or 0 for a user who solves anyway), the capacity `300` and the line `Inferred from the only open end...` (as in screenshot A).
Count: 3 clicks to join. 2 to read. The lead's count of 2 holds only when the Segment tool is still active (then 2 clicks).

**J2: the correct path (Draw from). No hint. 3 clicks, and 0 hints.**
1. Right-click the ring, choose `Draw from` (2 clicks). The ring goes, a fitting with the riser mark is at the ring, the Segment tool starts from it.
2. Click a point to the right (1). Escape.
3. Click the segment: Properties show the joined hint, never the not-joined hint (screenshot A).
Check: no `props-not-joined-hint` at any moment.

**J3: a plain network far from the ring. No hint. 0 extra steps.**
Level 1 has the plain network of J1 and a second network of the same type about 300 pt away from the ring. Select the second network: slot 3 is empty. (The first one shows the hint.)

**J4: no building file. No hint. 0 extra steps.**
Open a PDF that is not in a building. Draw a segment of any type. Select it: no hint. No ring is on the canvas.

**J5: a repeated action, 3 times (L3). 9 clicks to join, 3 reads.**
Three risers (Supply Air 1, Supply Air 2, Supply Air 3) on Level 0, each with its end fitting. On Level 1 the user draws three plain segments, each started next to a ring (the rings are at least 150 pt apart). For each segment: select it (1), read the hint with the right name, Segment tool (1), click the end (1), click the ring (1), Escape. After the third join no ring is on the canvas and no hint shows for any segment. The names in the three hints are the names of the three nearest rings.

**J6: empty start. 0 extra steps, shows finding Q2.**
Level 1 has no segment. The ring is not visible (D-B-63), so the user sees no place to start. The user draws any segment of the type (2 clicks). Now the ring is visible. The user selects the segment: if it is near the ring, the hint shows. If it is far, nothing shows and the user must find the ring by its position. See Q2.

## 8. Not in this task

- A button "Join to riser" in the Properties panel or in the context menu. A join needs data decisions (which fitting becomes the part; moving the fitting to the ring position with the 0.5 mm conflict rule; the scale check; the type check; what happens to a second network). It also gives the user a second way next to drawing into the ring. Open idea for a later part. Not designed here.
- A change to the Segment tool (Q1, Q3 below). It is a `packages/render` change.
- A hint in the Risers tab on a riser that has only one level (`No arrows. This riser has one level.`). It is true, and a riser with one level is normal while the user has not drawn the other level.
- A change to the text `No source yet...` for an unjoined network.
- A distance rule that depends on the zoom.
- A hint for a segment that ends at a stamp port near the ring (no fitting). The user draws from a riser fitting, not from a port.

## 9. Platform table

| Platform API | Web test fake | Real platform | What the fake hides | Windows step (one PC) |
|---|---|---|---|---|
| None. The change reads the building file, the scene and the selection that are already in the app. It has no file picker, no drag and drop, no path, no save. | n/a | n/a | Nothing. | One check on a real mouse is useful but is not a platform API test: 1. Do J1 on a real PDF at zoom about 25 % and about 100 %: place the start click by eye on the ring and read the hint. A real click lands a few pixels from the ring centre. The hint must show at both zooms. |

## 10. Checks for the journey tester

Real DOM clicks in the real web store, one Chromium page, at 1600 and 760 px (and 1100 once). Use the scene API only for setup and for reading. Each new check fails before the change (it looks for `props-not-joined-hint`, which does not exist before).

1. J1 from the recorded path: draw Level 0 (two terminals 100 and 200, joined, Make riser). On Level 1 draw the segment with a real start click on the ring. Select it. The element `props-not-joined-hint` exists and its text is exactly `This network is not joined to riser Supply Air riser 1. Use the Segment tool. Click the end of this network next to the dashed ring. Then click the ring.` The element `props-segment-riser-hint` does not exist.
2. J1: follow the hint with real clicks (Segment tool, the end, the ring). The toast shows. Select the segment again. `props-not-joined-hint` does not exist. `props-segment-riser-hint` exists. Solve flow: the capacity is 300 and the Properties show the inferred hint. The ring is gone. In the Risers tab, the riser has 2 levels. Read the arrows.
3. J1 at zoom 0.25 and zoom 1: the start click is placed on the ring by eye (within about 3 screen px). The hint shows at both zooms. Change the zoom while the segment is selected: the hint stays (it is not zoom dependent).
4. Distance: drag the end fitting (or draw a new network) at about 10 pt, 50 pt, 100 pt and 300 pt from the ring. The hint shows at 10 and 50, and not at 100 and 300. (The unit test of the function covers 59, 60 and 61.) Drag the fitting out of range while the segment is selected: the hint goes. Drag it back: it comes.
5. J2: Draw from. No `props-not-joined-hint` at any time, also directly after the Draw from click.
6. J3: a second network far away: no hint.
7. J4: no building: no hint, no ring. A PDF in a building but with no scale: no hint.
8. J5: three risers and three plain segments; each hint names the nearest ring; after the three joins no hint and no ring. Two rings both within 60 pt of one network: the hint names the nearest one; after its join the hint names the other or goes.
9. Selected fitting: select the start fitting of the unjoined segment: the hint shows in the fitting panel under `props-at-most-hint`. Select a riser fitting: no hint, the riser section shows.
10. Several segments selected (Shift): no hint.
11. Types: run J1 with a supply type and with a return type. The text is the same except the riser name.
12. Order: with `No source yet` shown, the new hint comes after it and after the inferred hint when that shows, and before the field `Network Type`.
13. Before Solve flow: the hint shows. After Solve flow: the same.
14. Undo the join (rail Undo): the ring and the hint come back. Redo: they go.
15. A riser name of 80 characters: the paragraph wraps, no cut, no horizontal scroll in the panel. 760 px and the narrowest dock: the same.
16. A no-flag run (no flag in the URL).
17. Screenshots: the Properties panel with the hint at 1600 and at 760 (unjoined), the same segment joined, the canvas with the ring and the segment, the fitting panel with the hint.

## 11. Open questions

Questions for the director. None changes the data model. Q1 to Q3 are findings about the Segment tool and are not part of this task.

1. **Q1: should a START click of the Segment tool on a visible ring join the riser, like the end click does?** (`drawSegmentTool.ts`, `dragSnap.ts`: the ring snap is only for a pending end.)
   - A (recommended): yes. A start click on a visible ring snaps to the ring, makes the fitting at the ring and emits `riserAttachRequested`, as the end does. The user's first path then joins with no hint. The cause of the report goes away. Cost: a tool change in `packages/render` with its tests (a pending start, the refusal texts, the type check on a start with a different active type).
   - B: keep the tool as it is. The hint is then the only guard.
   - The hint stays in both cases: old drawings, a fitting moved by hand, and a click that misses the snap radius still give an unjoined network.
2. **Q2: a ring shows only on a level that has a segment of the riser type (D-B-63). On an empty level the user cannot see where to start.** (Screenshot `-level1-empty`; J6.) The first segment that the user draws plain makes the ring appear, after the fact.
   - A (recommended): show the ring also while the Segment tool is active and the active network type is the type of the riser. No clutter for other types and no change for other tools.
   - B: show the rings of all risers on every level. More clutter on a level with many risers.
   - C: keep, and rely on the hint and on the Risers tab row `Go to`.
3. **Q3: a fitting within 0.5 pt of a ring.** Way 1 does not join and makes a zero-length segment (finding 5). (Wrong: a real click does reach this state, see 12.1. Finding F2 of 12.7.) Recommendation: in the tool, send `riserAttachRequested` also when `joinAnchor` is null because a fitting is at the ring, and refuse a segment that starts and ends on one fitting. A small change in `packages/render`. Not needed for the hint.
4. **Q4: NEAR_RING_PT = 60 pt (provisional).** Options: 60 (recommended: above the ring hit radius at zoom 0.25), 100 (more hints at very small zoom, more false hints), or a value in real units (for example 1 m: depends on the page scale, so it gives different distances on paper). Recommendation: keep 60 and look at it again after the Windows test.
5. **Q5: the hint for a selected fitting (section 4.3).** Provisional: yes. Alternative: segment only. Recommendation: keep yes (one more line of code, the same function).
6. **Q6: the not-joined hint does not show when the network is already joined to another riser (4.2).** Provisional: yes, suppress. Alternative: show both lines. Recommendation: suppress; the case of two risers in one shaft is real and the second line would be noise.
7. **Q7: a button "Join to riser" (idea only).** Not designed. A later part needs a data decision: which fitting becomes the part, and how it moves to the ring.


## 12. Addendum: the end lies on the ring

Source: the journey test and a probe in the browser (the tester got 0.47 pt at zoom 1, 0.24 pt at zoom 2 and 0.09 pt at zoom 4 for a real start click on the centre of the ring). This section corrects finding 5 and Q3 of this spec. Where this section and an earlier section differ, this section wins. Section 13 changes the texts of 12.3 after the UI review.

### 12.1 Correction of finding 5 and Q3

- **The state is reachable and common.** A real start click on the centre of the ring puts the start fitting 0 to 0.5 pt from the ring. Finding 5 said that a real click cannot reach it. That was wrong.
- **Way 1 does not work in this state.** The Segment tool end click on the ring makes a zero-length segment, joins nothing, and the panel then says `This network has a loop and no source`. So the hint of section 3 (way 1) is wrong for a fitting that is within 0.5 pt of the ring. This state needs its own text (12.3).
- **Way 2 (the ring menu, "Draw from") does not work for most clicks.** The ring menu opens only in a band of 12 to 16 screen px from the centre of the ring. Inside the band the menu of the fitting opens ("Make riser", and a "Draw from" that joins nothing). See F3 and section 13.
- Q3 changes from "not needed for the hint" to a finding of high severity (F2).

### 12.2 Trigger of the second variant

Use the same inputs as section 2 (the free rings of the type, the fittings of the network on the shown page). One more step after step 4 of section 2:

1. Take the nearest counting ring (section 2, step 4). Call its distance to the nearest fitting of the network D.
2. If D is more than 0.5 pt and at most 60 pt (NEAR_RING_PT): show the **first text** (section 3).
3. If D is at most **ON_RING_PT = 0.5 page pt**: show the **second text** (12.3). The test is `<=`, the same tolerance as `riserAnchorFittingId` and the tool (`<= 0.5`). The constant has its own name and a comment that points to the scene tolerance. The implementer reads the scene constant if it is exported. If not, one named constant and a unit test must fail when the two numbers differ.
4. The choice depends on the nearest ring and on the nearest fitting of that ring only. If a second fitting of the network is also near the ring, D is still the smallest distance.

The pure function returns the name and the variant (`'near'` or `'on'`), or null.

### 12.3 The second text, word for word (final, from section 13)

```
This network is not joined to riser {name}. The end of this network lies on the ring. Drag this end a short way away from the ring. The hint then shows how to join it.
```

Example: `This network is not joined to riser Supply Air riser 1. The end of this network lies on the ring. Drag this end a short way away from the ring. The hint then shows how to join it.`

- Four short sentences. The first has 9 words and the name. The other three have 9, 12 and 8 words. Each instruction has one action.
- It says what is true (the end lies on the ring) and what to do with a control that exists today (drag the end with the Select tool). It does not name a menu that fails (13.1).
- Same words for every network type (D-B-113). Words that the user has: riser, ring, network, end, drag, hint.
- Same element: `<p className="mep-hint" data-testid="props-not-joined-hint">`. **No new test id and no `data-variant`.** The two variants differ by the text. The tests read the text.
- The place in the panel, the order against the other hints, the fitting branch and the multi-selection rule are the same as in section 4.

### 12.4 State table rows (these replace the first row of section 6)

D is the smallest distance from the nearest counting ring to a fitting of the network.

| State | Slot 3 | Why |
|---|---|---|
| D from 0 to 0.5 pt (the end lies on the ring) | `props-not-joined-hint` with the second text (12.3) | Way 1 would make a zero-length segment. The ring menu does not join for most clicks (F3). A drag of the end moves D above 0.5 pt, then the first text shows. |
| D over 0.5 pt and up to 60 pt (a near miss) | `props-not-joined-hint` with the first text (section 3) | The Segment tool way works. |
| D over 60 pt | nothing | Far from every ring (section 6, row "Far from every ring"). |
| The user drags the end from 0.3 pt to 25 screen px, or back | the text changes from the second to the first text, or back | The hint reads the live position (section 6, row about moving). |
| Selected fitting at 0.3 pt from the ring | the second text, in the fitting panel under `props-at-most-hint` | Section 4.3. |

All other rows of section 6 stay.

### 12.5 Journey J1b (the common path of the user)

Goal: the user joins the segment that starts on the ring centre. 1 drag and 3 clicks to join, 2 more to read. Start as in J1: the Select tool, Level 1 with the plain segment whose start fitting is 0.1 to 0.5 pt from the ring.
1. Click the segment (1). Properties: `at most 0`, `No source yet...`, then the second text with the riser name.
2. With the Select tool, drag the end fitting next to the ring about 25 screen px away (2). The text changes to the first text.
3. Click the Segment tool on the rail (3), click the end next to the ring (4), click the ring (5). The ring goes. The toast `Supply Air riser 1 attached on Level 1.` shows.
4. Press Escape, click the segment (2 more steps to read): the slot shows `This segment is on the network of riser Supply Air riser 1. ...`. No not-joined hint.
After "Solve flow" the capacity is 300 with the inferred hint, as in J1.
Count: 5 steps to join (select, drag, tool, end, ring). One drag is the extra cost of the on-ring state. F1 and F2 remove it.

### 12.6 Additions to the checks of section 10

18. **Distance 0 and 0.4 pt.** Put the start fitting at 0 pt and at 0.4 pt from the ring (the scene API is allowed for setup). Select the segment. In both cases the text of `props-not-joined-hint` is exactly the second text. At 0.5 pt too (the boundary is inclusive). At 0.6 pt and at 10 pt the text is exactly the first text. At 61 pt there is no hint. This check fails before the change (no element).
19. **A real start click on the centre of the ring, at zoom 1, 2 and 4.** The distance that the scene reports is 0 to 0.5 pt (the tester recorded 0.47, 0.24 and 0.09 pt). The text is the second text.
20. **The instruction works.** Follow the second text with real mouse moves: drag the end fitting about 25 screen px away from the ring with the Select tool. The first text shows. Then follow the first text with real clicks (Segment tool, the end, the ring). The toast shows, the ring is gone, the joined hint shows and `props-not-joined-hint` does not exist. Solve flow gives the capacity 300 and the inferred hint. Undo of the join brings the ring and the first text back. Run at zoom 1 and at zoom 0.25 (see 13.3).
21. **The text does not tell a way that fails.** With D at most 0.5 pt, the first text must not show. With D over 0.5 pt, the second text must not show. The word "Draw from" and the word "centre" are in no hint text.
22. **Move between variants.** Drag the end fitting from 0.3 pt to 25 screen px and back with real mouse moves. The text changes with the position. No stale text.
23. **Windows step 1 of section 9** also covers this variant: a real click on the centre of the ring at about 25 % and 100 % zoom; read which text shows. Follow the text that shows. Both texts must lead to a joined riser.

### 12.7 Findings for the director (packages/render, not this task)

- **F1 (high; this is Q1, raised in severity).** A start click of the Segment tool on a visible ring should join the riser. This is now the common path: a real start click on the centre of the ring gives a fitting 0 to 0.5 pt from the ring. The user does what the ring invites, and the join does not happen. Recommendation: do F1 in the next part. The hint then stays for old drawings and for fittings moved by hand. Q2 (ring on an empty level) stays open.
- **F2 (high; this is Q3).** A click on the fitting that is already the start must not make a segment (a segment from a fitting to itself). When the click is on a free ring and a fitting lies at the ring, the tool should send `riserAttachRequested` for that fitting. Today the zero-length segment joins nothing and the panel says `This network has a loop and no source`. Recommendation: refuse the zero-length segment in all cases, and send the attach for the ring case.
- **F3 (medium, now also the reason for the second text).** The ring menu opens only in a band of 12 to 16 screen px from the centre of the ring. Inside the band the menu of the fitting opens: "Make riser" (a second riser at the place of the first, which is wrong) and a "Draw from" that joins nothing. Recommendation: when a free ring and a fitting are at one place, the ring menu wins ("Draw from" of the ring only), and the fitting menu does not offer "Make riser". After F3 the second text can name the ring menu again.
- If F1 and F2 are done, the second text is needed only for old drawings.

## 13. Decision after the UI review

### 13.1 What changed and why

The UI review and a browser probe (zoom 1 and 0.25) found:
- The way "right-click the ring a little off its centre, choose Draw from" fails for most clicks (F3). The old second text sent the user into a menu that does not join. **The old second text is removed.**
- Verified instead: dragging the end fitting with the Select tool about 25 screen px away moves D above 0.5 pt. The hint then switches to the first text. The first way (Segment tool, the end, the ring) then joins the riser (toast `attached`, ring gone, joined hint shows).
- The old first text had two long sentences with a colon and a list of two actions. The new texts use one action for each sentence (STE: 20 words or less, one instruction for each sentence).

### 13.2 The final texts (word for word)

First text (D over 0.5 pt and at most 60 pt):
`This network is not joined to riser {name}. Use the Segment tool. Click the end of this network next to the dashed ring. Then click the ring.`

Second text (D at most 0.5 pt):
`This network is not joined to riser {name}. The end of this network lies on the ring. Drag this end a short way away from the ring. The hint then shows how to join it.`

Sections 3, 5, 7 (check 1), 10 (check 1), 12.3 to 12.6 carry these texts. The trigger of 12.2 does not change. The test id does not change. The place in the panel does not change.

### 13.3 Risk to check (not decided here)

"A short way away" and the check "25 screen px" give a different distance in page pt at each zoom: about 25 pt at zoom 1 and about 100 pt at zoom 0.25. At zoom 0.25 that is over NEAR_RING_PT = 60. Then the hint would go, not switch to the first text. The probe said it switched at zoom 0.25. The tester must read the distance in pt after the drag at zoom 1 and at zoom 0.25 and write it in the report. If the hint goes after a drag of 25 screen px at zoom 0.25, it is a friction: the user sees no way out. Fix options for the director: (a) NEAR_RING_PT = 100 (Q4); (b) change the second text to "a few pixels"; (c) F1 and F2 (the user then never reaches this state). Recommendation: (c) first, then (a) if the Windows test shows the friction.

### 13.4 Changes to the open questions

- Q3 is replaced by F2. Q1 is replaced by F1. The text of 12.7 is the current version.
- Q4 gets the risk of 13.3.
