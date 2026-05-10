/** Env toggles for TRANSFORMATION_PLAN Phase 2 (string "1" / "true" / "on" enables). */
function truthy(v: string | undefined): boolean {
  if (!v) return false;
  const x = v.toLowerCase();
  return x === "1" || x === "true" || x === "on" || x === "yes";
}

export function isSelfApprovalGuardEnabled(): boolean {
  return truthy(process.env["FF_SELF_APPROVAL_GUARD"]);
}

export function isElevationTokenV2Enabled(): boolean {
  return truthy(process.env["FF_ELEVATION_TOKEN_V2"]);
}

export function isAuditorWriteBlockEnabled(): boolean {
  const v = process.env["FF_AUDITOR_WRITE_BLOCK"];
  if (v === undefined) return true;
  return truthy(v);
}
