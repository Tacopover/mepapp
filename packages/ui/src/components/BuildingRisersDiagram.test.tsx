import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { DiagramLayout, DiagramSpanArrow, RisersLayout } from '../riserDiagram.js';
import { BuildingRisersDiagram, type BuildingRisersDiagramProps } from './BuildingRisersDiagram.js';

const layout: DiagramLayout = {
  levels: [{ id: 'l0', name: 'Level 0', elevationText: 'floor ±0.00 m', elevationMm: 0, yPx: 60, bandTopPx: 0, bandBottomPx: 100 }],
  heightPx: 120,
  levelLinesPx: [],
};

const lanes: RisersLayout = {
  widthPx: 200,
  lanes: [
    { riserId: 'R1', label: 'Supply air riser 1', networkTypeId: 'vent', color: '#2196f3', linePattern: 'solid', xPx: 50, topPx: 20, bottomPx: 90, dots: [] },
  ],
};

function arrow(overrides: Partial<DiagramSpanArrow> = {}): DiagramSpanArrow {
  return { riserId: 'R1', key: 'R1|l0|l1', xPx: 50, yPx: 55, direction: 'up', title: 'Flow goes up: Level 0 to Level 1', ...overrides };
}

function render(spanArrows: DiagramSpanArrow[], selectedId: string | null = null): string {
  const props: BuildingRisersDiagramProps = {
    layout,
    lanes,
    selectedId,
    onSelect: () => {},
    laneAria: new Map(),
    spanArrows,
  };
  return renderToStaticMarkup(createElement(BuildingRisersDiagram, props));
}

describe('BuildingRisersDiagram inferred flow', () => {
  it('draws an inferred arrow with an empty head and the inferred class and attribute', () => {
    const html = render([arrow({ inferred: true })]);
    expect(html).toContain('class="mep-rd-arrow mep-rd-arrow--inferred"');
    expect(html).toContain('data-inferred="true"');
    expect(html).toContain('fill:var(--surface)');
  });

  it('adds the selected class to an inferred arrow of the selected lane', () => {
    const html = render([arrow({ inferred: true })], 'R1');
    expect(html).toContain('class="mep-rd-arrow mep-rd-arrow--inferred mep-rd-arrow--selected"');
  });

  it('keeps a not inferred arrow as it was: no inferred class, no attribute', () => {
    const html = render([arrow()]);
    expect(html).toContain('class="mep-rd-arrow"');
    expect(html).not.toContain('mep-rd-arrow--inferred');
    expect(html).not.toContain('data-inferred');
  });

  it('shows the inferred legend row only when an arrow is inferred', () => {
    expect(render([arrow({ inferred: true })])).toContain('data-testid="riser-legend-inferred"');
    expect(render([arrow({ inferred: true })])).toContain('inferred flow');
    expect(render([arrow()])).not.toContain('riser-legend-inferred');
    expect(render([])).not.toContain('riser-legend-inferred');
  });
});
