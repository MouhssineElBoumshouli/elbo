// team-layer: the folder box opens with "~/" already in it. A full address typed after it means
// that address, not a folder inside home. Pasting is handled by resolvePastedPath.
export function typedFullPath(text: string): string {
  return /^~\/(?:\/|~[\\/]|[A-Za-z]:[\\/])/.test(text) ? text.slice(2) : text;
}
