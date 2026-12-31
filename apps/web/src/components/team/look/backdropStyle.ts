// team-layer: Settings -> Appearance -> Workspace backdrop, its motion, and glass surfaces, kept per
// device. <html> carries the choices, so backdrop.css and glass.css need no React.
import { deviceChoice, deviceFlag } from "../deviceFlag";
import { subscribeReducedTransparency, reducedTransparency } from "./reducedTransparency";

const BACKDROPS = ["clean", "pixel-koi", "ascii-drift", "world-map"] as const;
export type ElboBackdropMode = (typeof BACKDROPS)[number];

const backdrop = deviceChoice<ElboBackdropMode>(
  "elbo:backdrop:v1",
  (stored) => BACKDROPS.find((mode) => mode === stored) ?? "clean",
);
const glass = deviceFlag("elbo:frosted-surfaces:v1", () => true);
// The person picked a moving picture, so Windows' animations being off does not stop it; its own
// switch does.
const motion = deviceFlag("elbo:backdrop-animate:v1", () => true);

export const setElboGlass = glass.set;
export const useElboGlass = glass.use;
export const setElboBackdropAnimate = motion.set;
export const useElboBackdropAnimate = motion.use;

export const setElboBackdrop: (mode: ElboBackdropMode) => void = backdrop.set;
export const useElboBackdrop = backdrop.use;

export function startElboBackdrop(): void {
  const apply = () => {
    const { dataset } = document.documentElement;
    dataset.elboBackdrop = backdrop.read();
    dataset.elboGlass = glass.read() && !reducedTransparency() ? "on" : "off";
  };
  backdrop.subscribe(apply);
  glass.subscribe(apply);
  subscribeReducedTransparency(apply);
  apply();
}
