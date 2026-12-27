import type * as Electron from "electron";

/** Chromium leaves two pixels; more than this is a taskbar that stays on screen. */
const WIDEST_GAP = 4;

/**
 * The edge of the screen a maximized window leaves bare for a taskbar that hides itself. Chromium
 * gives that sliver up so the taskbar can still slide in, and nothing paints it. Null when the
 * page reaches every edge.
 */
export function taskbarGap(input: {
  readonly workArea: Electron.Rectangle;
  readonly content: Electron.Rectangle;
  readonly scaleFactor: number;
}): Electron.Rectangle | null {
  const { workArea: area, content } = input;
  const areaRight = area.x + area.width;
  const areaBottom = area.y + area.height;
  const right = content.x + content.width;
  const bottom = content.y + content.height;
  // On a fractional scale the edge falls inside a unit, so the strip starts one earlier.
  const overlap = Number.isInteger(input.scaleFactor) ? 0 : 1;
  const isGap = (size: number) => size > 0 && size <= WIDEST_GAP;

  if (isGap(areaBottom - bottom)) {
    const y = bottom - overlap;
    return { x: area.x, y, width: area.width, height: areaBottom - y };
  }
  if (isGap(content.y - area.y)) {
    return { x: area.x, y: area.y, width: area.width, height: content.y - area.y + overlap };
  }
  if (isGap(areaRight - right)) {
    const x = right - overlap;
    return { x, y: area.y, width: areaRight - x, height: area.height };
  }
  if (isGap(content.x - area.x)) {
    return { x: area.x, y: area.y, width: content.x - area.x + overlap, height: area.height };
  }
  return null;
}
