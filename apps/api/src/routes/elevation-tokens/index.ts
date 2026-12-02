/**
 * Elevation Token API.
 *
 * The independent second-approver workflow and its persistence schema are not
 * implemented. All token operations fail closed rather than exposing endpoints
 * that could mint or consume unverifiable approvals.
 */
import type { FastifyPluginAsync } from "fastify";

const elevationTokenRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post("/", async (_request, reply) => {
    return reply.code(403).send({
      error: {
        code: "INDEPENDENT_APPROVAL_REQUIRED",
        message: "Elevation tokens are disabled until a separate approver can authenticate and approve the request.",
      },
    });
  });

  fastify.post("/:id/consume", async (_request, reply) => {
    return reply.code(403).send({
      error: {
        code: "ELEVATION_WORKFLOW_UNAVAILABLE",
        message: "Elevation-token consumption is disabled until the independent approval workflow and persistence schema are implemented.",
      },
    });
  });

  fastify.get("/active", async (_request, reply) => {
    return reply.code(501).send({
      error: {
        code: "ELEVATION_WORKFLOW_UNAVAILABLE",
        message: "Active elevation-token listing is unavailable until the token persistence schema is implemented.",
      },
    });
  });
};

export default elevationTokenRoutes;
