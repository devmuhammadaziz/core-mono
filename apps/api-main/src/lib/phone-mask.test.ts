import { describe, expect, test } from "bun:test";
import { maskPhone } from "./phone-mask";

describe("maskPhone", () => {
  test("masks a Kazakhstan number and hides the middle digits", () => {
    expect(maskPhone("+7 701 123 45 67")).toBe("+7\u00A0701\u00A0•••\u00A0••\u00A067");
  });

  test("returns an empty string for a value that is not a phone", () => {
    expect(maskPhone("not-a-phone")).toBe("");
  });
});
