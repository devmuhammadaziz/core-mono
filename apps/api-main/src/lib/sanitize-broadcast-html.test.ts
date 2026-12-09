import { describe, expect, test } from "bun:test";
import { sanitizeBroadcastHtml } from "./sanitize-broadcast-html";

describe("sanitizeBroadcastHtml", () => {
  test("keeps safe markup and https links", () => {
    const clean = sanitizeBroadcastHtml('<b>ok</b> <a href="https://jayla.kz/rent">link</a>');
    expect(clean).toContain("<b>ok</b>");
    expect(clean).toContain('href="https://jayla.kz/rent"');
    expect(clean).toContain('rel="noopener noreferrer"');
  });

  test("drops scripts, event handlers and non-http links", () => {
    const clean = sanitizeBroadcastHtml(
      '<script>alert(1)</script><b onclick="alert(1)">x</b><a href="javascript:alert(1)">y</a>',
    );
    expect(clean).not.toContain("script");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("javascript:");
    expect(clean).toContain("<b>x</b>");
    expect(clean).toContain("y");
  });
});
