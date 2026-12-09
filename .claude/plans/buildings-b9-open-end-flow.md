# B9: flow direction from one open end (and across levels)

Status: **planned 2026-12-08, audited and domain checked the same day (changes folded in; decisions D-B-147 to D-B-153).** Stream `buildings`, part id `B9`. Branch: `worktree-buildings-b8` (it holds master 0d98510 and has the allow rules; no new branch name). B8 (riser arrows) is on `master`.

## 1. What the user asked (2026-12-08)

1. The riser arrows should be set automatically also when the network has open ends. Today they appear only when a source equipment (or a main level set by hand) exists.
2. The flow between levels is not propagated well. Scenario: on Level 0 two terminals with capacity, segments that join into one segment, the end of that segment has a riser up. On Level 1 one segment runs from the riser fitting. "Solve flow" on Level 0 shows the capacity and the direction. "Solve flow" on the segment of Level 1 shows no capacity and no direction. The user says the flow from the level below can only go one way.

## 2. Findings of the investigation (director, 2026-12-08)

Facts that an agent reproduced in the real web store (scripts in the scratchpad `flow-diag/`, not committed):

- `solveFlow` in `packages/core/src/flow.ts`, "highest" branch (lines 182 to 216): when a network has no source, it gives capacity numbers but never sets `segmentDirection`. This also holds when exactly one possible source exists (K = 1). A single level with one open end and no riser shows capacity and no arrowhead. This is decision D-B-95 (provisional, set by the director in B7).
- `solveBuildingFlow` in `packages/core/src/building-flow.ts` (lines 306 to 339): a group with no equipment and no main level set by hand goes to the "highest" result. It gets no `sourceLevelId` and no `towardSource`. So `riserSpanDirections` returns `unknown` for each span (`riser-arrows.ts` line 36). The ring arrows and the Risers tab show nothing.
- Joined riser, K = 1 (one open end on Level 1): Level 0 shows 150, 100, 50 and no arrowhead. Level 1 shows 150 and no arrowhead. The Risers tab says "No arrows yet: no source level."
- A main level set by hand on Level 1 gives correct ring arrows, but the segment on Level 1 still has no direction.
- The exact symptom of the user (Level 1 shows "0" and no direction) appears only when the riser fitting on Level 1 is not a member of the riser, or when the summary of Level 1 is missing. Then Level 1 is a network with two open ends: this is truly ambiguous. **The investigation built its setup with the scene API, not with the real "Make riser" and "attach" clicks. It is not known which state the user reached.**
- Truly ambiguous, keep as now: two or more possible sources (K >= 2, "at most"), no possible source (K = 0), a loop, a missing level, two levels with source equipment (D-B-77, D-B-101), two hand-set main levels that disagree.
- A riser fitting in the middle of a run on one level (degree 2, `midRun`) keeps the highest rule off (D-B-106). Keep: no direction.
- One equipment source plus open ends: the equipment wins. Keep.
- Audit 2026-12-08 (must fix, now in section 3): the one-open-end test must hold for the whole group. A riser fitting that has no input goes into `notOpenEndIds` (its far side is not counted), and a missing, unlinked or unread level gives group state `unknown`. In both cases the level has K = 1 on its own, but the group is not known. Then there is no direction (D-B-94).

## 3. Rule (the change)

A group of one network has exactly one possible source when the whole group (all levels, and the sides beyond riser fittings that have stored summaries) has exactly one open end, no loop, no equipment source, and no hand-set main level. Then that open end is the source in the sense of the flow solve: it is the root. The capacity numbers do not change (they are already exact for K = 1, D-B-104 B). New:

1. `solveFlow` sets `segmentDirection` (toward the root, as everywhere in `flow.ts`) when the highest rule has exactly one root.
2. `solveBuildingFlow` sets `sourceLevelId` (the level that holds the open end) and `towardSource` on every span for such a group. The group keeps `highest`, role `open` and `atMost` false.
3. Everything that reads `sourceLevelId` and `towardSource` works without change: `riserSpanDirections`, `riserRingArrows`, the ring arrows on the canvas, the Risers tab diagram, the segment arrowheads (the sense of the network type still applies: a supply type points away from the root, a return type toward it).
4. For K >= 2 and K = 0 nothing changes: capacity numbers as today, no direction, no arrows.
5. Guard in `flow.ts`: the direction is set only when no marked riser fitting of the network is in `notOpenEndIds`, and `riserSides` holds the side of every marked fitting. In `building-flow.ts`: only for a group whose state is not `unknown` (no missing or unlinked level, no unread summary, no loop warning, no `midRun`).
6. The group gets a derived field `sourceKind: 'equipment' | 'handset' | 'openEnd'` (not stored), so the screens can mark an inferred direction (D-B-150).

Wording stays neutral (D-B-113). The Risers tab box for such a group reads "Away from <level>" or "Toward <level>" as in B8. The source of the direction is the open end, not an equipment: the box adds "· from the open end" instead of "· from the flow solve" (UX designer decides the exact text).

## 4. Decisions

- **D-B-147 (provisional, changes D-B-95 and D-B-111):** A network with exactly one open end (K = 1) gets a direction and riser arrows. The user asked for this. D-B-95 ("in the highest mode segmentDirection is null") holds for K >= 2 only. D-B-111 ("Main level: none yet (no source level)") holds for K = 0 and K >= 2 only; for K = 1 the main level is the level of the open end.
  - A (recommended, built): as in section 3.
  - (A guess "arrow also for K >= 2 on one level" was dropped: it breaks "at most".)
  - It also changes D-B-77 step 3 ("else no unique source") for K = 1: the source order is hand-set level, then equipment, then the one open end.
- **D-B-150 (provisional, from the domain check, "must fix"):** A direction that the app infers from the one open end is marked "inferred" for every network type alike (neutral, D-B-113): the ring arrows and the arrows in the Risers tab look different from an arrow that comes from equipment or from a main level set by hand (the UX designer picks the look, for example a hollow head), and the Risers tab box says "Inferred from the only open end. Check it." Reason: an arrow from a dead-end stub looks as sure as an arrow from equipment, and a half-drawn network has one open end at the pen tip.
- **D-B-151 (for the user):** Does the app give no inferred arrow for some network types? The domain checker says the single open end is wrong for hydronic networks (a closed loop, and the library has no return-water type), gravity drains (a vent, or a pumped drain) and containment (conduit, cable tray: no flow sense). Your earlier rule D-B-100 says all types alike.
  - A (recommended, built): all types alike. The "inferred" mark of D-B-150 warns. The user can copy a type and set Return (D-B-127 A).
  - B: no inferred arrow for conduit, cable tray, branch circuit and feeder, and for chilled and heating water until return types exist (type-specific behavior).
- **D-B-152 (for the user, file content):** A closed level (stored summary) that holds a loop and one open end would show arrows, and the arrows go away when you open the level (the live solve sees the loop). The stored summary has no loop data today.
  - A (recommended, built): accept this gap; no change to the stored summary. Report it in the test script.
  - B: write a loop warning into the stored summary (`entry.warnings`, an existing optional field, no schema step); old summaries get it after a new read ("Read summaries now").
- **D-B-153 (provisional):** The Excel takeoff columns "Flow direction" and "Source level" read the same source as the screen for a K = 1 group, so the file and the screen agree. T01 reports how big the change is (`riser-quantities.ts` lines 121 to 130 use `deriveRiserFlow`, not `towardSource`). If it is not small, the takeoff stays as it is and the Excel says "Not known yet" for K = 1: report it.
- **D-B-148 (provisional):** For a K = 1 group the open end is shown as the main level in the Risers tab only as a direction word, never as a changeable setting (the select "Source level" keeps "From the flow solve"). Hand-set main level still wins (D-B-77 order stays: hand-set, equipment, one open end).
- **D-B-149 (domain; the checker answered 2026-12-08):** Holds for supply air, return air, exhaust air, domestic cold water and fire standpipes. Fails or needs a safeguard for hydronic return pipes, gravity and pumped drains, and containment and electrical types: see D-B-150 and D-B-151. The capacity sum is the same for supply and return (a plain sum, not a design flow for water, waste and electrical: out of scope). Original text: ** Is "the single open end is the root" right for every network type? For a supply type the open end is the source (the flow goes away from it). For a return, exhaust or drain type the flow goes toward the open end, which is the outlet. The capacity is a subtree sum toward the root in both cases, so the numbers are right. The direction word follows the flow sense of the type (B8). The domain checker confirms, or names a type where an open end is not a source or an outlet (for example a dead-end stub).

## 5. Tasks

One task lead for each task. `ux-designer` first for T03. Tests first for core.

### B9-T01 (core): the direction from one open end

- `flow.ts`, highest branch (lines 209 to 216): when `highest.roots === 1`, set `segmentDirection` for every segment. `highestFlow` returns `sides[segmentId].a/b.roots` (`flow-highest.ts` line 139): the side with roots above 0 is upstream; the segment direction is `'BtoA'` when the `a` side is upstream, else `'AtoB'` (same convention as line 254). A root on a riser-side node (the open end is beyond the riser fitting) gives the direction toward the riser fitting. `flow-highest.ts` needs no change. Guard of section 3, point 5. Do not change K >= 2 and K = 0.
- `building-flow.ts`: in the `candidates.length === 0` branch (lines 306 to 320; the `continue` at about 327 to 339 skips `solveBelow`, the only place that sets `towardSource`, line 368). When the highest result has exactly one root and the group state is not `unknown`: `sourceKey` = the one node with `openEnds` of 1, `sourceLevelId` = `node.levels[0]` (the same limit as equipment, line 304; say so in the doc comment), a second pass that sets only `towardSource` on each span, `edge.capacity` kept from `highest`, role stays `open`, `atMost` stays false. Add `sourceKind` (section 3, point 6). A hand-set main level and equipment keep winning.
- Tests first: the scenario of the user (two terminals, one riser, one open end on the upper level), the same with the open end on the lower level, three levels with the open end in the middle level, a group of two risers, K = 1 across a stored summary (level closed), a riser fitting with no input (no direction), a missing level (no direction), K = 2 (still no direction), K = 0, a loop inside a level (no direction), a mid-run riser fitting (no direction), two equipment levels, a hand-set main level, a root beyond a riser fitting (`riser-side` node), a supply and a return type.
- Tests that pin the old behavior and must change: `building-flow.test.ts` lines 759 to 770 (Example 3) and 1106 to 1127; `building-flow.test.ts` lines 988 to 1000 (`riserFlowInputsOf` Example 3: stays green only if the role stays `open`); `riser-arrows.test.ts` lines 189 to 199 (Example 3); `packages/render/src/flowArrow.test.ts` about lines 149 to 175 ("a null direction for a network with no source", it is a K = 1 case); `packages/ui/src/riserCapacity.test.ts` lines 760 to 777 ("none yet (no source level)"); the check `.claude/roadmap/work/b7-t09c2b-journey-3-k1.mjs` (line 9 expects that text). Stay green (K >= 2): `flow.test.ts` lines 1000 and 1256, `flowNoFlag.test.ts` line 69, `riserFlowInputs.test.ts` line 250. Check each one; do not assume.
- Excel takeoff (D-B-153): `riser-quantities.ts` lines 121 to 130 read `deriveRiserFlow` (`riser-flow.ts` lines 30 to 45), not `towardSource`. Make the columns "Flow direction" and "Source level" follow the group for K = 1 if the change is small; if not, leave it and report it.

### B9-T02 (ui): the screens follow

- `riserCapacity.ts` (`mainValue`, around lines 180 to 185), `riserInfo.ts` (around lines 89 to 109; the word "from the flow solve" is wrong for an inferred direction), `packages/ui/src/components/BuildingRisersPane.tsx` (around line 289): a K = 1 group has a main level now. The Risers tab box says "Inferred from the only open end. Check it." and the ring arrows and the diagram arrows look different when `sourceKind` is `openEnd` (D-B-150). The `ux-designer` picks the look and the words (same for every type, D-B-113) and decides if the segment arrowhead needs the mark too. Update the texts and the tests (`riserCapacity.test.ts`, `riserInfo.test.ts`, `riserDiagram.test.ts`).
- The segment arrowheads and the overlay: check that `syncFlowLabels` draws the arrowhead for a segment with a direction in a highest result (it should, it reads `segmentDirection`). The flip of B8 (supply = away from the root) applies.
- Browser check in the real web store with real DOM inputs: the scenario of the user; select the segment on Level 1; Networks tab; Solve flow; the numbers, the arrowhead, the ring arrows on both levels and the Risers tab. Both a supply type and a return type. One no-flag check.

### B9-T03 (ui, screen): the real click path and the "not joined" hint

- The user answered on 2026-12-08: they drew the segment on Level 1 starting from the riser fitting (not into the ring). They report that Level 1 then showed no capacity and no direction. The investigation of the director saw the capacity (150) and no direction in the joined case, so the user's state may differ (for example a level whose summary or flow was not read yet, or a fitting that is not a member). Reproduce this exact path first.
- First reproduce the scenario of the user with the real clicks: draw the network on Level 0, "Make riser" on the end, open Level 1, draw a segment from the ring (attach by drawing into the ring) and then without attach (a plain fitting near the ring). Report what the user sees in each case (capacity, direction, ring, Risers tab). The scene API setup of the first investigation is not enough.
- If a state exists where a segment ends at a riser ring but the riser has no member for that level and the screen shows "0", "No source yet" or "at most 0" with no explanation, add a short hint (UX designer writes the text, neutral words) and a way out. If no such state exists, say so and add nothing.
- Run the real-click check also with no building file loaded and with a missing level (no direction there, D-B-94).
- `ux-designer` first, `journey-tester` and `ui-reviewer` last.

- Result of T03 (commit 6f0d85c): the cause of the user report is that the segment on Level 1 was NOT joined to the riser. A start click of the Segment tool on the ring makes a plain fitting (`drawSegmentTool.ts` line 79: the ring is read only for a pending end). The ring stays on screen, so the segment looks joined. Level 1 then holds an isolated network: "at most 0", no direction. T03 added a hint in the Properties panel ("This network is not joined to riser R. ..."). T01 and T02 code is correct in all joined cases (capacity 300, inferred direction, with a stored summary too).

### B9-T05 (render): a start click on a free ring joins the riser

- Cause fix for the user report, from the findings of T03. All in `packages/render` (and its tests, a browser check):
  - F1: a START click of the Segment tool on a visible free ring of the same network type joins the riser, like the end click (`drawSegmentTool.ts` lines 79 to 186, `ringAt` only for `pendingStart`; `dragSnap.ts` line 31).
  - F2: a click on the fitting that is already the start of the pending segment makes a zero-length segment and sends no `riserAttachRequested` when the point is on a free ring (`drawSegmentTool.ts` line 135: `joinAnchor` is null when a fitting lies within 0.5 pt). Send the attach event for that fitting and make no segment.
  - F3: a right-click on a free ring that has a fitting within 0.5 pt opens the fitting menu (scene.ts about line 1070). The ring menu must open there too.
  - F4 (user answer D-B-159 = A, 2026-12-09): while the Segment tool is active with the riser network type, the ring shows on a level with no segment of that type. With another tool or type, D-B-63 stays.
- The hint of T03 stays (old drawings, moved fittings).
- Result of T05 (commit d09d1b6): done. F1 to F4 built. The join is made when the segment is made (second click). A start click on a ring of another type is refused (D-B-160). A nearer fitting or port wins for a start click (D-B-162). Render 171, ui 1400, core 2732 passed. b9-t05-check 56 passed at 1600 px and 760 px.
- Open from T05: Redo after Undo of a join does not restore the riser member (F-B9-T05-1). Planned as B9-T06.

### B9-T06 (ui or render): Redo re-attaches the riser member

- Undo of "draw segment + join" removes the segment and the member. Redo brings the segment back and the riser stays unjoined (`scene.ts` `emitRiserFittingChanges` reads only fittings that are still marked). The end click and "Draw from" have the same gap. Fix: send the attach again on Redo. Tests, real-click check (draw, Undo, Redo).
- Result of T06 (commit e80b9ca): done. The scene keeps the mark of an undone riser fitting (`UndoneRiserMarks`) and sends `riserAttachRequested` when Redo brings the fitting back. Render only. b9-t06-check 44 passed (23 failed before). Open: F-B9-T06-1 (a guard in `useBuildingRisers.ts` onAttach when the fitting context is null). Accepted: Redo after a page or document switch stays unjoined (the T03 hint shows it).

### B9-T04 (Windows test script and records)

- Status: done (commit 61b36cc). Test script: `.claude/plans/buildings-b9-test.md`. The Excel string says "Inferred from the only open end". The old check `b7-t09c2b-journey-1` also failed on master 0d98510 (old text); fixed, 31 of 31. Part B9 state `done`: waiting for the Windows test and the word of the user to merge.

- A short test file `.claude/plans/buildings-b9-test.md` (or a part in `buildings-b8-test.md`): the scenario of the user step by step, supply and return, K = 2 stays unknown, the Risers tab words, hand-set main level wins. Ledger events, dashboard mirror, screenshots to the dashboard, plan status.

## 6. Out of scope

- A change to the capacity numbers.
- Directions for networks with two or more open ends.
- B5 (shared coordinate system).
- The Direction select of the Risers tab (D-B-146).

## 7. Risks

- A network that grows: one open end today, so an arrow today. The user adds a second branch with an open end: the arrows go away (K = 2). This can look like a flicker. The Risers tab box says why ("No arrows yet: more than one open end" or the existing text). T02 checks the words.
- A dead-end stub is an open end. A drawing with one real source-less trunk and one forgotten stub gets K = 2 and no arrows: correct and visible.
- A group where the single open end is on a level that is not open: the stored summary of that level must carry the open end count. T01 tests this with a stored summary.
- No file format change: no new stored field (`sourceKind` is derived). The stored summary stays as it is (D-B-152 A). If a task needs a new stored field, stop and ask the user.
- The library has no return-water type and no sprinkler type (domain check). Not in this part. Mention it in the test script.
