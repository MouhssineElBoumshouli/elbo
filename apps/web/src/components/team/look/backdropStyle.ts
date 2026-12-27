// team-layer: Settings -> Appearance -> Workspace backdrop & Frosted surfaces (per device).
// Keeps Clean Studio as the fast default while offering living Pixel Sharks, ASCII Drift,
// World Map, and glossy frosted glass surfaces inspired by modern studio harnesses.
import { useSyncExternalStore } from "react";

export type ElboBackdropMode = "clean" | "pixel-koi" | "ascii-drift" | "world-map";

const BACKDROP_KEY = "elbo:backdrop:v1";
const FROSTED_KEY = "elbo:frosted-surfaces:v1";
const ANIMATE_KEY = "elbo:backdrop-animate:v1";

const VALID_BACKDROPS = new Set<ElboBackdropMode>([
  "clean",
  "pixel-koi",
  "ascii-drift",
  "world-map",
]);

const listeners = new Set<() => void>();
const notify = () => {
  for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

function readElboBackdrop(): ElboBackdropMode {
  try {
    const raw = window.localStorage.getItem(BACKDROP_KEY);
    if (raw && VALID_BACKDROPS.has(raw as ElboBackdropMode)) {
      return raw as ElboBackdropMode;
    }
  } catch {
    // Ignore storage unavailability in restricted contexts.
  }
  return "clean";
}

function readElboFrosted(): boolean {
  try {
    return window.localStorage.getItem(FROSTED_KEY) === "on";
  } catch {
    return false;
  }
}

function readElboBackdropAnimate(): boolean {
  try {
    // The person picked a moving picture, so Windows' animations being off does not stop it; the
    // switch under it does.
    return window.localStorage.getItem(ANIMATE_KEY) !== "off";
  } catch {
    return true;
  }
}

function syncElboBackdropDom(): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const backdrop = readElboBackdrop();
  const frosted = readElboFrosted();
  root.dataset.elboBackdrop = backdrop;
  root.dataset.elboFrosted = frosted ? "on" : "off";
  // Keep navy.css World Map selectors aligned with the unified backdrop choice.
  const mapOn = backdrop === "world-map" ? "on" : "off";
  root.dataset.teamMapDark = mapOn;
  root.dataset.teamMapLight = mapOn;
}

export function setElboBackdrop(mode: ElboBackdropMode): void {
  try {
    window.localStorage.setItem(BACKDROP_KEY, mode);
    // Turning on an atmospheric backdrop automatically pairs it with frosted glass surfaces;
    // returning to Clean keeps the user's explicit frosted preference untouched.
    if (mode === "pixel-koi" || mode === "ascii-drift") {
      window.localStorage.setItem(FROSTED_KEY, "on");
    }
  } catch {
    // Ignore storage unavailability.
  }
  syncElboBackdropDom();
  notify();
}

export function setElboFrosted(on: boolean): void {
  try {
    window.localStorage.setItem(FROSTED_KEY, on ? "on" : "off");
  } catch {
    // Ignore storage unavailability.
  }
  syncElboBackdropDom();
  notify();
}

export function setElboBackdropAnimate(on: boolean): void {
  try {
    window.localStorage.setItem(ANIMATE_KEY, on ? "on" : "off");
  } catch {
    // Ignore storage unavailability.
  }
  notify();
}

export function useElboBackdrop(): ElboBackdropMode {
  return useSyncExternalStore(subscribe, readElboBackdrop, () => "clean");
}

export function useElboFrosted(): boolean {
  return useSyncExternalStore(subscribe, readElboFrosted, () => false);
}

export function useElboBackdropAnimate(): boolean {
  return useSyncExternalStore(subscribe, readElboBackdropAnimate, () => true);
}

export function startElboBackdrop(): void {
  syncElboBackdropDom();
}
