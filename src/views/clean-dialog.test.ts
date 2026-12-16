import { expect, test } from "nsh/test";
import { outputName } from "./clean-dialog";

test("outputName gives an output's path in its project", () => {
  expect(outputName("~/w", "~/w/target")).toBe("target");
  expect(outputName("~/w", "~/w/crates/m/target")).toBe("crates/m/target");
  expect(outputName("~/w", "~/wx/target")).toBe("~/wx/target");
});
