import { expect, test } from "nsh/test";
import { lastScanText, progressText } from "./footer";

test("progressText says finding, then sizing", () => {
  expect(progressText({ marked: 12, sized: null })).toBe("Finding projects… 12");
  expect(progressText({ marked: 12, sized: 3 })).toBe("Sizing 3 of 12");
});

test("lastScanText says not scanned before the first scan", () => {
  expect(lastScanText(null)).toBe("Not scanned yet");
  expect(lastScanText(new Date(2026, 11, 1, 18, 30).getTime())).toBe("Last scan: 2026-12-01 18:30");
});
