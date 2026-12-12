import { describe, expect, it } from "vite-plus/test";

import { themeWasPicked } from "./themeDefault";

const choice = (theme: string | null, adoptedBefore = false, halves = {}) => ({
  theme,
  halves,
  adoptedBefore,
});

describe("themeWasPicked", () => {
  it("treats a fresh device as default", () => {
    expect(themeWasPicked(choice(null))).toBe(false);
    expect(themeWasPicked(choice("system"))).toBe(false);
  });

  it("treats Classic stored as a light or dark mode as default, even after the first adoption", () => {
    for (const adoptedBefore of [false, true]) {
      expect(themeWasPicked(choice("light", adoptedBefore))).toBe(false);
      expect(themeWasPicked(choice("dark", adoptedBefore))).toBe(false);
    }
  });

  it("keeps Classic on system once the first adoption had moved it to Elbo", () => {
    expect(themeWasPicked(choice("system", true))).toBe(true);
  });

  it("keeps any named theme", () => {
    expect(themeWasPicked(choice("iris"))).toBe(true);
    expect(themeWasPicked(choice("elbo", true))).toBe(true);
  });

  it("keeps a per-appearance mix", () => {
    expect(themeWasPicked(choice("light", false, { dark: "ocean" }))).toBe(true);
    expect(themeWasPicked(choice(null, false, { light: "iris" }))).toBe(true);
  });
});
