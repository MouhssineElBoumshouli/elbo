// team-layer: whether a device's theme was picked by someone or is upstream's stock "Classic" only
// because it was the default. Classic has no id of its own: it is stored as a light/dark/system mode.
export type StoredThemeChoice = {
  /** localStorage "t3code:theme". */
  readonly theme: string | null;
  /** The per-appearance mix ("t3code:theme-halves:v1"), as stored. */
  readonly halves: { readonly light?: string; readonly dark?: string };
  /** The first adoption ("elbo:theme-adopted:v1") already ran on this device. */
  readonly adoptedBefore: boolean;
};

const CLASSIC_MODES = new Set(["light", "dark", "system"]);

export function themeWasPicked(choice: StoredThemeChoice): boolean {
  if (choice.halves.light !== undefined || choice.halves.dark !== undefined) return true;
  if (choice.theme === null) return false;
  if (!CLASSIC_MODES.has(choice.theme)) return true;
  // The first adoption moved "system" to Elbo, so "system" after it means someone went back to
  // Classic. It skipped "light" and "dark", which a mode choice also stores, so those prove nothing.
  return choice.theme === "system" && choice.adoptedBefore;
}
