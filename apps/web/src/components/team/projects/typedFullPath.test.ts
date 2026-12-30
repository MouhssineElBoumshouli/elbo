import { expect, it } from "vite-plus/test";

import { typedFullPath } from "./typedFullPath";

it.each([
  ["~//home/me/shop", "/home/me/shop"],
  ["~/C:\\Users\\me", "C:\\Users\\me"],
  ["~/d:/work", "d:/work"],
  ["~/~/shop", "~/shop"],
  ["~/C:", "~/C:"],
  ["~/shop/site", "~/shop/site"],
  ["/home/me//shop", "/home/me//shop"],
])("%s opens %s", (typed, opened) => {
  expect(typedFullPath(typed)).toBe(opened);
});
