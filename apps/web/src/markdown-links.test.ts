import { describe, expect, it } from "vite-plus/test";

import {
  isLocalEditorFileHref,
  resolveInlineCodeFileLinkMeta,
  resolveMarkdownFileLinkMeta,
} from "./markdown-links";
import { markdownUrlTransform } from "./components/chat/markdownUrlTransform";
import {
  markdownFileCopyPaths,
  markdownFileEditorTarget,
  resolveMarkdownFileHostPath,
} from "./markdownFileHostPath";

describe("isLocalEditorFileHref", () => {
  it("accepts absolute file deep links of known editors", () => {
    for (const href of [
      "cursor://file/Users/me/repo/file.md:186",
      "vscode://file/Users/me/repo/file.md:3:7",
      "vscode-insiders://file/Users/me/repo/file.md",
      "VSCODE://file/C:/Users/me/repo/file.md:3",
    ]) {
      expect(isLocalEditorFileHref(href), href).toBe(true);
    }
  });

  it("rejects other hosts, userinfo, relative paths, and unknown schemes", () => {
    for (const href of [
      "cursor://anysphere.cursor-deeplink/prompt?text=hi",
      "vscode://user@file/Users/me/repo/file.md",
      "vscode://file:8080/Users/me/repo/file.md",
      "vscode://vscode-remote/ssh-remote+example.com/home/user/project",
      "cursor://file",
      "cursor:file/Users/me/repo/file.md",
      "foo://file/Users/me/repo/file.md",
      "zed://file/Users/me/repo/file.md",
      "javascript:alert(1)",
      "./file.md",
      "",
    ]) {
      expect(isLocalEditorFileHref(href), href).toBe(false);
    }
  });
});

describe("relative links inside a rendered host file", () => {
  it("anchor to the file's directory while workspace membership follows cwd", () => {
    const meta = resolveMarkdownFileLinkMeta("appendix.md", "/repo", "/tmp/report");
    expect(meta).toMatchObject({
      filePath: "/tmp/report/appendix.md",
      workspaceRelativePath: null,
    });
    const inline = resolveInlineCodeFileLinkMeta("Makefile:12", "/repo", "/tmp/report");
    expect(inline).toMatchObject({ filePath: "/tmp/report/Makefile", line: 12 });
    expect(resolveMarkdownFileLinkMeta("src/main.ts", "/repo", "/repo/docs")).toMatchObject({
      filePath: "/repo/docs/src/main.ts",
      workspaceRelativePath: "docs/src/main.ts",
    });
  });
});

describe("resolveInlineCodeFileLinkMeta", () => {
  it("links bare filenames only when a line suffix marks them as file references", () => {
    expect(resolveInlineCodeFileLinkMeta("script.ts:10", "/Users/julius/project")).toMatchObject({
      targetPath: "/Users/julius/project/script.ts:10",
      line: 10,
    });
    expect(resolveInlineCodeFileLinkMeta("AGENTS.md", "/Users/julius/project")).toBeNull();
  });

  it("ignores hosts, ports, and versions", () => {
    expect(resolveInlineCodeFileLinkMeta("127.0.0.1:3000", "/Users/julius/project")).toBeNull();
    expect(resolveInlineCodeFileLinkMeta("localhost:3000", "/Users/julius/project")).toBeNull();
    expect(
      resolveInlineCodeFileLinkMeta("example.com/index.html", "/Users/julius/project"),
    ).toBeNull();
    expect(resolveInlineCodeFileLinkMeta("example.com:8080", "/Users/julius/project")).toBeNull();
    expect(resolveInlineCodeFileLinkMeta("10.0.0.1:80:1", "/Users/julius/project")).toBeNull();
    expect(
      resolveInlineCodeFileLinkMeta("localhost/index.html", "/Users/julius/project"),
    ).toBeNull();
    expect(
      resolveInlineCodeFileLinkMeta("example.uk/index.html", "/Users/julius/project"),
    ).toBeNull();
  });
});

describe("chat file chip paths", () => {
  const cwd = String.raw`C:\Users\alice\project`;

  it("opens and copies the indexed file for a bare filename, preserving its line and column", async () => {
    const meta = resolveMarkdownFileLinkMeta("user.ts:261:7", cwd);
    if (!meta) throw new Error("Expected a file link");
    const hostPath = await resolveMarkdownFileHostPath({
      meta,
      cwd,
      findWorkspaceMatch: async () => "src/discord/events/user.ts",
    });

    expect(markdownFileEditorTarget(meta, hostPath)).toBe(
      String.raw`C:\Users\alice\project\src\discord\events\user.ts:261:7`,
    );
    expect(markdownFileCopyPaths(meta, hostPath, cwd)).toEqual({
      fullPath: String.raw`C:\Users\alice\project\src\discord\events\user.ts:261:7`,
      relativePath: "src/discord/events/user.ts:261:7",
    });
  });
});

describe("files of a WSL project named from Windows", () => {
  const share = "//wsl.localhost/Ubuntu/home/me/shop/index.html";

  it.each([
    [share, "/home/me/shop", "/home/me/shop/index.html"],
    [`${share}#L5`, "/home/me/shop", "/home/me/shop/index.html:5"],
    ["\\\\wsl.localhost\\Ubuntu\\home\\me\\shop\\a.ts", "/home/me/shop", "/home/me/shop/a.ts"],
    ["//wsl.localhost/Ubuntu/home/me/my%20shop/a.ts", "/home/me/my shop", "/home/me/my shop/a.ts"],
    ["//wsl.localhost/Ubuntu/home/me/caf%C3%A9/a.ts", "/home/me/café", "/home/me/café/a.ts"],
    [`file:${share}`, "/home/me/shop", "/home/me/shop/index.html"],
    [`file://${share}`, "/home/me/shop", "/home/me/shop/index.html"],
    [`file:///${share}`, "/home/me/shop", "/home/me/shop/index.html"],
    [
      "file:///\\\\wsl.localhost\\Ubuntu\\home\\me\\shop\\a.ts",
      "/home/me/shop",
      "/home/me/shop/a.ts",
    ],
    [
      share,
      "\\\\wsl.localhost\\Ubuntu\\home\\me\\shop",
      "\\\\wsl.localhost\\Ubuntu\\home\\me\\shop\\index.html",
    ],
    [
      "file:///%5C%5Cwsl.localhost%5CUbuntu%5Chome%5Cme%5Cshop%5Ca.ts",
      "/home/me/shop",
      "/home/me/shop/a.ts",
    ],
    [
      "file:////wsl.localhost/Ubuntu/home/me/shop/my%20file.txt",
      "/home/me/shop",
      "/home/me/shop/my file.txt",
    ],
  ])("%s in %s opens the project's file", (href, cwd, target) => {
    expect(resolveMarkdownFileLinkMeta(href, cwd)?.targetPath).toBe(target);
    // What a message's link holds by the time it is resolved.
    expect(resolveMarkdownFileLinkMeta(markdownUrlTransform(href), cwd)?.targetPath).toBe(target);
  });

  it.each([
    ["//wsl.localhost/Ubuntu/etc/passwd", "/home/me/shop"],
    ["//server/share/index.html", "/home/me/shop"],
    ["file://server/share/index.html", "/home/me/shop"],
  ])("%s outside the project is no file link", (href, cwd) => {
    expect(resolveMarkdownFileLinkMeta(href, cwd)).toBeNull();
  });
});
