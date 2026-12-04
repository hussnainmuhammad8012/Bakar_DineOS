import { describe, expect, it } from "vitest";
import { canAccess } from "./rbac";

describe("dashboard page access", () => {
  it("allows owner routes and dynamic outlet routes", () => {
    expect(canAccess(["owner"], "/finance")).toBe(true);
    expect(canAccess(["admin"], "/outlets/123/config")).toBe(true);
  });

  it("normalizes supported role aliases", () => {
    expect(canAccess(["manager"], "/approvals")).toBe(true);
    expect(canAccess(["inventory"], "/inventory/movements")).toBe(true);
    expect(canAccess(["brand_hq"], "/brands")).toBe(true);
  });

  it("does not grant finance access to an outlet manager", () => {
    expect(canAccess(["outlet_manager"], "/finance")).toBe(false);
  });

  it("denies routes that are not in the role map", () => {
    expect(canAccess(["auditor"], "/users")).toBe(false);
  });
});
