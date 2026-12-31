import { describe, expect, it } from "vite-plus/test";

import { readDeviceFlag } from "./deviceFlag";

describe("a choice kept on this device", () => {
  it("falls back until the person chooses, and ignores garbage", () => {
    expect(readDeviceFlag(null, true)).toBe(true);
    expect(readDeviceFlag("garbage", false)).toBe(false);
    expect(readDeviceFlag("off", true)).toBe(false);
    expect(readDeviceFlag("on", false)).toBe(true);
  });
});
