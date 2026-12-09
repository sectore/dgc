// Step 1: the layout with static sample data (`src/model.ts`).
import { expect, open, test } from "nsh/test";

test("shows folders, kinds, totals and projects", async () => {
  const app = await open("./App.tsx");
  const texts = app.texts();
  expect(texts).toContain("Folders");
  expect(texts).toContain("Rescan");
  expect(texts).toContain("9 Projects total");
  expect(texts).toContain("billing");
  expect(texts).toContain("docs-site");
});

test("a removed folder hides its projects", async () => {
  const app = await open("./App.tsx");
  await app.press("label:Remove ~/work");
  const texts = app.texts();
  expect(texts).not.toContain("~/work");
  expect(texts).not.toContain("billing");
  expect(texts).toContain("docs-site");
});

test("Clean is disabled without a selection and shows the size with one", async () => {
  const app = await open("./App.tsx");
  await expect(app.press("Clean")).rejects.toMatchObject({ code: "ERR_NSH_TEST_DISABLED" });
  await app.press("label:Select billing (Rust)");
  const texts = app.texts();
  expect(texts).toContain("Clean 21.7 GB");
  expect(texts).toContain("1 of 9 Projects selected");
});

test("folder bars show their share of the total", async () => {
  const app = await open("./App.tsx");
  const texts = app.texts();
  expect(texts).toContain("52%");
  expect(texts).toContain("48%");
  expect(texts).toContain("1%");
});
