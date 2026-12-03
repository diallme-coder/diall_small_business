import { test } from "node:test";
import assert from "node:assert/strict";
import {
  APPEARANCE_PRESETS,
  applyAppearancePreset,
  appearanceSchema,
  DEFAULT_APPEARANCE,
} from "../src/lib/appearance";

test("every website appearance preset has a valid color and font configuration", () => {
  for (const preset of APPEARANCE_PRESETS) {
    const parsed = appearanceSchema.safeParse({
      ...DEFAULT_APPEARANCE,
      colors: preset.colors,
      bodyFont: preset.bodyFont,
      displayFont: preset.displayFont,
    });
    assert.equal(parsed.success, true, `${preset.name} should satisfy the appearance schema`);
  }
});

test("applying a preset changes only colors and fonts", () => {
  const custom = {
    ...DEFAULT_APPEARANCE,
    heroHeadline: "A custom headline",
    logoImageId: "logo_1234",
    headerImageId: "hero_1234",
    heroVideoKey: "appearance/video/3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e.mp4",
    sections: { ...DEFAULT_APPEARANCE.sections, newsletter: false },
  };
  const updated = applyAppearancePreset(custom, APPEARANCE_PRESETS[1]);

  assert.deepEqual(updated.colors, APPEARANCE_PRESETS[1].colors);
  assert.equal(updated.bodyFont, APPEARANCE_PRESETS[1].bodyFont);
  assert.equal(updated.displayFont, APPEARANCE_PRESETS[1].displayFont);
  assert.equal(updated.heroHeadline, custom.heroHeadline);
  assert.equal(updated.logoImageId, custom.logoImageId);
  assert.equal(updated.headerImageId, custom.headerImageId);
  assert.equal(updated.heroVideoKey, custom.heroVideoKey);
  assert.deepEqual(updated.sections, custom.sections);
});
