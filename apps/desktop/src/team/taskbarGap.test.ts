import { describe, expect, it } from "vite-plus/test";

import { taskbarGap } from "./taskbarGap.logic.ts";

const screen = { x: 0, y: 0, width: 1920, height: 1080 };

describe("taskbarGap", () => {
  it("finds the rows a maximized window leaves for a hidden taskbar", () => {
    const content = { ...screen, height: 1078 };
    expect(taskbarGap({ workArea: screen, content, scaleFactor: 1 })).toEqual({
      x: 0,
      y: 1078,
      width: 1920,
      height: 2,
    });
  });

  it("finds them on the side of a second screen", () => {
    const workArea = { ...screen, x: -1920 };
    const content = { ...workArea, x: -1918, width: 1918 };
    expect(taskbarGap({ workArea, content, scaleFactor: 1 })).toEqual({
      x: -1920,
      y: 0,
      width: 2,
      height: 1080,
    });
  });

  it("leaves no bare pixel at 150%, where the edge falls inside a unit", () => {
    const workArea = { x: 0, y: 0, width: 1280, height: 720 };
    const content = { ...workArea, height: 719 };
    expect(taskbarGap({ workArea, content, scaleFactor: 1.5 })).toEqual({
      x: 0,
      y: 718,
      width: 1280,
      height: 2,
    });
  });

  it("needs nothing when the page reaches every edge, or a taskbar stays on screen", () => {
    expect(taskbarGap({ workArea: screen, content: screen, scaleFactor: 1 })).toBeNull();
    const content = { ...screen, height: 1032 };
    expect(taskbarGap({ workArea: screen, content, scaleFactor: 1 })).toBeNull();
  });
});
