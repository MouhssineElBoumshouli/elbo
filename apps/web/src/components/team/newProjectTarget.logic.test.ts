import { describe, expect, it } from "vite-plus/test";

import {
  isRepositoryAddress,
  newProjectTarget,
  pickedProjectsFolder,
} from "./newProjectTarget.logic";

describe("newProjectTarget", () => {
  it("reads a typed folder before the name, else uses the picked folder or the default", () => {
    expect(newProjectTarget("~/code/club shop", null)).toEqual({
      name: "club shop",
      parentFolder: "~/code",
    });
    expect(newProjectTarget("C:\\Users\\sara\\Shop", null)).toEqual({
      name: "Shop",
      parentFolder: "C:\\Users\\sara",
    });
    expect(newProjectTarget("Shop", "/srv/apps")).toEqual({
      name: "Shop",
      parentFolder: "/srv/apps",
    });
    expect(newProjectTarget("Shop", null)).toEqual({ name: "Shop", parentFolder: null });
    expect(newProjectTarget("Biology 12/2026", null)).toEqual({
      name: "Biology 12/2026",
      parentFolder: null,
    });
    expect(pickedProjectsFolder("\\\\wsl.localhost\\Ubuntu\\home\\sara\\code")).toBe(
      "/home/sara/code",
    );
  });

  it("tells an address to copy from apart from a plain word", () => {
    expect(isRepositoryAddress("https://github.com/sara/shop")).toBe(true);
    expect(isRepositoryAddress("git@github.com:sara/shop.git")).toBe(true);
    expect(isRepositoryAddress("bonjour tout le monde")).toBe(false);
  });
});
