import { expect, test } from "nsh/test";
import { DEFAULT_SETTINGS, parseSettings, type Settings } from "./settings";

test("parseSettings reads what was saved", () => {
  const settings: Settings = {
    appearance: "dark",
    sidebarWidth: 300,
    kindsHeight: 180,
    totalsHeight: 200.5,
    kinds: { rust: true, node: false },
    folders: [
      { path: "~", selected: false },
      { path: "~/code", selected: true },
      { path: "/mnt/src", selected: false },
    ],
    scanAtStart: false,
    askGc: false,
    view: "split",
    filters: { hideEmpty: true, olderThan: 90, minMB: 0.5 },
    ageUnit: "years",
    sizeUnit: "GB",
  };
  expect(parseSettings(JSON.stringify(settings))).toEqual(settings);
});

test("parseSettings uses the defaults for missing and unknown values", () => {
  for (const json of [
    null,
    "{}",
    '{"appearance":"blue"}',
    '{"view":"tree"}',
    '{"sizeUnit":"TB"}',
    '{"ageUnit":"weeks"}',
    '{"filters":{"hideEmpty":"yes","olderThan":0,"minMB":"1"}}',
    '{"appearance":1}',
    '{"askGc":"yes"}',
    "null",
    "[]",
    "no JSON",
  ]) {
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

test("parseSettings keeps kinds of any id with a boolean state", () => {
  const json = '{"kinds":{"rust":false,"node":"yes","go":true}}';
  expect(parseSettings(json).kinds).toEqual({ rust: false, go: true });
  for (const kinds of ["[]", "null", '"rust"']) {
    expect(parseSettings(`{"kinds":${kinds}}`).kinds).toEqual({});
  }
});

test("parseSettings keeps valid folders once, in their order", () => {
  const folders = [
    { path: "~/a", selected: true },
    { path: "~", selected: false },
    { path: "~/a", selected: false },
    { path: "rel/x", selected: true },
    { path: "~user", selected: true },
    { path: "/mnt/b" },
    "~/c",
  ];
  expect(parseSettings(JSON.stringify({ folders })).folders).toEqual([
    { path: "~/a", selected: true },
    { path: "~", selected: false },
  ]);
  for (const value of ["{}", "null", '"~"']) {
    expect(parseSettings(`{"folders":${value}}`).folders).toEqual(DEFAULT_SETTINGS.folders);
  }
});
