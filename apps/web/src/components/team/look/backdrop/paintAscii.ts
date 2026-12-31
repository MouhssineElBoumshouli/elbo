// team-layer: the ASCII Drift backdrop.
const ASCII_GLYPHS = ["·", ":", "~", "+", "░", "▒"] as const;

export function drawAsciiDriftFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  isDark: boolean,
  compact: boolean,
): void {
  const colW = compact ? 12 : 16;
  const rowH = compact ? 16 : 22;
  const cols = Math.ceil(width / colW);
  const rows = Math.ceil(height / rowH);
  const midC = cols * 0.5;
  const midR = rows * 0.5;
  ctx.clearRect(0, 0, width, height);
  ctx.font = compact
    ? "10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    : "13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const baseAlpha = compact ? (isDark ? 0.54 : 0.44) : isDark ? 0.42 : 0.26;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const radial = Math.hypot((c - midC) * 0.14, (r - midR) * 0.18);
      const wave =
        Math.sin(c * 0.13 + r * 0.08 - t * 1.15) * 0.46 +
        Math.cos(r * 0.15 - c * 0.07 + t * 0.88) * 0.34 +
        Math.sin(radial * 1.35 - t * 1.3) * 0.2;
      const norm = (wave + 1) * 0.5;
      if (norm < 0.44) continue;
      const idx = Math.min(
        ASCII_GLYPHS.length - 1,
        Math.floor(((norm - 0.44) / 0.56) * ASCII_GLYPHS.length),
      );
      const glyph = ASCII_GLYPHS[idx];
      if (!glyph) continue;
      const alpha = baseAlpha * ((norm - 0.38) / 0.62);
      ctx.fillStyle = isDark ? `rgba(186, 198, 224, ${alpha})` : `rgba(51, 65, 85, ${alpha})`;
      ctx.fillText(glyph, c * colW + colW * 0.5, r * rowH + rowH * 0.5);
    }
  }
}
