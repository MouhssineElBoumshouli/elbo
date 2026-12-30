// team-layer: half-written text that survives leaving the page, kept in this browser.
import { useState } from "react";

const PREFIX = "elbo:draft-text:";

export function readKeptText(key: string): string {
  try {
    return localStorage.getItem(PREFIX + key) ?? "";
  } catch {
    return "";
  }
}

/** Like `useState("")`; without a key nothing is kept. */
export function useKeptText(key: string | null, start = "") {
  const [text, setText] = useState(() => (key === null ? start : readKeptText(key) || start));
  const write = (next: string) => {
    setText(next);
    if (key === null) return;
    try {
      if (next === "") localStorage.removeItem(PREFIX + key);
      else localStorage.setItem(PREFIX + key, next);
    } catch {}
  };
  return [text, write] as const;
}
