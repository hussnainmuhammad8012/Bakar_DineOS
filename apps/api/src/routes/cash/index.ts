/**
 * Cash Management routes — TRANSFORMATION_PLAN Phase 5
 * Registers: pay-in, pay-out, float-drop, no-sale, blind-close
 */
import type { FastifyPluginAsync } from "fastify";
import { registerCashPayInRoutes } from "./pay-in.ts";
import { registerCashPayOutRoutes } from "./pay-out.ts";
import { registerCashFloatDropRoutes } from "./float-drop.ts";
import { registerCashNoSaleRoutes } from "./no-sale.ts";
import { registerCashCloseRoutes } from "./close.ts";

const cashRoutes: FastifyPluginAsync = async (fastify) => {
  await fastify.register(registerCashPayInRoutes);
  await fastify.register(registerCashPayOutRoutes);
  await fastify.register(registerCashFloatDropRoutes);
  await fastify.register(registerCashNoSaleRoutes);
  await fastify.register(registerCashCloseRoutes);
};

export default cashRoutes;
