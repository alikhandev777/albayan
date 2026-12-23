import { describe, expect, it } from "vitest";
import { ApiError, NetworkError } from "@albayan/api-client";
import { describeError, isConflict } from "@/lib/ui-helpers";

describe("admin error messages", () => {
  it("explains version conflicts in actionable language (never 'Error 409')", () => {
    const e = new ApiError(409, { code: "PRODUCT_VERSION_CONFLICT", message: "x" });
    expect(isConflict(e)).toBe(true);
    expect(describeError(e)).toMatch(/changed by another administrator.*Reload/i);
    expect(describeError(e)).not.toMatch(/409/);
  });
  it("lists field-level validation problems", () => {
    const e = new ApiError(400, { code: "VALIDATION_FAILED", details: { issues: [{ path: "slug", message: "bad slug" }] } });
    expect(describeError(e)).toBe("slug: bad slug");
  });
  it("handles network failures and unknown errors", () => {
    expect(describeError(new NetworkError())).toMatch(/Could not reach the server/);
    expect(describeError(new Error("boom"))).toBe("Something went wrong.");
    expect(isConflict(new ApiError(404, { code: "NOT_FOUND" }))).toBe(false);
  });
});
