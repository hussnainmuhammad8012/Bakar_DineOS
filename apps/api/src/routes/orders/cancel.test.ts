import { describe, expect, it } from "vitest";
import { isIndependentCancellationApproval } from "./cancel.ts";

describe("independent cancellation approval", () => {
  const valid = {
    actorId: "requester-1",
    tokenRequesterId: "requester-1",
    tokenApproverId: "manager-2",
    recordRequesterId: "requester-1",
    recordApproverId: "manager-2",
  };

  it("accepts a matching approval from a different manager", () => {
    expect(isIndependentCancellationApproval(valid)).toBe(true);
  });

  it("rejects self-approval", () => {
    expect(isIndependentCancellationApproval({
      ...valid,
      tokenApproverId: "requester-1",
      recordApproverId: "requester-1",
    })).toBe(false);
  });

  it("rejects an actor other than the original requester", () => {
    expect(isIndependentCancellationApproval({
      ...valid,
      actorId: "another-user",
    })).toBe(false);
  });

  it("rejects token identities that do not match the stored approval record", () => {
    expect(isIndependentCancellationApproval({
      ...valid,
      recordApproverId: "different-manager",
    })).toBe(false);
  });

  it("rejects missing requester or approver identities", () => {
    expect(isIndependentCancellationApproval({
      ...valid,
      recordApproverId: "",
    })).toBe(false);
  });
});
