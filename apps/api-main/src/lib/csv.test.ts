import { describe, expect, test } from "bun:test";
import { toCsv } from "./csv";

describe("toCsv", () => {
  test("quotes commas and neutralizes formula cells", () => {
    const csv = toCsv(["name", "note"], [["Ada", "hello, world"], ["Eve", "=cmd"]]);
    expect(csv).toBe('name,note\r\nAda,"hello, world"\r\nEve,\'=cmd\r\n');
  });
});