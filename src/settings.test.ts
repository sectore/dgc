import { expect, test } from "nsh/test";
import { DEFAULT_SETTINGS, parseSettings, type Settings } from "./settings";

test("parseSettings reads what was saved", () => {
  const settings: Settings = { appearance: "dark", sidebarWidth: 300, kindsHeight: 180, totalsHeight: 200.5 };
  expect(parseSettings(JSON.stringify(settings))).toEqual(settings);
});

test("parseSettings uses the defaults for missing and unknown values", () => {
  for (const json of [null, "{}", '{"appearance":"blue"}', '{"appearance":1}', "null", "[]", "no JSON"]) {
    expect(parseSettings(json)).toEqual(DEFAULT_SETTINGS);
  }
});

test("parseSettings keeps the valid values next to a bad one", () => {
  const json = '{"appearance":"light","sidebarWidth":"300","totalsHeight":-1}';
  expect(parseSettings(json)).toEqual({ ...DEFAULT_SETTINGS, appearance: "light" });
});

test("parseSettings drops unknown keys", () => {
  expect(parseSettings('{"old":1}')).toEqual(DEFAULT_SETTINGS);
});
