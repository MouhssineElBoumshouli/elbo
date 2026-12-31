// team-layer: the system's "reduce transparency" choice, which keeps every kind of glass solid.
const REDUCED_TRANSPARENCY = "(prefers-reduced-transparency: reduce)";

export function reducedTransparency(): boolean {
  return window.matchMedia(REDUCED_TRANSPARENCY).matches;
}

export function subscribeReducedTransparency(listener: () => void): () => void {
  const query = window.matchMedia(REDUCED_TRANSPARENCY);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}
