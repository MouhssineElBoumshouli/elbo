// team-layer: choices kept on this device (localStorage), such as simple mode, glass and the
// backdrop.
import { useSyncExternalStore } from "react";

export function readDeviceFlag(stored: string | null, fallback: boolean): boolean {
  if (stored === "on") return true;
  if (stored === "off") return false;
  return fallback;
}

/** `parse` turns what is stored, null for nothing, into the choice. */
export function deviceChoice<Choice>(key: string, parse: (stored: string | null) => Choice) {
  const listeners = new Set<() => void>();
  const read = (): Choice => {
    try {
      return parse(window.localStorage.getItem(key));
    } catch {
      return parse(null);
    }
  };
  const set = (stored: string): void => {
    try {
      window.localStorage.setItem(key, stored);
    } catch {}
    for (const listener of listeners) listener();
  };
  /** Same-tab changes and other windows' changes; returns the unsubscribe. */
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    const onStorage = (event: StorageEvent) => {
      if (event.key === key) listener();
    };
    // Stores subscribe at module load, which unit tests run without a real window.
    globalThis.window?.addEventListener?.("storage", onStorage);
    return () => {
      listeners.delete(listener);
      globalThis.window?.removeEventListener?.("storage", onStorage);
    };
  };
  const use = (): Choice => useSyncExternalStore(subscribe, read, () => parse(null));
  return { read, set, subscribe, use };
}

export function deviceFlag(key: string, fallback: () => boolean) {
  const choice = deviceChoice(key, (stored) => readDeviceFlag(stored, fallback()));
  return { ...choice, set: (on: boolean) => choice.set(on ? "on" : "off") };
}
