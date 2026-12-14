import { expect, test } from "nsh/test";
import { unreadableText } from "./folders-list";

test("unreadableText counts the folders and lists the first five", () => {
  expect(unreadableText(["~/a"])).toBe("1 folder not readable:\n~/a");
  const paths = ["~/1", "~/2", "~/3", "~/4", "~/5", "~/6"];
  expect(unreadableText(paths)).toBe("6 folders not readable:\n~/1\n~/2\n~/3\n~/4\n~/5\n…");
});
