import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  signElevationToken,
  verifyElevationToken,
  ELEVATION_TOKEN_TTL_SEC,
} from "./elevation-token.ts";

describe("elevation-token", () => {
  const prev = { ...process.env };

  beforeEach(() => {
    process.env["JWT_SECRET_OVERRIDE"] = "x".repeat(32);
    delete process.env["JWT_SECRET_ELEVATION"];
  });

  afterEach(() => {
    process.env = { ...prev };
  });

  it("round-trips claims and enforces TTL (~120s)", () => {
    const token = signElevationToken({
      requesterId: "req-1",
      approverId: "app-1",
      permissionKey: "order:void",
      terminalId: "term-1",
      jti: "550e8400-e29b-41d4-a716-446655440000",
    });
    const v = verifyElevationToken(token);
    expect(v.permission_key).toBe("order:void");
    expect(v.terminal_id).toBe("term-1");
    expect(v.requester_id).toBe("req-1");
    expect(v.approver_id).toBe("app-1");
    expect(v.jti).toBe("550e8400-e29b-41d4-a716-446655440000");
    expect(v.exp).toBeDefined();
    expect(v.exp! - v.iat!).toBeGreaterThanOrEqual(ELEVATION_TOKEN_TTL_SEC - 1);
    expect(v.exp! - v.iat!).toBeLessThanOrEqual(ELEVATION_TOKEN_TTL_SEC + 1);
  });

  it("rejects wrong purpose", async () => {
    const jwt = (await import("jsonwebtoken")).default;
    const bad = jwt.sign(
      {
        iss: "dine-os",
        aud: "dashboard",
        ctx: "dashboard",
        purpose: "pin_override",
        jti: "550e8400-e29b-41d4-a716-446655440001",
      },
      "x".repeat(32),
      { algorithm: "HS256", expiresIn: 60 },
    );
    expect(() => verifyElevationToken(bad)).toThrow("ELEVATION_TOKEN_INVALID_PURPOSE");
  });
});
