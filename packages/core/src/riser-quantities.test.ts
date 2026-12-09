import { describe, expect, it } from 'vitest';
import { solveBuildingFlow, type BuildingFlowResult, type BuildingFlowSpan } from './building-flow.js';
import type { BuildingFile, BuildingLevel } from './building.js';
import type { NetworkType } from './network.js';
import type { QuantityTable } from './quantities.js';
import type { Riser, RiserMember } from './riser.js';
import type { RiserNetworkSummary, SheetSummary } from './sheet-summary.js';
import {
  buildingNetworkLabels,
  buildingNetworkRollup,
  riserFittingIdsForSheets,
  riserGraphReach,
  riserSpans,
  riserTable,
  riserTakeoffWarnings,
  type RiserSpan,
} from './riser-quantities.js';

const vent: NetworkType = {
  id: 'vent',
  name: 'Supply',
  discipline: 'ventilation',
  units: 'CFM',
  defaultCapacity: 100,
  color: '#2196f3',
  lineWidthPt: 1,
  linePattern: 'solid',
};

const water: NetworkType = { ...vent, id: 'water', name: 'Return' };

const levels: BuildingLevel[] = [
  { id: 'l0', name: 'Basement', elevationMm: 0 },
  { id: 'l1', name: 'Ground', elevationMm: 3000 },
  { id: 'l2', name: 'First', elevationMm: 6000 },
];

function fileWith(risers: Riser[], levelList: BuildingLevel[] = levels): BuildingFile {
  return {
    schemaVersion: 1,
    id: 'b1',
    name: 'Building',
    levels: levelList,
    sheets: levelList.map((level, index) => ({
      id: `s${index}`,
      levelId: level.id,
      projectUuid: null,
      pageIndex: 0,
      displayName: `Sheet ${index}`,
      location: { fileName: 'plan.pdf' },
    })),
    risers,
  };
}

function member(index: number, extra: Partial<RiserMember> = {}): RiserMember {
  return { levelId: `l${index}`, sheetId: `s${index}`, pageIndex: 0, fittingId: 'f', ...extra };
}

function makeRiser(
  id: string,
  members: RiserMember[],
  ends: Partial<Pick<Riser, 'topEnd' | 'bottomEnd' | 'endAllowanceMm'>> = {},
  networkType: NetworkType = vent,
): Riser {
  return {
    id,
    name: id,
    networkTypeId: networkType.id,
    networkType,
    anchorMm: { xMm: 0, yMm: 0 },
    flow: 'unknown',
    topEnd: 'member',
    bottomEnd: 'member',
    endAllowanceMm: 0,
    ...ends,
    members,
    pending: [],
  };
}

function cellOf(table: QuantityTable, row: number, header: string): unknown {
  return table.rows[row]![table.headers.indexOf(header)];
}

describe('riserSpans and riserTable', () => {
  it('gives one span of 6000 mm with 2 crossings for members on l0 and l2', () => {
    const riser = makeRiser('R1', [member(0), member(2)]);
    const { spans, warnings } = riserSpans(fileWith([riser]), riser);
    expect(spans).toHaveLength(1);
    expect(spans[0]).toMatchObject({ fromLevelId: 'l0', toLevelId: 'l2', lengthMm: 6000, crossings: 2 });
    expect(warnings).toEqual([]);
  });

  it('writes the Risers table row with the length in m and the crossings twice', () => {
    const file = fileWith([makeRiser('R1', [member(0), member(2)])]);
    const table = riserTable(file, () => null);
    expect(table.name).toBe('Risers');
    expect(table.headers).toEqual([
      'Building',
      'Riser',
      'Shaft',
      'Network type',
      'From level',
      'To level',
      'Floor-to-floor length (m)',
      'Floor crossings',
      'Fire crossings to check',
      'Size',
      'Flow direction',
      'Source level',
      'Flow set by',
      'Capacity',
      'Capacity unit',
      'Capacity complete',
    ]);
    expect(table.rows).toHaveLength(1);
    expect(cellOf(table, 0, 'Floor-to-floor length (m)')).toBe(6);
    expect(cellOf(table, 0, 'Floor crossings')).toBe(2);
    expect(cellOf(table, 0, 'Fire crossings to check')).toBe(2);
  });

  it('gives one span of 3000 mm each for members on l0, l1 and l2', () => {
    const riser = makeRiser('R1', [member(0), member(1), member(2)]);
    const { spans, warnings } = riserSpans(fileWith([riser]), riser);
    expect(spans.map((span) => [span.lengthMm, span.crossings])).toEqual([
      [3000, 1],
      [3000, 1],
    ]);
    expect(warnings).toEqual([]);
  });

  it('adds the connection heights: upper adds, lower subtracts', () => {
    const riser = makeRiser('R1', [member(0, { connectionHeightMm: 300 }), member(2, { connectionHeightMm: 500 })]);
    const file = fileWith([riser]);
    expect(riserSpans(file, riser).spans[0]!.lengthMm).toBe(6200);
    expect(cellOf(riserTable(file, () => null), 0, 'Floor-to-floor length (m)')).toBe(6.2);
  });

  it('gives one row with no length for a riser with one member', () => {
    const riser = makeRiser('R1', [member(0)]);
    const file = fileWith([riser]);
    const table = riserTable(file, () => null);
    expect(table.rows).toHaveLength(1);
    expect(cellOf(table, 0, 'From level')).toBe('Basement');
    expect(cellOf(table, 0, 'To level')).toBe('');
    expect(cellOf(table, 0, 'Floor-to-floor length (m)')).toBeNull();
    expect(cellOf(table, 0, 'Floor crossings')).toBeNull();
    expect(cellOf(table, 0, 'Fire crossings to check')).toBeNull();
    const { spans, warnings } = riserSpans(file, riser);
    expect(spans).toEqual([]);
    expect(warnings).toEqual(['Riser R1 has one member. Length unknown.']);
  });

  it('adds an end row of the end allowance for an open top end', () => {
    const riser = makeRiser('R1', [member(0), member(2)], { topEnd: 'open', endAllowanceMm: 500 });
    const file = fileWith([riser]);
    const { spans } = riserSpans(file, riser);
    expect(spans).toHaveLength(2);
    expect(spans[1]).toMatchObject({ lengthMm: 500, endLabel: 'to roof/ground', crossings: 0, toLevelId: '' });
    const table = riserTable(file, () => null);
    expect(table.rows).toHaveLength(2);
    expect(cellOf(table, 1, 'To level')).toBe('to roof/ground');
  });

  it('adds an end row labelled to cap for a capped bottom end', () => {
    const riser = makeRiser('R1', [member(0), member(2)], { bottomEnd: 'capped', endAllowanceMm: 400 });
    const { spans } = riserSpans(fileWith([riser]), riser);
    expect(spans).toHaveLength(2);
    expect(spans[0]).toMatchObject({ lengthMm: 400, endLabel: 'to cap', crossings: 0 });
  });

  it('adds no end row and warns for an open end with no end allowance', () => {
    const riser = makeRiser('R1', [member(0), member(2)], { topEnd: 'open', endAllowanceMm: 0 });
    const { spans, warnings } = riserSpans(fileWith([riser]), riser);
    expect(spans).toHaveLength(1);
    expect(warnings).toEqual(['Riser R1 has an open end with no end allowance.']);
  });

  it('gives the length across basement and ground levels', () => {
    const basement: BuildingLevel[] = [
      { id: 'l0', name: 'Basement', elevationMm: -3000 },
      { id: 'l1', name: 'Ground', elevationMm: 0 },
    ];
    const riser = makeRiser('R1', [member(0), member(1)]);
    const file = fileWith([riser], basement);
    expect(riserSpans(file, riser).spans[0]!.lengthMm).toBe(3000);
    expect(cellOf(riserTable(file, () => null), 0, 'Floor-to-floor length (m)')).toBe(3);
  });

  it('gives a span of length 0 and a warning for two levels of equal elevation', () => {
    const equal: BuildingLevel[] = [
      { id: 'l0', name: 'Basement', elevationMm: 0 },
      { id: 'l1', name: 'Ground', elevationMm: 0 },
    ];
    const riser = makeRiser('R1', [member(0), member(1)]);
    const { spans, warnings } = riserSpans(fileWith([riser], equal), riser);
    expect(spans[0]!.lengthMm).toBe(0);
    expect(spans[0]!.crossings).toBe(1);
    expect(warnings).toEqual(['Levels Basement, Ground have the same elevation (0 mm). Riser R1 has a span of length 0.']);
  });

  it('gives the connection-height length and a warning for two levels of equal elevation', () => {
    const equal: BuildingLevel[] = [
      { id: 'l0', name: 'Basement', elevationMm: 0 },
      { id: 'l1', name: 'Ground', elevationMm: 0 },
    ];
    const riser = makeRiser('R1', [member(0), member(1, { connectionHeightMm: 400 })]);
    const { spans, warnings } = riserSpans(fileWith([riser], equal), riser);
    expect(spans[0]!.lengthMm).toBe(400);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('from the connection heights only');
    expect(warnings[0]).not.toContain('length 0');
    expect(cellOf(riserTable(fileWith([riser], equal), () => null), 0, 'Floor-to-floor length (m)')).toBe(0.4);
  });

  it('gives all rows and Not known yet for a riser table without options', () => {
    const riser = makeRiser('R1', [member(0), member(2)]);
    const table = riserTable(fileWith([riser]), () => null);
    expect(table.rows).toHaveLength(1);
    expect(cellOf(table, 0, 'Flow set by')).toBe('Not known yet');
  });

  it('joins two different sizes with a slash', () => {
    const file = fileWith([makeRiser('R1', [member(0), member(2)])]);
    const table = riserTable(file, (m) => (m.levelId === 'l0' ? '200' : '160'));
    expect(cellOf(table, 0, 'Size')).toBe('200 / 160');
  });

  it('gives one size when both sizes are equal', () => {
    const file = fileWith([makeRiser('R1', [member(0), member(2)])]);
    expect(cellOf(riserTable(file, () => '200'), 0, 'Size')).toBe('200');
  });

  it('gives the known size when the other size is unknown', () => {
    const file = fileWith([makeRiser('R1', [member(0), member(2)])]);
    expect(cellOf(riserTable(file, (m) => (m.levelId === 'l0' ? '200' : null)), 0, 'Size')).toBe('200');
  });
});

describe('riserTakeoffWarnings', () => {
  it('gives no warnings without risers', () => {
    expect(riserTakeoffWarnings(fileWith([]))).toEqual([]);
  });

  it('gives the capacity and fire warnings after the riser warnings', () => {
    const warnings = riserTakeoffWarnings(fileWith([makeRiser('R1', [member(0), member(2)])]));
    expect(warnings.slice(-2)).toEqual([
      'Capacity is a plain sum of connected capacities, with no concurrency factor. It is not a design flow.',
      'Each floor crossing of a duct needs a fire damper or a fire-stopped penetration. Check the local rules.',
    ]);
    expect(warnings).not.toContain('Flow is not summed across levels.');
  });

  it('gives one no-source line for each riser of a group with no source level, in file order', () => {
    const file = fileWith([makeRiser('R2', [member(0), member(2)]), makeRiser('R1', [member(0), member(2)])]);
    const flow: BuildingFlowResult = {
      risers: {},
      groups: [{ riserIds: ['R1', 'R2'], total: 750, complete: true, state: 'ok', atMost: true }],
      warnings: [],
    };
    expect(riserTakeoffWarnings(file, flow).filter((warning) => warning.includes('has no source level yet'))).toEqual([
      'Riser R2 has no source level yet. Each capacity shows the largest flow for any source position.',
      'Riser R1 has no source level yet. Each capacity shows the largest flow for any source position.',
    ]);
  });

  it('puts the no-source lines before the two closing lines', () => {
    const file = fileWith([makeRiser('R1', [member(0), member(2)])]);
    const flow: BuildingFlowResult = {
      risers: {},
      groups: [{ riserIds: ['R1'], total: 750, complete: true, state: 'ok', atMost: true }],
      warnings: [],
    };
    expect(riserTakeoffWarnings(file, flow).slice(-3)).toEqual([
      'Riser R1 has no source level yet. Each capacity shows the largest flow for any source position.',
      'Capacity is a plain sum of connected capacities, with no concurrency factor. It is not a design flow.',
      'Each floor crossing of a duct needs a fire damper or a fire-stopped penetration. Check the local rules.',
    ]);
  });

  it('gives no no-source line for a group without atMost or with no flow', () => {
    const file = fileWith([makeRiser('R1', [member(0), member(2)])]);
    const single: BuildingFlowResult = {
      risers: {},
      groups: [{ riserIds: ['R1'], total: 750, complete: true, state: 'ok' }],
      warnings: [],
    };
    expect(riserTakeoffWarnings(file, single).filter((warning) => warning.includes('has no source level yet'))).toEqual([]);
    expect(riserTakeoffWarnings(file, { risers: {}, groups: [], warnings: [] }).filter((warning) => warning.includes('has no source level yet'))).toEqual([]);
    expect(riserTakeoffWarnings(file).filter((warning) => warning.includes('has no source level yet'))).toEqual([]);
  });
});

describe('riserTable options', () => {
  it('keeps only the spans that touch the level', () => {
    const file = fileWith([makeRiser('R1', [member(0), member(1), member(2)])]);
    expect(riserTable(file, () => null, { levelId: 'l0' }).rows).toHaveLength(1);
    expect(cellOf(riserTable(file, () => null, { levelId: 'l0' }), 0, 'To level')).toBe('Ground');
    expect(riserTable(file, () => null, { levelId: 'l1' }).rows).toHaveLength(2);
    expect(riserTable(file, () => null, { levelId: 'l3' }).rows).toHaveLength(0);
  });

  it('keeps a one-member riser only for its own level', () => {
    const file = fileWith([makeRiser('R1', [member(0)])]);
    expect(riserTable(file, () => null, { levelId: 'l0' }).rows).toHaveLength(1);
    expect(riserTable(file, () => null, { levelId: 'l1' }).rows).toHaveLength(0);
  });

  it('takes the flow and the source level from the derived flow', () => {
    const riser = makeRiser('R1', [member(0), member(2)]);
    const table = riserTable(fileWith([riser]), () => null, {
      derived: { R1: { flow: 'up', sourceLevelId: 'l0', fromSolve: true } },
    });
    expect(cellOf(table, 0, 'Flow direction')).toBe('up');
    expect(cellOf(table, 0, 'Source level')).toBe('Basement');
    expect(cellOf(table, 0, 'Flow set by')).toBe('From the flow solve');
  });

  it('gives Set by hand for a riser with a hand-set flow', () => {
    const riser = makeRiser('R1', [member(0), member(2)], {}, vent);
    const table = riserTable(fileWith([{ ...riser, flow: 'down' }]), () => null, {
      derived: { R1: { flow: 'down', fromSolve: false } },
    });
    expect(cellOf(table, 0, 'Flow set by')).toBe('Set by hand');
  });

  it('gives unknown, an empty source and Not known yet when nothing is set', () => {
    const table = riserTable(fileWith([makeRiser('R1', [member(0), member(2)])]), () => null, { derived: {} });
    expect(cellOf(table, 0, 'Flow direction')).toBe('unknown');
    expect(cellOf(table, 0, 'Source level')).toBe('');
    expect(cellOf(table, 0, 'Flow set by')).toBe('Not known yet');
  });

  it('gives the last cell for the one-member row', () => {
    const table = riserTable(fileWith([makeRiser('R1', [member(0)])]), () => null, { derived: {} });
    expect(table.rows[0]).toHaveLength(table.headers.length);
    expect(cellOf(table, 0, 'Flow set by')).toBe('Not known yet');
  });

});

describe('riser capacity', () => {
  const withUnit: NetworkType = { ...vent, flowUnit: 'm³/h' };

  const flowSpan = (riserId: string, fromLevelId: string, toLevelId: string, extra: Partial<BuildingFlowSpan> = {}): BuildingFlowSpan => ({
    riserId,
    fromLevelId,
    toLevelId,
    fromFittingId: 'f',
    toFittingId: 'f',
    capacity: 650,
    state: 'ok',
    complete: true,
    ...extra,
  });

  const flowOf = (spans: Record<string, BuildingFlowSpan[]>, warnings: string[] = []): BuildingFlowResult => {
    const risers: BuildingFlowResult['risers'] = {};
    for (const [riserId, list] of Object.entries(spans)) risers[riserId] = { spans: list, members: [] };
    return { risers, groups: [], warnings };
  };

  it('gives the capacity, the unit and complete for each joined span', () => {
    const riser = makeRiser('R1', [member(0), member(1), member(2)], {}, withUnit);
    const flow = flowOf({
      R1: [flowSpan('R1', 'l0', 'l1', { capacity: 650, complete: true }), flowSpan('R1', 'l1', 'l2', { capacity: 150, complete: false })],
    });
    const table = riserTable(fileWith([riser]), () => null, { flow });
    expect(cellOf(table, 0, 'Capacity')).toBe(650);
    expect(cellOf(table, 0, 'Capacity unit')).toBe('m³/h');
    expect(cellOf(table, 0, 'Capacity complete')).toBe('Yes');
    expect(cellOf(table, 1, 'Capacity')).toBe(150);
    expect(cellOf(table, 1, 'Capacity unit')).toBe('m³/h');
    expect(cellOf(table, 1, 'Capacity complete')).toBe('No');
  });

  it('gives three empty cells for a span with no number', () => {
    const riser = makeRiser('R1', [member(0), member(2)], {}, withUnit);
    const flow = flowOf({ R1: [flowSpan('R1', 'l0', 'l2', { state: 'unknown', capacity: null, complete: false })] });
    const table = riserTable(fileWith([riser]), () => null, { flow });
    expect(cellOf(table, 0, 'Capacity')).toBeNull();
    expect(cellOf(table, 0, 'Capacity unit')).toBeNull();
    expect(cellOf(table, 0, 'Capacity complete')).toBeNull();
  });

  it('gives an empty unit cell when the network type has no flow unit', () => {
    const riser = makeRiser('R1', [member(0), member(2)]);
    const table = riserTable(fileWith([riser]), () => null, { flow: flowOf({ R1: [flowSpan('R1', 'l0', 'l2')] }) });
    expect(cellOf(table, 0, 'Capacity')).toBe(650);
    expect(cellOf(table, 0, 'Capacity unit')).toBeNull();
    expect(cellOf(table, 0, 'Capacity complete')).toBe('Yes');
  });

  it('gives three empty cells for an end row and for a one-member row', () => {
    const open = makeRiser('R1', [member(0), member(2)], { topEnd: 'open', endAllowanceMm: 500 }, withUnit);
    const flow = flowOf({ R1: [flowSpan('R1', 'l0', 'l2'), flowSpan('R1', 'l2', '', { capacity: 500 })] });
    const table = riserTable(fileWith([open]), () => null, { flow });
    expect(cellOf(table, 1, 'To level')).toBe('to roof/ground');
    expect(cellOf(table, 1, 'Capacity')).toBeNull();
    expect(cellOf(table, 1, 'Capacity unit')).toBeNull();
    expect(cellOf(table, 1, 'Capacity complete')).toBeNull();
    const lone = makeRiser('R2', [member(0)], {}, withUnit);
    const loneTable = riserTable(fileWith([lone]), () => null, { flow: flowOf({ R2: [flowSpan('R2', 'l0', 'l2')] }) });
    expect(cellOf(loneTable, 0, 'Capacity')).toBeNull();
    expect(cellOf(loneTable, 0, 'Capacity unit')).toBeNull();
    expect(cellOf(loneTable, 0, 'Capacity complete')).toBeNull();
  });

  it('gives every row as many cells as there are headers', () => {
    const open = makeRiser('R1', [member(0), member(2)], { topEnd: 'open', endAllowanceMm: 500 }, withUnit);
    const lone = makeRiser('R2', [member(0)]);
    const table = riserTable(fileWith([open, lone]), () => null, { flow: flowOf({ R1: [flowSpan('R1', 'l0', 'l2')] }) });
    expect(table.rows).toHaveLength(3);
    for (const row of table.rows) expect(row).toHaveLength(table.headers.length);
  });

  it('puts the solve warnings after the span warnings and before the capacity line', () => {
    const riser = makeRiser('R1', [member(0), member(2)], { topEnd: 'open', endAllowanceMm: 0 });
    const flow = flowOf({ R1: [flowSpan('R1', 'l0', 'l2')] }, ['First has no saved summary. Read the summaries.']);
    expect(riserTakeoffWarnings(fileWith([riser]), flow)).toEqual([
      'Riser R1 has an open end with no end allowance.',
      'First has no saved summary. Read the summaries.',
      'Network type Supply has no flow unit. Its capacity numbers have no unit.',
      'Capacity is a plain sum of connected capacities, with no concurrency factor. It is not a design flow.',
      'Each floor crossing of a duct needs a fire damper or a fire-stopped penetration. Check the local rules.',
    ]);
  });

  it('gives one flow unit line for each network type name with numbers and no unit', () => {
    const file = fileWith([
      makeRiser('R1', [member(0), member(2)]),
      makeRiser('R2', [member(0), member(2)]),
      makeRiser('R3', [member(0), member(2)], {}, water),
    ]);
    const flow = flowOf({
      R1: [flowSpan('R1', 'l0', 'l2')],
      R2: [flowSpan('R2', 'l0', 'l2', { capacity: 100 })],
      R3: [flowSpan('R3', 'l0', 'l2')],
    });
    expect(riserTakeoffWarnings(file, flow).filter((warning) => warning.includes('has no flow unit'))).toEqual([
      'Network type Supply has no flow unit. Its capacity numbers have no unit.',
      'Network type Return has no flow unit. Its capacity numbers have no unit.',
    ]);
  });

  it('gives no flow unit line when the unit is set or no span has a number', () => {
    const withUnitFile = fileWith([makeRiser('R1', [member(0), member(2)], {}, withUnit)]);
    expect(riserTakeoffWarnings(withUnitFile, flowOf({ R1: [flowSpan('R1', 'l0', 'l2')] })).filter((warning) => warning.includes('has no flow unit'))).toEqual([]);
    const noNumberFile = fileWith([makeRiser('R1', [member(0), member(2)])]);
    const noNumber = flowOf({ R1: [flowSpan('R1', 'l0', 'l2', { state: 'unknown', capacity: null, complete: false })] });
    expect(riserTakeoffWarnings(noNumberFile, noNumber).filter((warning) => warning.includes('has no flow unit'))).toEqual([]);
  });

  it('gives At most for a span of a group with no source level and keeps No for an incomplete span', () => {
    const riser = makeRiser('R1', [member(0), member(1), member(2)], {}, withUnit);
    const flow: BuildingFlowResult = {
      ...flowOf({ R1: [flowSpan('R1', 'l0', 'l1', { atMost: true }), flowSpan('R1', 'l1', 'l2', { complete: false })] }),
      groups: [{ riserIds: ['R1'], total: 750, complete: true, state: 'ok', atMost: true }],
    };
    const table = riserTable(fileWith([riser]), () => null, { flow });
    expect(cellOf(table, 0, 'Capacity')).toBe(650);
    expect(cellOf(table, 0, 'Capacity unit')).toBe('m³/h');
    expect(cellOf(table, 0, 'Capacity complete')).toBe('At most');
    expect(cellOf(table, 1, 'Capacity complete')).toBe('No');
  });

  it('keeps the sixteen headers when a group has no source level', () => {
    const riser = makeRiser('R1', [member(0), member(2)], {}, withUnit);
    const flow: BuildingFlowResult = {
      ...flowOf({ R1: [flowSpan('R1', 'l0', 'l2', { atMost: true })] }),
      groups: [{ riserIds: ['R1'], total: 750, complete: true, state: 'ok', atMost: true }],
    };
    const table = riserTable(fileWith([riser]), () => null, { flow });
    expect(table.headers).toHaveLength(16);
    expect(table.headers[15]).toBe('Capacity complete');
  });
});

describe('riserFittingIdsForSheets', () => {
  const file = fileWith([
    makeRiser('R1', [member(0, { fittingId: 'f1' }), member(2, { fittingId: 'f9' })]),
    makeRiser('R2', [member(0, { fittingId: 'f1' })]),
  ]);

  it('gives the fitting ids of one sheet', () => {
    expect(riserFittingIdsForSheets(file, ['s0'])).toEqual(['f1']);
  });

  it('gives the fitting ids of two sheets, each id once', () => {
    expect(riserFittingIdsForSheets(file, ['s0', 's2'])).toEqual(['f1', 'f9']);
  });

  it('gives no ids for no sheets', () => {
    expect(riserFittingIdsForSheets(file, [])).toEqual([]);
  });
});

describe('buildingNetworkLabels', () => {
  it('gives one label to the network of two members of one riser', () => {
    const networks: Record<string, string[]> = { a0: ['Supply 1'], a1: ['Supply 1'] };
    const file = fileWith([makeRiser('R1', [member(0, { fittingId: 'a0' }), member(1, { fittingId: 'a1' })])]);
    const labels = buildingNetworkLabels(file, (m) => networks[m.fittingId] ?? []);
    expect(labels.get('s0|Supply 1')).toBe('Building network Supply 1');
    expect(labels.get('s1|Supply 1')).toBe('Building network Supply 1');
    expect(labels.has('s0|Supply 2')).toBe(false);
  });

  it('gives one label to the networks of two risers that share a network', () => {
    const networks: Record<string, string[]> = { a0: ['A'], a1: ['Main'], b1: ['Main'] };
    const file = fileWith([
      makeRiser('R1', [member(0, { fittingId: 'a0' }), member(1, { fittingId: 'a1' })]),
      makeRiser('R2', [member(1, { fittingId: 'b1' })]),
    ]);
    const labels = buildingNetworkLabels(file, (m) => networks[m.fittingId] ?? []);
    expect(labels.get('s0|A')).toBe('Building network Supply 1');
    expect(labels.get('s1|Main')).toBe('Building network Supply 1');
    expect(labels.size).toBe(2);
  });

  it('numbers two separate networks of one type 1 and 2', () => {
    const networks: Record<string, string[]> = { a0: ['X'], a1: ['X'], c2: ['Y'] };
    const file = fileWith([
      makeRiser('R1', [member(0, { fittingId: 'a0' }), member(1, { fittingId: 'a1' })]),
      makeRiser('R2', [member(2, { fittingId: 'c2' })]),
    ]);
    const labels = buildingNetworkLabels(file, (m) => networks[m.fittingId] ?? []);
    expect(labels.get('s0|X')).toBe('Building network Supply 1');
    expect(labels.get('s2|Y')).toBe('Building network Supply 2');
  });
});

describe('riserGraphReach', () => {
  const networks: Record<string, string[]> = { r1a: ['A'], r2b: ['B'], r1s1: ['Main'], r2s1: ['Main'] };
  const networksOf = (m: RiserMember) => networks[m.fittingId] ?? [];

  it('reaches the other riser and its networks through a shared network', () => {
    const file = fileWith([
      makeRiser('R1', [member(0, { fittingId: 'r1a' }), member(1, { fittingId: 'r1s1' })]),
      makeRiser('R2', [member(0, { fittingId: 'r2b' }), member(1, { fittingId: 'r2s1' })]),
    ]);
    const result = riserGraphReach(file, { riserIds: ['R1'] }, networksOf);
    expect(result.riserIds).toEqual(['R1', 'R2']);
    expect(result.networks).toEqual([
      { sheetId: 's0', networkLabel: 'A' },
      { sheetId: 's0', networkLabel: 'B' },
      { sheetId: 's1', networkLabel: 'Main' },
    ]);
  });

  it('returns only the seed network when no riser touches it', () => {
    const file = fileWith([makeRiser('R1', [member(0, { fittingId: 'r1a' }), member(1, { fittingId: 'r1s1' })])]);
    const lonely = { sheetId: 's0', networkLabel: 'Lonely' };
    expect(riserGraphReach(file, { network: lonely }, networksOf)).toEqual({ riserIds: [], networks: [lonely] });
    expect(riserGraphReach(file, { riserIds: ['R1'] }, networksOf).networks).not.toContainEqual(lonely);
  });
});

describe('buildingNetworkRollup', () => {
  const headers = ['Building', 'Network type', 'Length (m)'];

  function spansOf(file: BuildingFile): RiserSpan[] {
    return file.risers.flatMap((riser) => riserSpans(file, riser).spans);
  }

  it('sums the segment lengths and the riser lengths per network type', () => {
    const file = fileWith([makeRiser('S1', [member(0), member(2)]), makeRiser('T1', [member(0), member(1)], {}, water)]);
    const segmentRows: QuantityTable = {
      name: 'Segments',
      headers,
      rows: [
        ['B', 'Supply', 10],
        ['B', 'Supply', 5.5],
        ['B', 'Return', 2],
        ['B', 'Supply', null],
      ],
    };
    const rollup = buildingNetworkRollup({ segmentRows, spans: spansOf(file) });
    expect(rollup.name).toBe('Building networks');
    expect(rollup.headers).toEqual(['Network type', 'Segment length (m)', 'Riser floor-to-floor length (m)', 'Risers']);
    expect(rollup.rows).toEqual([
      ['Supply', 15.5, 6, 1],
      ['Return', 2, 3, 1],
    ]);
  });

  it('gives segment length 0 for a network type that has only risers', () => {
    const file = fileWith([makeRiser('S1', [member(0), member(2)]), makeRiser('T1', [member(0), member(1)], {}, water)]);
    const segmentRows: QuantityTable = { name: 'Segments', headers, rows: [['B', 'Supply', 10]] };
    const rollup = buildingNetworkRollup({ segmentRows, spans: spansOf(file) });
    expect(rollup.rows).toEqual([
      ['Supply', 10, 6, 1],
      ['Return', 0, 3, 1],
    ]);
  });
});

describe('riserTable with the flow from one open end', () => {
  function linkedFile(risers: Riser[]): BuildingFile {
    const file = fileWith(risers, levels.slice(0, 2));
    return { ...file, sheets: file.sheets.map((sheet, index) => ({ ...sheet, projectUuid: `p${index}` })) };
  }

  function entry(terminalCapacity: number, openEnds: number): RiserNetworkSummary {
    return { networkTypeId: vent.id, fittingIds: ['f'], terminalCapacity, hasSource: false, openEnds };
  }

  function solveWith(file: BuildingFile, entries: RiserNetworkSummary[]): BuildingFlowResult {
    const summaries = new Map<string, SheetSummary>();
    entries.forEach((item, index) => {
      const projectUuid = `p${index}`;
      summaries.set(projectUuid, {
        version: 2,
        projectUuid,
        savedAt: '2026-01-01T00:00:00Z',
        sourceSizeBytes: 0,
        sourceModifiedMs: 0,
        pages: {},
        tables: [],
        warnings: [],
        riserNetworks: [item],
        riserFittingFlow: { f: 'in' },
      });
    });
    return solveBuildingFlow(file, summaries);
  }

  it('gives the direction, the open end level and Inferred from the only open end for a riser with one open end', () => {
    const file = linkedFile([makeRiser('R', [member(0), member(1)])]);
    const flow = solveWith(file, [entry(100, 0), entry(0, 1)]);
    const table = riserTable(file, () => null, { flow });
    expect(table.rows).toHaveLength(1);
    expect(cellOf(table, 0, 'Flow direction')).toBe('down');
    expect(cellOf(table, 0, 'Source level')).toBe('Ground');
    expect(cellOf(table, 0, 'Flow set by')).toBe('Inferred from the only open end');
  });

  it('gives Set by hand and the hand-set level for a riser with a hand-set source level', () => {
    const file = linkedFile([{ ...makeRiser('R', [member(0), member(1)]), sourceLevelId: 'l0' }]);
    const flow = solveWith(file, [entry(100, 0), entry(0, 1)]);
    const table = riserTable(file, () => null, { flow });
    expect(cellOf(table, 0, 'Flow set by')).toBe('Set by hand');
    expect(cellOf(table, 0, 'Source level')).toBe('Basement');
  });

  it('gives Not known yet and no source level when the group has two open ends', () => {
    const file = linkedFile([makeRiser('R', [member(0), member(1)])]);
    const flow = solveWith(file, [entry(100, 1), entry(0, 1)]);
    const table = riserTable(file, () => null, { flow });
    expect(cellOf(table, 0, 'Flow set by')).toBe('Not known yet');
    expect(cellOf(table, 0, 'Source level')).toBe('');
  });

  it('gives the same structural direction for a return type', () => {
    const file = linkedFile([makeRiser('R', [member(0), member(1)], {}, { ...vent, flowSense: 'return' })]);
    const flow = solveWith(file, [entry(100, 0), entry(0, 1)]);
    const table = riserTable(file, () => null, { flow });
    expect(cellOf(table, 0, 'Flow direction')).toBe('down');
    expect(cellOf(table, 0, 'Source level')).toBe('Ground');
    expect(cellOf(table, 0, 'Flow set by')).toBe('Inferred from the only open end');
  });

  it('gives the same source level and direction to two risers that share one open end', () => {
    const base = fileWith([
      makeRiser('A', [member(0, { fittingId: 'a' }), member(1, { fittingId: 'a' })]),
      makeRiser('B', [member(1, { fittingId: 'b' }), member(2, { fittingId: 'b' })]),
    ]);
    const file = { ...base, sheets: base.sheets.map((sheet, index) => ({ ...sheet, projectUuid: `p${index}` })) };
    const riserNetworks: RiserNetworkSummary[][] = [
      [{ networkTypeId: vent.id, fittingIds: ['a'], terminalCapacity: 100, hasSource: false, openEnds: 0 }],
      [{ networkTypeId: vent.id, fittingIds: ['a', 'b'], terminalCapacity: 300, hasSource: false, openEnds: 0 }],
      [{ networkTypeId: vent.id, fittingIds: ['b'], terminalCapacity: 50, hasSource: false, openEnds: 1 }],
    ];
    const summaries = new Map<string, SheetSummary>();
    riserNetworks.forEach((items, index) => {
      const projectUuid = `p${index}`;
      summaries.set(projectUuid, {
        version: 2,
        projectUuid,
        savedAt: '2026-01-01T00:00:00Z',
        sourceSizeBytes: 0,
        sourceModifiedMs: 0,
        pages: {},
        tables: [],
        warnings: [],
        riserNetworks: items,
        riserFittingFlow: { a: 'in', b: 'in' },
      });
    });
    const flow = solveBuildingFlow(file, summaries);
    const table = riserTable(file, () => null, { flow });
    expect(table.rows).toHaveLength(2);
    for (const row of [0, 1]) {
      expect(cellOf(table, row, 'Source level')).toBe('First');
      expect(cellOf(table, row, 'Flow set by')).toBe('Inferred from the only open end');
      expect(cellOf(table, row, 'Flow direction')).toBe('down');
    }
  });
});
