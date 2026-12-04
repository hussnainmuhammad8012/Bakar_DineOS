import { afterEach, describe, expect, it, vi } from "vitest";
import Fastify from "fastify";
import dashboardRoutes from "./index.ts";
import { getPool } from "@pos/db/client";

vi.mock("@pos/db/client", () => ({
  getPool: vi.fn(),
}));

const TENANT_ID = "a7d6bb4b-3f5e-4b85-94df-0a6b6c4e8a90";
const OUTLET_ID = "2b0e6a9c-8c71-4cb9-a8bb-0a9f4b0a3d10";

async function buildTestServer(outletScope: "all" | string[]) {
  const server = Fastify();
  server.decorateRequest("authUser", null);
  server.addHook("preHandler", async (request) => {
    request.authUser = {
      id: "user-id",
      tenantId: TENANT_ID,
      roleKeys: ["outlet_manager"],
      outletScope,
      shiftSessionId: null,
      jti: "test-jti",
      ctx: "dashboard",
    };
  });
  await server.register(dashboardRoutes);
  return server;
}

describe("dashboard KPI outlet scope", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("passes the user's assigned outlet IDs into the KPI query", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ revenue_today: 0 }] });
    vi.mocked(getPool).mockReturnValue({ query } as never);
    const server = await buildTestServer([OUTLET_ID]);

    try {
      const response = await server.inject({ method: "GET", url: "/kpis" });
      expect(response.statusCode).toBe(200);
      expect(query).toHaveBeenCalledOnce();
      expect(query.mock.calls[0]?.[1]).toEqual([TENANT_ID, "Asia/Karachi", [OUTLET_ID]]);
    } finally {
      await server.close();
    }
  });

  it("uses a null outlet filter only for an explicitly tenant-wide token", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ revenue_today: 0 }] });
    vi.mocked(getPool).mockReturnValue({ query } as never);
    const server = await buildTestServer("all");

    try {
      const response = await server.inject({ method: "GET", url: "/kpis" });
      expect(response.statusCode).toBe(200);
      expect(query.mock.calls[0]?.[1]).toEqual([TENANT_ID, "Asia/Karachi", null]);
    } finally {
      await server.close();
    }
  });
});
