/**
 * team-layer: plain faults a person would notice on a web page, worked out from measurements.
 * Agents read a page's text and miss them, so Elbo's browser reports them with every snapshot.
 */
import * as Schema from "effect/Schema";

/** Red, green and blue from 0 to 255, alpha from 0 to 1. */
const Colour = Schema.Tuple([Schema.Number, Schema.Number, Schema.Number, Schema.Number]);
export type Colour = typeof Colour.Type;

const Box = Schema.Struct({
  left: Schema.Number,
  top: Schema.Number,
  right: Schema.Number,
  bottom: Schema.Number,
});
export type Box = typeof Box.Type;

const NamedBox = Schema.Struct({ name: Schema.String, box: Box });

/** What `pageLook.raw.js` measures. Boxes are relative to the screen as it is scrolled now. */
const PageLook = Schema.Struct({
  width: Schema.Number,
  height: Schema.Number,
  pageWidth: Schema.Number,
  scrollsSideways: Schema.Boolean,
  scrolled: Schema.Number,
  canScroll: Schema.Number,
  texts: Schema.Array(
    Schema.Struct({
      text: Schema.String,
      colour: Colour,
      /** Backgrounds from the text outwards; the page itself is white below them. */
      layers: Schema.Array(Colour),
    }),
  ),
  controls: Schema.Array(NamedBox),
  /** Elements that stay in place while the page scrolls. */
  pins: Schema.Array(NamedBox),
});
export type PageLook = typeof PageLook.Type;

/** The page runs the measuring, so its answer is checked before use. */
export const readPageLook = Schema.decodeUnknownOption(PageLook);

const MAX_FAULTS = 6;
/** Far below the 4.5 accessibility asks for: at this point the text is simply gone. */
const UNREADABLE_CONTRAST = 1.5;
/** A pin this large is a dialog, which covers the page on purpose. */
const DIALOG_SHARE = 0.6;
const SIDEWAYS_SLACK = 8;

const WHITE: Colour = [255, 255, 255, 1];

const over = (top: Colour, below: Colour): Colour => {
  const mix = (a: number, b: number) => a * top[3] + b * (1 - top[3]);
  return [mix(top[0], below[0]), mix(top[1], below[1]), mix(top[2], below[2]), 1];
};

const luminance = ([r, g, b]: Colour) => {
  const linear = (value: number) => {
    const share = value / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
};

/** From 1, the same colour, to 21, black on white. */
export const contrast = (colour: Colour, layers: ReadonlyArray<Colour>) => {
  const background = layers.reduceRight((below, layer) => over(layer, below), WHITE);
  const a = luminance(over(colour, background));
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

const middle = ({ left, top, right, bottom }: Box) => ({
  x: (left + right) / 2,
  y: (top + bottom) / 2,
});

/** True when no amount of scrolling brings the control out from under the pin. */
export const alwaysCovered = (control: Box, pin: Box, look: PageLook) => {
  const { x, y } = middle(control);
  if (x < pin.left || x > pin.right) return false;
  const lowest = Math.min(look.height, y + look.scrolled);
  const highest = Math.max(0, y + look.scrolled - look.canScroll);
  return highest <= lowest && pin.top <= highest && pin.bottom >= lowest;
};

const isDialog = ({ box }: typeof NamedBox.Type, look: PageLook) =>
  (box.right - box.left) * (box.bottom - box.top) > DIALOG_SHARE * look.width * look.height;

/** One plain sentence per fault, the worst kinds first; empty when nothing stands out. */
export function pageFaults(look: PageLook): ReadonlyArray<string> {
  const pins = look.pins.filter((pin) => !isDialog(pin, look));
  const covered = look.controls.flatMap(({ name, box }) => {
    const pin = pins.find((candidate) => alwaysCovered(box, candidate.box, look));
    return pin ? [`"${name}" cannot be clicked: "${pin.name}" covers it.`] : [];
  });
  const unreadable = look.texts
    .filter(({ colour, layers }) => contrast(colour, layers) < UNREADABLE_CONTRAST)
    .map(({ text }) => `"${text}" cannot be read: it has nearly the colour of its background.`);
  const wide =
    look.scrollsSideways && look.pageWidth > look.width + SIDEWAYS_SLACK
      ? [`The page is wider than the screen (${look.pageWidth} of ${look.width}).`]
      : [];
  return [...new Set([...covered, ...unreadable, ...wide])].slice(0, MAX_FAULTS);
}
