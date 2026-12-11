import { expect, test } from "nsh/test";
import { DEFAULT_SETTINGS, parseSettings, type Settings } from "./settings";

test("parseSettings reads what was saved", () => {
  const settings: Settings = { appearance: "dark" };
  expect(parseSettings(JSON.stringify(settings))).toEqual(settings);
});

test("parseSettings uses the defaults for missing and unknown values", () => {
  for (const json of [null, "{}", '{"appearance":"blue"}', '{"appearance":1}', "null", "[]", "no JSON"]) {
    expect(parseSettings(json)).toEqual(DEFAULT_SETTINGS);
  }
});

test("parseSettings drops unknown keys", () => {
  expect(parseSettings('{"appearance":"light","old":1}')).toEqual({ appearance: "light" });
});
