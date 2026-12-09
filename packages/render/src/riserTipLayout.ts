const MARGIN_PX = 4;

/** Where the refusal tip of a ring goes, in screen px of the canvas. `ringX`/`ringY`: the ring centre on the canvas. `canvasWidth`: width of the canvas. `tipWidth`/`tipHeight`: the size of the tip box incl. padding. `marginLeft`/`marginRight`: the blocked px on each side (default 4). Returns the horizontal shift of the box centre from the ring centre (dx, screen px) and whether the box goes below the ring. The box keeps 4 px from the canvas top. */
export function layoutRiserTip(input: { ringX: number; ringY: number; canvasWidth: number; tipWidth: number; tipHeight: number; gap: number; marginLeft?: number; marginRight?: number }): { dx: number; below: boolean } {
  const { ringX, ringY, canvasWidth, tipWidth, tipHeight, gap, marginLeft = MARGIN_PX, marginRight = MARGIN_PX } = input;
  const halfWidth = tipWidth / 2;
  let dx: number;
  if (tipWidth > canvasWidth - marginLeft - marginRight) {
    dx = (marginLeft + canvasWidth - marginRight) / 2 - ringX;
  } else {
    const minDx = marginLeft + halfWidth - ringX;
    const maxDx = canvasWidth - marginRight - halfWidth - ringX;
    dx = Math.min(Math.max(0, minDx), maxDx);
  }
  const below = ringY - gap - tipHeight < MARGIN_PX;
  return { dx, below };
}
