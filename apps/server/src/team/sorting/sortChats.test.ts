import { expect, it } from "vite-plus/test";

import { placesOf, sortPrompt } from "./sortChats.ts";

const input = {
  profiles: ["School", "Personal"],
  groups: [{ profile: "School", name: "Optimization class" }],
  chats: [
    { key: "a", title: "Hopfield\nMotion Deck" },
    { key: "b", title: "Brick video" },
    { key: "c", title: "Diet" },
  ],
};

it("numbers the chats and names the projects that exist", () => {
  const prompt = sortPrompt(input);
  expect(prompt).toContain("1. Hopfield Motion Deck\n2. Brick video\n3. Diet");
  expect(prompt).toContain("- School: Optimization class");
});

it("drops unknown profiles and numbers, and keeps a chat's first place", () => {
  const reply = {
    places: [
      { profile: "school ", project: "Optimization class", chats: [1, 99] },
      { profile: "Personal", project: " ", chats: [3, 1] },
      { profile: "Work", project: "Videos", chats: [2] },
    ],
  };
  expect(placesOf(input, reply).places).toEqual([
    { key: "a", profile: "School", group: "Optimization class" },
    { key: "c", profile: "Personal", group: null },
  ]);
});
