# UX spec B9-T02: the screens show an inferred direction

Small change: words and a look in screens that exist. No new control, no new dialog, no new section. Read for this spec: `.claude/plans/buildings-b9-open-end-flow.md` (sections 1, 3, 4, 5, 7), `building-flow.ts` (lines 258 to 348), `riser-arrows.ts`, `riserInfo.ts`, `riserCapacity.ts`, `BuildingRisersPane.tsx` (lines 440 to 700), `riserDiagram.ts` (lines 225 to 270), `BuildingRisersDiagram.tsx`, `riserArrowShapes.ts`, `riserArrowMarks.ts`, `scene.ts` (drawRiserArrows, syncFlowLabels), `flow.ts` (FlowResult), `flowArrow.ts`, `riser-quantities.ts`.

Kept decisions: D-B-113 (same words for every network type), D-B-147 (K = 1 gets a direction), D-B-148 (the select "Source level" keeps "From the flow solve" and has no open-end choice; a hand-set main level wins and shows no inferred mark), D-B-150 (an inferred direction is marked the same way for every type), D-B-151 A (all types alike), D-B-122 (arrows scale with the zoom), D-B-131 (arrow geometry).

Words in this spec. K is the number of open ends of the whole riser group. "Inferred" means: the app guesses the direction from the only open end. An open end is the end of a duct or pipe with nothing connected to it (the user's own word, see `buildings-b7-test.md` line 16; no screen text used it before B9).

## 0. Findings from the code (they decide some texts)

1. **K = 0 and "no data" give the same text today.** `highestSourceOf` gives null for K = 0, for a level with no data, for a level with a mid-run riser fitting and for a missing summary. All of them give the warning "no source level" and group state `unknown`. So the UI cannot say "no open end" and be true. Decision: keep `no source level` for these cases (see texts 2.1).
2. **"none yet (no source level)" now means one thing only.** The group has state `ok`, no `atMost` and no `sourceLevelId`. After T01 this is a K = 1 group where a marked riser fitting is not a member of a span (guard `allMarkedFittingsJoined`). The text is not wrong, but it does not tell the user why. That is the "not joined" case of B9-T03. This task does not change it.
3. **`atMost` means K >= 2** (`highest.roots >= 2`, no equipment, no hand-set level). So "more than one open end" is true for every group that has `atMost`.
4. **The select "Source level" is hidden by default.** `showSelects = flow.byHand || handOpen` (pane line 454). The link "Set by hand" opens it. The note about how to confirm the guess must say the right thing in both cases.
5. **The Excel already says it.** `riser-quantities.ts` line 153 writes `From the open end` in the column "Flow set by" for a K = 1 group (T01). See 2.7.
6. **`FlowResult` has no field for an inferred direction** (the task lead read it too). `noSource` is set only for K >= 2. The segment arrowhead needs one new derived field: see 1.5.

## 1. Concepts, derive or ask

| Concept | Does the user have it? | On screen? |
|---|---|---|
| Open end | Yes (old app, `buildings-b7-test.md`). | Yes, in the words of the box. |
| Main level, source level | Yes (B7). | Not new. |
| Inferred (a guess) | Yes, an everyday word. | Yes: a word and one look (empty arrowhead). |
| `sourceKind`, `towardSource`, `RiserRingArrows` | No. Only the code has them. | No. |

| Value | Derived or asked | Reason |
|---|---|---|
| The mark "inferred" | Derived (`group.sourceKind === 'openEnd'`, and the ring pair is not hand-set) | L1. No control. |
| Confirm or change the guess | Asked, with the controls that exist: "Set by hand", the list "Source level" | D-B-148. The user chooses the level. Then the group has `sourceKind` `handset` and the mark goes. No new control. |

Entity by action table (the arrow of a ring, the diagram arrow, the segment arrowhead):

| Entity | Create | Rename | Delete | Move | Open | Undo | Select |
|---|---|---|---|---|---|---|---|
| Inferred arrow | derived (one open end) | n/a | derived: it goes when a second open end appears, and it turns solid when equipment or a hand-set level takes over | n/a | n/a | none: derived value. Undo of the drawing changes the flow, the arrow follows. | click the ring or the lane (as today) |

## 1.1 The Risers tab box "Flow direction"

Line 1 of `riserFlowText` (the function `lineOneOf`). Only the origin part changes for `openEnd`. Use `group.sourceKind` to choose the origin (`handset` gives `Set by hand`, `equipment` gives `from the flow solve`, `openEnd` gives the new text). The old test `riser.sourceLevelId === main.id` gives the same result today, so the code may keep it and add the `openEnd` branch first.

The inferred mark goes in two places in the box:
- Line 1 carries the word, on the same line as the direction: `Away from Level 1 · inferred from the only open end`.
- The "Check it" part goes in the grey notes under line 1 (not on line 1: line 1 stays one short fact; notes are where the box already puts advice). The notes of the inferred group come before the old notes.

Wireframe at 1600 px (the box is the existing dashed box, `mep-rp-flowbox`, in the right pane):

```
 Flow direction
 +- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -+
 | Away from Level 1 · inferred from the only open end                      |   14 px, ink
 | Check it. A dead end or an unfinished network also has one open end.     |   12 px, grey
 | The arrows with an empty head show this guess.                           |   (same note)
 | To confirm or change it, click Set by hand and choose a source level.    |   12 px, grey
 +- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -+
 Source level  [ From the flow solve v ]      (only after Set by hand, as today)
```

760 px: the same box. Text wraps inside the box (the notes are paragraphs, no fixed height, no cut). The box grows by 2 to 3 lines. Nothing below it jumps in a way that hides a control; the select and the links move down with the box.

The second note changes with `selectsShown` (the pane knows `flow.byHand || handOpen` before it calls; `byHand` is the test of two riser fields). Texts below.

## 1.2 The capacity block and the Properties rows

Real code, `riserCapacity.ts` (lines 178 to 186, 246 to 253):

| Case | `mainLine` (Risers tab capacity box) | Properties row "Main level" | Changed? |
|---|---|---|---|
| Equipment or hand-set level | `Main level: Level 0` | `Level 0` | no |
| **K = 1, inferred (new)** | `Main level: Level 1 (inferred)` | `Level 1 (inferred)` | **yes** |
| K >= 2 (`atMost`) | `Main level: not known yet (no source level)` | `not known yet (no source level)` | no |
| K = 0, no data, loop, two sources (state `unknown`) | `Main level: not known yet` | `not known yet (<reason>)` | no |
| K = 1, a riser fitting is not joined (state `ok`, no source) | `Main level: none yet (no source level)` | `none yet (no source level)` | no (B9-T03 may add a hint) |

Decision: the Main level value of an inferred group gets the mark `(inferred)` in both places, because the row is the first thing the user reads in Properties of a riser fitting. The code adds `inferred: boolean` to `CapacityView` (derived from `group.sourceKind === 'openEnd'`) and the mark follows `mainValue`. In Properties one grey hint goes first in the list of hints: `Inferred from the only open end. Check it.` (the Risers tab shows the long form in the box under it, so the capacity block of the Risers tab gets no extra hint: one place for the advice on a tab, no second copy).

## 1.3 The ring arrows on the canvas

The look: **the head is empty** (an outline with a white fill). The shaft stays as it is. Reason: the shaft already carries the line pattern of the network type (solid, dashed, dotted). A dashed shaft would be read as the type. The head carries nothing today, so it can carry the mark. An empty head is visible for every color, at every zoom (the outline has the width of the shaft), and it reads as "not sure".

```
   known (equipment, hand-set)        inferred (open end)
   filled head, solid or patterned    empty head, same shaft

        ring            ring                 ring            ring
         O  /|           O                    O  /\           O
          \/ |            \                    \/  \           \
           \ |  <- fill    \ (head at ring)     \   \  <- white  \
            \|              \                    \___\   fill     \
                                                outline 2 pt
```

(One arrow in the drawing: the filled head is a solid triangle. The inferred head is the same triangle, drawn as a 2 pt outline in the type color and filled white.)

Numbers (fit `RISER_ARROW_STYLE`: length 64 pt, shaft 2 pt, head 14 pt by 9 pt, angle 60 degrees; geometry from `riserArrowShapes` stays the same):

| Part | Known arrow (today) | Inferred arrow (new) |
|---|---|---|
| Shaft | 2 pt, type color, type pattern | same |
| Head fill | type color, alpha 1 | `0xffffff`, alpha 0.9 |
| Head outline | none | 2 pt (`RISER_ARROW_STYLE.shaftWidthPt`), type color, alpha 1, round join |

A new constant `RISER_ARROW_INFERRED_STYLE = { headFill: 0xffffff, headFillAlpha: 0.9 }` sits next to `RISER_ARROW_STYLE`. The outline width is the shaft width, so it needs no second number. The head size stays: with a 2 pt outline the inside of the head is about 7 pt wide at the base. At the zoom of the first check (about 0.25) the head is a small light shape. The shaft still shows. This is the cost of the look. The journey tester checks zoom 0.25, 1 and 4.

The picker of T06 (`RiserArrowPicker`) draws the 8 pictograms of a hand-set choice. It never draws the empty head: a hand-set pair is never inferred.

A hand-set pair is never inferred. A ring whose member has `arrows` shows a filled head, also in a group whose `sourceKind` is `openEnd`. Rings of one riser can then mix: the hand-set ring is filled and the derived rings are empty. This is true: the user set the first one.

Data to the draw code (each field is optional and set only when true, so no old test and no saved file changes):

| Where | New field | Value |
|---|---|---|
| core `RiserSpanArrow` (`riser-arrows.ts`) | `inferred?: true` | set when the group of the riser has `sourceKind === 'openEnd'` and the direction is not `unknown` |
| core `RiserRingArrows` | `inferred?: true` | set when `!handSet`, `pictogram !== null` and the group has `sourceKind === 'openEnd'` |
| render `RiserMark` (`riserMarks.ts`) | `arrowsInferred?: true` | copy of `RiserRingArrows.inferred` |
| ui `withRiserArrows` (`riserArrowMarks.ts`) | copies `ring.inferred` to `arrowsInferred` | |
| render `scene.ts` `drawRiserArrows` | new parameter `inferred` | empty head instead of filled head |

`riserRingArrows` needs the group: it already builds `groupOfRiser` inside `riserSpanDirections`; the implementer reads `sourceKind` there and passes it on the span.

## 1.4 The arrows in the Risers tab diagram

Same rule as the rings: **an inferred span arrow has an empty head.** `DiagramSpanArrow` gets `inferred?: true` (from `RiserSpanArrow.inferred`). In `BuildingRisersDiagram.tsx` the polygon of an inferred arrow gets the class `mep-rd-arrow mep-rd-arrow--inferred`, `data-inferred="true"` and an inline style `fill: var(--surface); stroke: <lane color>; stroke-width: 1.5px`. The halo of the filled arrow (`stroke: var(--surface)`, 4 px, `paint-order: stroke`) does not apply to it (the inline style wins; also when the lane is selected). The size stays 12 px by 10 px (`SPAN_ARROW_METRICS`). With a 1.5 px outline the inside is about 9 px wide: clear.

- Tooltip (`title` of the polygon): `Flow goes up: Level 0 to Level 1 (inferred)`. Down: `Flow goes down: Level 2 to Level 1 (inferred)`.
- Aria label of the lane (`flowTailOf`): `, flow away from Level 1, inferred` (return type: `, flow toward Level 1, inferred`). Full label example: `R1, Level 0 to Level 1, 2 levels, 3.00 m, flow away from Level 1, inferred`.
- Legend (`mep-rd-legend`, 112 px wide, 11 px text): a second arrow row appears **only when the diagram shows at least one inferred arrow**: an empty-head triangle (class `mep-rd-legend-arrow--inferred`: `fill: var(--surface); stroke: var(--muted); stroke-width: 1.5px`) and the text `inferred flow` (13 characters, fits the 112 px column). The row `flow direction` stays as it is. At under 1200 px the legend is a wrapping row: the new item wraps with the others.

## 1.5 The segment arrowhead on the canvas (decision: mark it, needs one core field)

How it works today. `solveFlow` gives `segmentDirection` per segment. `syncFlowLabels` (scene.ts, about line 3820) draws an open V (two lines of 7 pt, 2 pt stroke, teal `0x00796b`) at the middle of each resolved segment of a selected network, only after "Solve flow" (`flowOverlayActive`). The flow result of a network has no field that says where the direction comes from. `noSource` is set for K >= 2 only. The segment of a K = 1 network has a direction and no `noSource`, so the user cannot tell it from a direction from equipment.

Option A (recommended): one new derived field `FlowResult.directionInferred?: true`.
- Core (`flow.ts`, the highest branch, the `if (highest.roots === 1 && sidesKnown && !inNotOpenEnds)` block at about line 215): set it in the same block when at least one direction is set. About 3 lines and 2 tests (set for K = 1, absent for K >= 2, equipment and the loop). It is true by construction: the block runs only in the highest rule, which means no source.
- Render: `flowReadModel.ts` gives it to the segment info (like `solvedNoSource`, new field `solvedDirectionInferred`); `syncFlowLabels` draws the head of an inferred segment as a **closed empty triangle** (the same two lines of 7 pt plus the closing line, white fill alpha 0.9, 2 pt teal outline) instead of the open V. The empty head means "inferred" on all three screens.
- UI: the Properties panel of a segment shows one grey hint under the capacity field, the place where `noSourceHintFor` puts its hint today: `Direction inferred from the only open end. Check it.`
- Cost: 1 field in core, 1 read-model line, one branch in `syncFlowLabels`, one prop in `PropertiesPanel`, about 40 lines and 5 tests.

Option B: no mark on the segment. Reason against: after "Solve flow" the user sees an arrowhead that looks as sure as one from equipment, the thing that D-B-150 wants to prevent; the segment is where the user reads the direction most. Reason for: no core change. The task lead decides (open question 2).

## 1.6 The flicker K = 1 to K = 2

When the user adds a second open end, the arrows go within about one second (200 ms of `useRiserFlowInputs`). The box says why. Old text for this case: `No arrows yet: no source level.` (it was true, but it did not say what changed).

New text for a group with `atMost`: `No arrows yet: more than one open end and no source level.` A grey note under it: `A network with one open end gets an arrow, marked inferred. With more than one open end the app cannot guess.`

The capacity block already says what to do for `atMost` (hints 1 to 3: place source equipment, or choose a main level). No second copy of that advice in the box.

K = 0 and no data: the text stays `No arrows yet: no source level.` (finding 0.1). A user who removes an open end from a K = 1 network (K becomes 0) sees the old text. That is true and short. Accepted.

## 2. Texts, word for word

### 2.1 Risers tab box

| Item | Text |
|---|---|
| Line 1, supply sense | `Away from Level 1 · inferred from the only open end` |
| Line 1, return sense | `Toward Level 1 · inferred from the only open end` |
| Inferred note 1 (grey) | `Check it. A dead end or an unfinished network also has one open end. The arrows with an empty head show this guess.` |
| Inferred note 2 (grey), selects shown | `To confirm or change it, choose a level in the list "Source level".` |
| Inferred note 2 (grey), selects hidden | `To confirm or change it, click Set by hand and choose a source level.` |
| Line 1, K >= 2 (`atMost`) | `No arrows yet: more than one open end and no source level.` |
| Note, K >= 2 (grey) | `A network with one open end gets an arrow, marked inferred. With more than one open end the app cannot guess.` |
| Line 1, K = 0, no data, other unknown | unchanged: `No arrows yet: no source level.` (or the reason of `unknownReasonText`) |
| Line 1, equipment | unchanged: `Away from Level 0 · from the flow solve` |
| Line 1, hand-set level | unchanged: `Away from Level 0 · Set by hand`. No inferred word, no inferred note. |
| Line 1, one member | unchanged: `No arrows. This riser has one level.` |
| Line 1, same height | unchanged: `No arrows. The levels of this riser have the same height.` |
| Line 1, flow null | unchanged: `Reading the saved summaries…` |
| Select option | unchanged: `From the flow solve`. It never gets the word "inferred" and never an open-end choice (D-B-148). |

Order of the notes of one box: inferred notes (or the K >= 2 note), then `Direction set by hand: ...`, then `Some rings use arrows set by hand. ...` (existing).

### 2.2 Capacity block and Properties

| Item | Text |
|---|---|
| `mainLine`, inferred | `Main level: Level 1 (inferred)` |
| `mainValue` and Properties value, inferred | `Level 1 (inferred)` |
| Properties hint (first of the list), inferred | `Inferred from the only open end. Check it.` |
| All other rows | unchanged (table in 1.2) |

### 2.3 Diagram and lane

| Item | Text |
|---|---|
| Arrow tooltip, up | `Flow goes up: Level 0 to Level 1 (inferred)` |
| Arrow tooltip, down | `Flow goes down: Level 2 to Level 1 (inferred)` |
| Lane aria tail | `, flow away from Level 1, inferred` or `, flow toward Level 1, inferred` |
| Legend row (only with an inferred arrow) | `inferred flow` |

### 2.4 Segment (only with option A of 1.5)

| Item | Text |
|---|---|
| Properties hint under the capacity of a segment or fitting | `Direction inferred from the only open end. Check it.` |

### 2.5 Excel (recommendation, optional)

The column "Flow set by" says `From the open end` for K = 1 today. Recommendation: change the one string to `Inferred from the only open end`, so the file and the screen use one word. It is one string in `riser-quantities.ts` line 154 and its test. The columns "Flow direction" and "Source level" need no change.

## 3. State table

Group states of one riser. Columns: what the user sees.

| State | Box line 1 | Capacity "Main level" | Ring arrows | Diagram arrows | Segment arrowhead |
|---|---|---|---|---|---|
| Loading, flow null | `Reading the saved summaries…` | `Reading the saved summaries…` | keeps the last arrows of this building (T05 rule), hand-set pairs show | last result | unchanged |
| One-member riser | `No arrows. This riser has one level.` | no block | none | none | per level, as today |
| K = 0, no data, loop, two sources (state unknown) | `No arrows yet: no source level.` (or the reason) | `not known yet` | none | none | no arrowhead |
| **K = 1, fully known, no equipment, no hand level (new)** | `Away from Level 1 · inferred from the only open end` + 2 notes | `Level 1 (inferred)` | empty heads | empty heads, legend row | empty triangle (option A) |
| K = 1, a riser fitting not joined | `No arrows yet: no source level.` | `none yet (no source level)` | none | none | arrowhead for the segment still depends on `sidesKnown` (core guard) |
| K >= 2 (`atMost`) | `No arrows yet: more than one open end and no source level.` + note | `not known yet (no source level)` | none | none | no arrowhead (as today) |
| Equipment on one level | `Away from Level 0 · from the flow solve` | `Level 0` | filled heads | filled heads | open V |
| Hand-set main level (also with K = 1) | `Away from Level 0 · Set by hand` | `Level 0` | filled heads | filled heads | open V when the network has a source from the riser, else as the solve gives |
| Hand-set ring pair in an inferred group | line 1 as for the group | `Level 1 (inferred)` | that ring filled, the other rings empty | span arrows empty (the diagram shows the flow solve) | n/a |
| Same elevation on a span | `No arrows. The levels of this riser have the same height.` | as the group | none for that span | none | n/a |
| Error, disabled | not applicable: the change adds no action | | | | |

## 4. Journeys

Start (J1 to J4): web app, building with Level 0 and Level 1, both PDFs open, scale set, a Supply Air network. Steps count the clicks the user makes for the arrows only (the drawing steps of B7 are named as "as in B7").

**J1: the scenario of the user (K = 1). 3 steps to read the box, 0 for the arrows.** Level 0: two terminals with capacity, segments joined into one, "Make riser" on the end. Level 1: one segment from the riser fitting. (Drawing: as in B7.)
1. Look at the canvas of Level 1: the ring shows an empty arrowhead (Supply: "Goes down", pictogram 6, pointing away from Level 1). Level 0 ring: empty head, "Comes down" (pictogram 5). 0 steps.
2. Open Manage Buildings, click the tab Risers, click the riser row (3 steps). Box: `Away from Level 1 · inferred from the only open end` and the notes. The diagram shows an empty head on the span. The capacity box says `Main level: Level 1 (inferred)`.
3. Select the segment on Level 1, Networks tab, "Solve flow" (0 extra for the user who does it anyway). The arrowhead is empty and the Properties hint says `Direction inferred from the only open end. Check it.` (option A).

**J2: K = 1 becomes K = 2 (the flicker). 1 step, 3 to read.** From J1: on Level 0 draw one more segment from a junction and leave its end open (1 step, as in B7).
1. Within about one second the ring arrows go. The Risers tab box reads `No arrows yet: more than one open end and no source level.` with the note. Capacity: `Main level: not known yet (no source level)` and the 3 hints.
2. Undo (rail) or delete the new segment: the empty arrows come back (1 step).

**J3: the user confirms the guess. 2 steps, and 3 to go back.** From J1, Risers tab, riser R1.
1. Click `Set by hand` (the list "Source level" opens).
2. Choose `Level 1` in the list. The box reads `Away from Level 1 · Set by hand`, no inferred note. The ring heads become filled. Main level reads `Level 1`.
3. To go back: click `Use the flow solve`. The empty heads and the inferred words come back.
Repeat for 3 risers (L3): 6 steps, 9 with the way back. The list keeps its place after each choice.

**J4: a supply type and a return type. 0 extra steps.** Two risers (Supply Air and Return Air) on the same two levels, open end on Level 1 for both. Level 1 ring of supply: "Goes down" (6). Level 1 ring of return: "Comes up" (3). Both with empty heads. Both boxes say `inferred from the only open end`, with `Away from` (supply) and `Toward` (return). The words are the same for both types (D-B-113); only the sense word differs, as in B8.

**J5: empty start. 0 steps.** A building with a one-member riser: the box says `No arrows. This riser has one level.` No inferred word anywhere.

## 5. Platform table

| Platform API | Web test fake | Real platform | What the fake hides | Windows step (one PC) |
|---|---|---|---|---|
| Building file and saved PDF summaries (the open-end count is read from the stored summary of a closed level) | OPFS | Files on disk | Nothing new for this task | 1. Do J1 with real PDFs from disk. Close the PDF of Level 1 and open the building file only: the arrows still show with empty heads (the stored summary holds the open-end count). 2. Known gap D-B-152: a closed level that holds a loop and one open end shows arrows; they go away when you open the level. Read this in the test script, do not report it as a defect. |
| Display scaling | 100 % | 125 %, 150 % | Thin outline of the empty head | 3. At 125 % and 150 % look at a ring with an inferred arrow and at the diagram arrow: the head is clearly empty, not filled, not cut. |
| File picker, drag and drop, path | n/a | n/a | n/a | none |

## 6. Checks for the journey tester

Real DOM clicks in the real web store, one Chromium page, at 1600 and 760 px. Read the state from the stores, not only from the canvas. Each check that is new fails before the change.

1. J1: with the real "Make riser" and the real segment drawing, read the box text (`riser-flow-text`) and the notes (`riser-flow-note`): `Away from Level 1 · inferred from the only open end` and the two notes. Before the change the text is `No arrows yet: no source level.`
2. J1: the capacity box (`riser-capacity-main`) reads `Main level: Level 1 (inferred)`. Properties of the riser fitting: row Main level `Level 1 (inferred)` and the first hint `Inferred from the only open end. Check it.`
3. J1: the ring mark of each level has `arrowsInferred` true (read through the scene API, setup only) and the screenshot shows an empty head at the ring on both levels. Compare with the same ring after J3 (filled head).
4. J1: the diagram arrow (`riser-span-arrow`) has `data-inferred="true"`, a white fill, and the tooltip ends with `(inferred)`. The legend shows `inferred flow`.
5. J1, option A: the segment on Level 1: Solve flow, the arrowhead is a closed triangle; the Properties hint is shown.
6. J2: after the second open end, within 2 seconds the box reads `No arrows yet: more than one open end and no source level.` and the ring has no arrows. After Undo the arrows come back.
7. J3: click `Set by hand`, choose `Level 1`: the box reads `Away from Level 1 · Set by hand`, no inferred note, the ring heads are filled, the legend row goes. Click `Use the flow solve`: back to the inferred state. Repeat for 3 risers.
8. J4: supply and return together: opposite arrows, both empty, the words `Away from` and `Toward`.
9. A group with equipment: line 1 reads `from the flow solve`, heads filled, no inferred word.
10. A group with a hand-set ring pair (T06 picker) and K = 1: that ring is filled, the other rings are empty.
11. Zoom 0.25, 1 and 4: the empty head is visible and not filled. Colors: one light type (yellow) and one dark type.
12. 760 px: the box wraps with no cut; the legend wraps; the lane label keeps its ellipsis.
13. A no-flag run (no flag in the URL).
14. Screenshots: the box at 1600 and at 760, the ring in both looks side by side, the diagram with the legend row, the segment arrowhead (option A), the K = 2 box.

## 7. Open questions (all taken as provisional decisions)

1. **The word "open end" on screen.** The user has the word (B7 test file, old app). No screen used it before. Decision (provisional): use it. Alternative: "free end". Recommendation: keep "open end".
2. **Mark the segment arrowhead?** A (recommended): yes, with the field `FlowResult.directionInferred`, an empty triangle and a Properties hint (section 1.5, about 40 lines, 5 tests, one core field; the task lead decides because it is a core change). B: no mark on the segment; the Windows script says so. Provisional in this spec: A is designed in full; if the lead picks B, drop 1.5, 2.4 and checks 5.
3. **Excel word.** Change `From the open end` to `Inferred from the only open end` (recommended, one string) or keep it. Provisional: change.
4. **The group with K = 0.** Keep `No arrows yet: no source level.` because the code cannot tell K = 0 from "no data" and "no open end" would not always be true. Alternative: add a new field in core. Recommendation: keep.
5. **Look.** Empty head only (recommended) or empty head plus a dashed shaft. Reason for the first: a dashed shaft is already a network type look.
6. **Legend row.** Shown only when an inferred arrow is in the diagram (recommended) or always.
7. **K = 1 with a riser fitting that is not joined** still says `none yet (no source level)`. Not changed here. B9-T03 decides the hint.

## 8. Not in this task

- A change to the capacity numbers, to K >= 2 or K = 0 (plan section 6).
- A control to confirm the guess other than "Set by hand" and the list "Source level" (D-B-148).
- A type-specific rule for hydronic, drain and containment types (D-B-151 A: all types alike).
- A hint for a riser fitting that is not joined (B9-T03).
- A stored warning for a loop in a closed level (D-B-152).
