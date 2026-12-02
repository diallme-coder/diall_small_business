import { test } from "node:test";
import assert from "node:assert/strict";
import { appearanceSchema, DEFAULT_APPEARANCE } from "../src/lib/appearance";
import {
  isSiteVideoKey,
  isSiteVideoType,
  matchesSiteVideoSignature,
  siteVideoContentType,
} from "../src/lib/site-video";

const UUID = "3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e";
const WEBM_HEADER = [0x1a, 0x45, 0xdf, 0xa3, 0x01, 0x00, 0x00, 0x00];
const MP4_HEADER = [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d];

test("accepts only MP4 and WebM content types", () => {
  assert.equal(isSiteVideoType("video/mp4"), true);
  assert.equal(isSiteVideoType("video/webm"), true);
  assert.equal(isSiteVideoType("video/quicktime"), false);
  assert.equal(isSiteVideoType("application/pdf"), false);
  assert.equal(isSiteVideoType("constructor"), false);
});

test("accepts only keys this site stores for the homepage video", () => {
  assert.equal(isSiteVideoKey(`appearance/video/${UUID}.mp4`), true);
  assert.equal(isSiteVideoKey(`appearance/video/${UUID}.webm`), true);
  assert.equal(isSiteVideoKey(`library/${UUID}.mp4`), false, "library files are not videos for the homepage");
  assert.equal(isSiteVideoKey(`appearance/video/${UUID}.pdf`), false);
  assert.equal(isSiteVideoKey(`appearance/video/../${UUID}.mp4`), false, "no path traversal");
  assert.equal(isSiteVideoKey(`appearance/video/${UUID.toUpperCase()}.mp4`), false);
  assert.equal(isSiteVideoKey(""), false);
});

test("picks the content type from the stored extension", () => {
  assert.equal(siteVideoContentType(`appearance/video/${UUID}.webm`), "video/webm");
  assert.equal(siteVideoContentType(`appearance/video/${UUID}.mp4`), "video/mp4");
});

test("checks the first bytes of the file against its declared type", () => {
  assert.equal(matchesSiteVideoSignature("video/webm", new Uint8Array(WEBM_HEADER)), true);
  assert.equal(matchesSiteVideoSignature("video/mp4", new Uint8Array(MP4_HEADER)), true);

  const html = new TextEncoder().encode("<!doctype html><script>alert(1)</script>");
  assert.equal(matchesSiteVideoSignature("video/mp4", html), false, "an HTML file renamed .mp4 is refused");
  assert.equal(matchesSiteVideoSignature("video/webm", html), false);
  assert.equal(matchesSiteVideoSignature("video/mp4", new Uint8Array(WEBM_HEADER)), false, "a WebM file declared as MP4 is refused");
  assert.equal(matchesSiteVideoSignature("video/mp4", new Uint8Array([0x00, 0x00])), false, "a file too short to check is refused");
});

test("a look saved before the video field existed still loads, with no video", () => {
  const { heroVideoKey: _unused, ...older } = DEFAULT_APPEARANCE;
  const parsed = appearanceSchema.safeParse(older);
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(parsed.data.heroVideoKey, null);
});

test("a stored look with a foreign video key is rejected by the schema", () => {
  const parsed = appearanceSchema.safeParse({ ...DEFAULT_APPEARANCE, heroVideoKey: `library/${UUID}.mp4` });
  assert.equal(parsed.success, false);
});
