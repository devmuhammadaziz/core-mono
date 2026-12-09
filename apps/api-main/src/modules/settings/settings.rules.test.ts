import { describe, expect, test } from "bun:test";
import { listingLimitBlock, postingBlockReason } from "./settings.rules";

describe("posting policy", () => {
  test("maintenance blocks before the listings switch", () => {
    expect(
      postingBlockReason({
        maintenanceMode: true,
        maintenanceMessage: "Back at 18:00",
        listingsOpen: false,
      }),
    ).toEqual({ status: 503, code: "MAINTENANCE", message: "Back at 18:00" });
  });

  test("closed listings are a posting pause", () => {
    expect(
      postingBlockReason({
        maintenanceMode: false,
        maintenanceMessage: "",
        listingsOpen: false,
      })?.code,
    ).toBe("POSTING_DISABLED");
  });

  test("open settings allow a listing", () => {
    expect(
      postingBlockReason({
        maintenanceMode: false,
        maintenanceMessage: "",
        listingsOpen: true,
      }),
    ).toBeNull();
  });

  test("daily and pending caps", () => {
    expect(listingLimitBlock(5, 0, 5, 3)?.code).toBe("DAILY_LIMIT");
    expect(listingLimitBlock(1, 3, 5, 3)?.code).toBe("TOO_MANY_PENDING");
    expect(listingLimitBlock(1, 2, 5, 3)).toBeNull();
  });
});
