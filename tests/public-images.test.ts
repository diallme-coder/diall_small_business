// The storefront ships no image the browser cannot optimize: every public picture goes through next/image,
// and none is painted by a CSS background. The signed-in screens keep plain <img> on purpose — their sources
// need the session cookie, and next/image's optimizer fetches without it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const PUBLIC_DIRS = [join(root, "src", "app", "(site)"), join(root, "src", "components", "site")];
const GLOBALS_CSS = join(root, "src", "app", "globals.css");
// The only two pictures the public site serves: the published header photo and logo.
const ALLOWED_SOURCES = ["/api/appearance/image/header", "/api/appearance/image/logo"];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(tsx?|css)$/.test(entry) ? [full] : [];
  });
}

const files = PUBLIC_DIRS.flatMap(sourceFiles);
const shown = (file: string) => relative(root, file);

test("public pages show pictures through next/image, never a bare <img>", () => {
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    assert.ok(!/<img\b/.test(text), `${shown(file)} renders a bare <img>; use next/image so the browser gets a sized, modern file`);
  }
});

test("public pages paint no CSS background picture", () => {
  // Both the `background:` shorthand and `background-image:`, on one line or across several; `url(#gradient)`
  // paints an SVG gradient, not a photo, so its `#` is excluded.
  const cssPicture = /background(?:-image|Image)?\s*:[^;{}]*url\(\s*["']?(?!#)/i;
  for (const file of [...files, GLOBALS_CSS]) {
    const text = readFileSync(file, "utf8");
    assert.ok(!cssPicture.test(text), `${shown(file)} paints a picture with CSS; a background image is not optimized`);
  }
});

test("every public next/image comes from the appearance routes", () => {
  // Read to the end of the opening tag, so a self-closing or a `<Image …></Image>` form is caught alike.
  const pictures = files.flatMap((file) => {
    const text = readFileSync(file, "utf8");
    return [...text.matchAll(/<Image\b/g)].map((match) => ({ file, tag: text.slice(match.index, text.indexOf(">", match.index) + 1) }));
  });
  assert.ok(pictures.length >= 2, `expected the hero picture and the logo, found ${pictures.length}`);
  for (const { file, tag } of pictures) {
    assert.ok(
      ALLOWED_SOURCES.some((source) => tag.includes(`src="${source}"`)),
      `${shown(file)}: a public picture must come from ${ALLOWED_SOURCES.join(" or ")}`,
    );
  }
});
