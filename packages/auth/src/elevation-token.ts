/**
 * Phase 2 — TTL-scoped manager elevation tokens (TRANSFORMATION_PLAN).
 * Short-lived JWT: purpose=elevation, single-use via JTI stored in pin_override_logs.elevation_token_jti.
 */
import jwt from "jsonwebtoken";
import type { JwtPayload } from "jsonwebtoken";

export const ELEVATION_TOKEN_PURPOSE = "elevation" as const;
export const ELEVATION_TOKEN_TTL_SEC = 120;

export interface ElevationTokenClaims {
  purpose: typeof ELEVATION_TOKEN_PURPOSE;
  permission_key: string;
  terminal_id: string;
  requester_id: string;
  approver_id: string;
  jti: string;
}

function elevationSecret(): string {
  const secret =
    process.env["JWT_SECRET_ELEVATION"] ??
    process.env["JWT_SECRET_OVERRIDE"] ??
    process.env["JWT_SECRET_DASHBOARD"] ??
    process.env["JWT_SECRET"];
  if (!secret) {
    throw new Error(
      "No secret for elevation tokens (set JWT_SECRET_ELEVATION, JWT_SECRET_OVERRIDE, or JWT_SECRET_DASHBOARD).",
    );
  }
  return secret;
}

export interface SignElevationTokenInput {
  requesterId: string;
  approverId: string;
  permissionKey: string;
  terminalId: string;
  jti: string;
}

export function signElevationToken(input: SignElevationTokenInput): string {
  const secret = elevationSecret();
  return jwt.sign(
    {
      iss: "dine-os",
      aud: "dashboard",
      ctx: "dashboard",
      purpose: ELEVATION_TOKEN_PURPOSE,
      sub: input.requesterId,
      requester_id: input.requesterId,
      approver_id: input.approverId,
      permission_key: input.permissionKey,
      terminal_id: input.terminalId,
      jti: input.jti,
    },
    secret,
    { algorithm: "HS256", expiresIn: ELEVATION_TOKEN_TTL_SEC },
  );
}

export type VerifiedElevationToken = ElevationTokenClaims &
  JwtPayload & {
    iss: string;
    aud: string;
    ctx: string;
    sub: string;
  };

export function verifyElevationToken(token: string): VerifiedElevationToken {
  const secret = elevationSecret();
  const verified = jwt.verify(token, secret, {
    algorithms: ["HS256"],
    issuer: "dine-os",
  }) as Record<string, unknown>;

  if (verified["purpose"] !== ELEVATION_TOKEN_PURPOSE) {
    throw new Error("ELEVATION_TOKEN_INVALID_PURPOSE");
  }

  const jti = verified["jti"] as string | undefined;
  const permission_key = verified["permission_key"] as string | undefined;
  const terminal_id = verified["terminal_id"] as string | undefined;
  const requester_id = verified["requester_id"] as string | undefined;
  const approver_id = verified["approver_id"] as string | undefined;

  if (
    !jti ||
    !permission_key ||
    !terminal_id ||
    !requester_id ||
    !approver_id
  ) {
    throw new Error("ELEVATION_TOKEN_MISSING_CLAIMS");
  }

  return verified as VerifiedElevationToken;
}
