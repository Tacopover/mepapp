import { describe, expect, it } from 'vitest';
import { layoutRiserTip } from './riserTipLayout.js';

const base = { ringY: 300, canvasWidth: 322, tipWidth: 100, tipHeight: 20, gap: 14 };

describe('layoutRiserTip', () => {
  it('keeps the box centred when it fits', () => {
    expect(layoutRiserTip({ ...base, ringX: 161 })).toEqual({ dx: 0, below: false });
  });

  it('shifts right when the box would be cut on the left', () => {
    expect(layoutRiserTip({ ...base, ringX: 20 })).toEqual({ dx: 34, below: false });
  });

  it('shifts left when the box would be cut on the right', () => {
    expect(layoutRiserTip({ ...base, ringX: 300 })).toEqual({ dx: -32, below: false });
  });

  it('centres the box on the canvas when the box is wider than the canvas', () => {
    expect(layoutRiserTip({ ...base, ringX: 50, tipWidth: 395 })).toEqual({ dx: 111, below: false });
    expect(layoutRiserTip({ ...base, ringX: 300, tipWidth: 395 })).toEqual({ dx: -139, below: false });
  });

  it('puts the box below the ring when the box would be cut at the top', () => {
    expect(layoutRiserTip({ ...base, ringX: 161, ringY: 30 })).toEqual({ dx: 0, below: true });
  });

  it('keeps the box above the ring when the ring is far below the top', () => {
    expect(layoutRiserTip({ ...base, ringX: 161, ringY: 200 })).toEqual({ dx: 0, below: false });
  });

  it('accepts a box that ends exactly 4 px from the left edge', () => {
    expect(layoutRiserTip({ ...base, ringX: 54 })).toEqual({ dx: 0, below: false });
  });

  it('accepts a box that ends exactly 4 px from the right edge', () => {
    expect(layoutRiserTip({ ...base, ringX: 268 })).toEqual({ dx: 0, below: false });
  });

  it('accepts a box whose top is exactly 4 px from the canvas top', () => {
    expect(layoutRiserTip({ ...base, ringX: 161, ringY: 38 })).toEqual({ dx: 0, below: false });
  });

  it('puts the box below when its top is 1 px above the 4 px margin', () => {
    expect(layoutRiserTip({ ...base, ringX: 161, ringY: 37 })).toEqual({ dx: 0, below: true });
  });

  it('shifts right so the box starts at marginLeft when the left margin is wider', () => {
    expect(layoutRiserTip({ ...base, ringX: 20, marginLeft: 52 })).toEqual({ dx: 82, below: false });
  });

  it('uses marginRight for the right edge', () => {
    expect(layoutRiserTip({ ...base, ringX: 300, marginRight: 20 })).toEqual({ dx: -48, below: false });
  });

  it('centres the box in the free span when the box is wider than the span', () => {
    expect(layoutRiserTip({ ...base, ringX: 100, tipWidth: 300, marginLeft: 52 })).toEqual({ dx: 85, below: false });
  });
});
