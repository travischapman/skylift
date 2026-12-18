import { describe, expect, it } from "vitest";
import html from "../index.html?raw";
import manifestText from "../public/manifest.webmanifest?raw";
import worker from "../public/sw.js?raw";
import main from "../src/main.ts?raw";

describe("relative PWA paths", () => {
  it("keeps the manifest inside its own folder", () => {
    const manifest = JSON.parse(manifestText) as {
      start_url: string;
      scope: string;
      icons: { src: string }[];
    };
    expect(manifest.start_url.startsWith("./")).toBe(true);
    expect(manifest.scope.startsWith("./")).toBe(true);
    expect(manifest.icons.every((icon) => icon.src.startsWith("./icons/"))).toBe(true);
  });

  it("precaches and registers the worker with relative URLs", () => {
    expect(worker).not.toMatch(/["']\/(?:index\.html|manifest\.webmanifest|icons\/|sw\.js)/);
    expect(worker).toContain('"./index.html"');
    expect(html).toContain('href="./manifest.webmanifest"');
    expect(html).toContain('href="./icons/apple-touch-icon.png"');
    expect(html).not.toContain('href="/');
    expect(main).toContain("import.meta.env.BASE_URL");
    expect(main).not.toContain('register("/sw.js")');
  });
});
