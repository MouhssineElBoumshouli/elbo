import * as Option from "effect/Option";
import { describe, expect, it } from "vite-plus/test";

import {
  alwaysCovered,
  contrast,
  pageFaults,
  readPageLook,
  type Colour,
  type PageLook,
} from "./pageFaults.ts";

const white: Colour = [255, 255, 255, 1];
const black: Colour = [0, 0, 0, 1];
const page: PageLook = {
  width: 390,
  height: 800,
  pageWidth: 390,
  scrollsSideways: true,
  scrolled: 0,
  canScroll: 0,
  texts: [],
  controls: [],
  pins: [],
};
const box = (left: number, top: number, right: number, bottom: number) => ({
  left,
  top,
  right,
  bottom,
});
const banner = { name: "Free coffee", box: box(0, 700, 390, 800) };
const order = { name: "Place order", box: box(20, 740, 370, 780) };

describe("contrast", () => {
  it("runs from 1 for the same colour to 21 for black on white", () => {
    expect(contrast(white, [white])).toBeCloseTo(1);
    expect(contrast(black, [white])).toBeCloseTo(21);
  });

  it("mixes see-through layers and takes the bare page for white", () => {
    expect(contrast(white, [])).toBeCloseTo(1);
    expect(contrast(white, [[0, 0, 0, 0.8], white])).toBeGreaterThan(10);
  });
});

describe("alwaysCovered", () => {
  it("is true when the page cannot scroll the button free", () => {
    expect(alwaysCovered(order.box, banner.box, page)).toBe(true);
    expect(alwaysCovered(box(20, 940, 370, 980), banner.box, { ...page, canScroll: 200 })).toBe(
      true,
    );
  });

  it("is false when scrolling frees it, from any scroll position", () => {
    expect(alwaysCovered(order.box, banner.box, { ...page, canScroll: 200 })).toBe(false);
    expect(
      alwaysCovered(box(20, 540, 370, 580), banner.box, { ...page, canScroll: 200, scrolled: 200 }),
    ).toBe(false);
  });

  it("is false beside the pin", () => {
    expect(alwaysCovered(order.box, box(380, 700, 390, 800), page)).toBe(false);
  });
});

describe("pageFaults", () => {
  it("finds nothing on a sound page", () => {
    expect(
      pageFaults({
        ...page,
        texts: [{ text: "Total", colour: black, layers: [white] }],
        controls: [{ name: "Add", box: box(20, 100, 120, 140) }],
        pins: [banner],
      }),
    ).toEqual([]);
  });

  it("names the covered button, the unreadable text and the page that is too wide", () => {
    expect(
      pageFaults({
        ...page,
        pageWidth: 520,
        texts: [{ text: "Thank you", colour: white, layers: [white] }],
        controls: [order],
        pins: [banner],
      }),
    ).toEqual([
      '"Place order" cannot be clicked: "Free coffee" covers it.',
      '"Thank you" cannot be read: it has nearly the colour of its background.',
      "The page is wider than the screen (520 of 390).",
    ]);
  });

  it("leaves an open dialog alone", () => {
    const dialog = { name: "Sign in", box: box(0, 0, 390, 800) };
    expect(pageFaults({ ...page, controls: [order], pins: [dialog] })).toEqual([]);
  });
});

describe("readPageLook", () => {
  it("reads what the script measured and refuses anything else a page answers", () => {
    expect(Option.getOrUndefined(readPageLook(page))).toEqual(page);
    expect(Option.isNone(readPageLook({ ...page, texts: undefined }))).toBe(true);
    expect(Option.isNone(readPageLook("nothing"))).toBe(true);
  });
});
