import { describe, expect, test } from "bun:test";
import { parseSeedArgs } from "./seed-demo.guard";

describe("seed-demo guard", () => {
  test("refuses production even with --yes", () => {
    expect(() => parseSeedArgs("production", ["--yes"])).toThrow(/production/);
  });

  test("requires --yes", () => {
    expect(() => parseSeedArgs("development", [])).toThrow(/--yes/);
  });

  test("--clear deletes without seeding", () => {
    expect(parseSeedArgs("development", ["--yes", "--clear"])).toEqual({ clearOnly: true });
    expect(parseSeedArgs("test", ["node", "seed-demo.ts", "--yes"])).toEqual({ clearOnly: false });
  });
});
