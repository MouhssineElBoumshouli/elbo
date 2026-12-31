// team-layer: Settings -> Appearance -> Workspace backdrop, its motion, and glass surfaces, kept per
// device. <html> carries the choices, so backdrop.css and glass.css need no React.
import { useSyncExternalStore } from "react";

import { deviceFlag } from "../deviceFlag";
import { subscribeReducedTransparency, reducedTransparency } from "./reducedTransparency";

const BACKDROPS = ["clean", "pixel-koi", "ascii-drift", "world-map"] as const;
export type ElboBackdropMode = (typeof BACKDROPS)[number];

const BACKDROP_KEY = "elbo:backdrop:v1";
const listeners = new Set<() => void>();

const glass = deviceFlag("elbo:frosted-surfaces:v1", () => true);
// The person picked a moving picture, so Windows' animations being off does not stop it; its own
// switch does.
const motion = deviceFlag("elbo:backdrop-animate:v1", () => true);

export const setElboFrosted = glass.set;
export const useElboFrosted = glass.use;
export const setElboBackdropAnimate = motion.set;
export const useElboBackdropAnimate = motion.use;

function readElboBackdrop(): ElboBackdropMode {
  try {
    const stored = window.localStorage.getItem(BACKDROP_KEY);
    return BACKDROPS.find((mode) => mode === stored) ?? "clean";
  } catch {
    return "clean";
  }
}

export function setElboBackdrop(mode: ElboBackdropMode): void {
  try {
    window.localStorage.setItem(BACKDROP_KEY, mode);
  } catch {
    // No storage: nothing to remember, so the backdrop stays as it is.
  }
  for (const listener of listeners) listener();
}

function subscribeBackdrop(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === BACKDROP_KEY) listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useElboBackdrop(): ElboBackdropMode {
  return useSyncExternalStore(subscribeBackdrop, readElboBackdrop, () => "clean");
}

export function startElboBackdrop(): void {
  const apply = () => {
    const { dataset } = document.documentElement;
    dataset.elboBackdrop = readElboBackdrop();
    dataset.elboGlass = glass.read() && !reducedTransparency() ? "on" : "off";
  };
  subscribeBackdrop(apply);
  glass.subscribe(apply);
  subscribeReducedTransparency(apply);
  apply();
}
