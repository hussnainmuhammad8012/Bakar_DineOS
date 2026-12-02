/**
 * Route-level authorization for the tenant web API.
 *
 * Authentication proves who the caller is. This policy decides which
 * dashboard roles may use each supported business domain. Tenant and outlet
 * isolation remain enforced separately by the auth and database middleware.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify';

type RoutePolicy = {
  prefix: string;
  read: readonly string[];
  write: readonly string[];
  destructive?: readonly string[];
};

const OWNER = ['owner', 'admin'] as const;
const MANAGERS = ['owner', 'admin', 'outlet_manager', 'manager'] as const;
const ANALYTICS = [
  'owner', 'admin', 'outlet_manager', 'manager',
  'accountant', 'auditor', 'brand_manager', 'brand_hq',
] as const;
const ALL_DASHBOARD_ROLES = [
  'owner', 'admin', 'outlet_manager', 'manager', 'accountant',
  'auditor', 'store_keeper', 'inventory', 'brand_manager',
  'brand_hq', 'cashier', 'rider',
] as const;

const POLICIES: readonly RoutePolicy[] = [
  { prefix: '/api/v1/auth', read: ALL_DASHBOARD_ROLES, write: ALL_DASHBOARD_ROLES },
  { prefix: '/api/v1/dashboard', read: ANALYTICS, write: OWNER },
  {
    prefix: '/api/v1/orders',
    read: [...MANAGERS, 'accountant', 'auditor', 'cashier'],
    write: [...MANAGERS, 'cashier'],
    // The void route separately requires a valid, single-use, dual-approval token.
    destructive: MANAGERS,
  },
  {
    prefix: '/api/v1/menu',
    read: [...MANAGERS, 'brand_manager', 'brand_hq'],
    write: [...MANAGERS, 'brand_manager', 'brand_hq'],
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/inventory',
    read: [...MANAGERS, 'store_keeper', 'inventory', 'auditor'],
    write: [...MANAGERS, 'store_keeper', 'inventory'],
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/outlets',
    read: [...MANAGERS, 'brand_manager', 'brand_hq', 'store_keeper', 'inventory'],
    write: OWNER,
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/users',
    read: MANAGERS,
    write: ['owner', 'admin', 'outlet_manager'],
    destructive: OWNER,
  },
  { prefix: '/api/v1/reports', read: ANALYTICS, write: ANALYTICS },
  {
    prefix: '/api/v1/recipes',
    read: OWNER,
    write: OWNER,
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/expenses',
    read: ['owner', 'admin', 'accountant', 'outlet_manager'],
    write: ['owner', 'admin', 'accountant', 'outlet_manager'],
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/tax',
    read: ['owner', 'admin', 'accountant'],
    write: ['owner', 'admin', 'accountant'],
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/cash',
    read: ['owner', 'admin', 'outlet_manager', 'manager', 'accountant', 'cashier'],
    write: ['owner', 'admin', 'outlet_manager', 'manager', 'cashier'],
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/eod',
    read: ['owner', 'admin', 'outlet_manager', 'manager', 'accountant', 'auditor'],
    write: ['owner', 'admin', 'outlet_manager', 'manager'],
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/compliance',
    read: ['owner', 'admin', 'outlet_manager', 'manager', 'auditor'],
    write: ['owner', 'admin', 'outlet_manager', 'manager'],
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/audit-flags',
    read: ['owner', 'admin', 'auditor'],
    write: ['owner', 'admin', 'auditor'],
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/loyalty',
    read: OWNER,
    write: OWNER,
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/reviews',
    read: ['owner', 'admin', 'outlet_manager', 'manager', 'brand_manager', 'brand_hq'],
    write: ['owner', 'admin', 'outlet_manager', 'manager', 'brand_manager', 'brand_hq'],
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/promotions',
    read: OWNER,
    write: OWNER,
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/brands',
    read: ['owner', 'admin', 'brand_manager', 'brand_hq'],
    write: ['owner', 'admin', 'brand_manager', 'brand_hq'],
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/floor',
    read: [...MANAGERS, 'cashier'],
    write: MANAGERS,
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/shifts',
    read: [...MANAGERS, 'cashier'],
    write: MANAGERS,
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/riders',
    read: MANAGERS,
    write: MANAGERS,
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/delivery',
    read: [...MANAGERS, 'cashier', 'rider'],
    write: [...MANAGERS, 'cashier', 'rider'],
    destructive: MANAGERS,
  },
  {
    prefix: '/api/v1/devices',
    read: OWNER,
    write: OWNER,
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/registers',
    read: [...MANAGERS, 'cashier', 'accountant'],
    write: [...MANAGERS, 'cashier'],
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/notifications',
    read: [
      'owner', 'admin', 'outlet_manager', 'manager', 'accountant',
      'auditor', 'store_keeper', 'inventory', 'brand_manager',
      'brand_hq', 'cashier', 'rider',
    ],
    write: [
      'owner', 'admin', 'outlet_manager', 'manager', 'accountant',
      'auditor', 'store_keeper', 'inventory', 'brand_manager',
      'brand_hq', 'cashier', 'rider',
    ],
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/tenants',
    read: OWNER,
    write: OWNER,
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/aggregator',
    read: OWNER,
    write: OWNER,
    destructive: OWNER,
  },
  {
    prefix: '/api/v1/elevation-tokens',
    read: ['owner', 'admin', 'outlet_manager', 'manager'],
    write: ['owner', 'admin', 'outlet_manager', 'manager'],
    destructive: OWNER,
  },
  { prefix: '/api/v1/theme', read: MANAGERS, write: OWNER, destructive: OWNER },
];

function findPolicy(path: string): RoutePolicy | undefined {
  return POLICIES.find(
    ({ prefix }) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

function permittedRoles(policy: RoutePolicy, method: string): readonly string[] {
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return policy.read;
  }
  if (method === 'DELETE') {
    return policy.destructive ?? policy.write;
  }
  return policy.write;
}

export function isDashboardRouteAllowed(
  roleKeys: string[],
  path: string,
  method: string,
): boolean {
  // Pending void requests and approval actions are manager-only, even though
  // cashiers may otherwise read and create ordinary orders.
  if (path === '/api/v1/orders/voids/pending-approval') {
    return method === 'GET' && roleKeys.some((role) => MANAGERS.includes(role as typeof MANAGERS[number]));
  }
  if (path.startsWith('/api/v1/orders/voids/')) {
    return roleKeys.some((role) => MANAGERS.includes(role as typeof MANAGERS[number]));
  }

  const policy = findPolicy(path);
  if (!policy) {
    // Dashboard tokens may only access explicitly classified /api/v1 routes.
    // POS and superadmin contexts are handled by their own auth contracts.
    return !path.startsWith('/api/v1/');
  }
  const allowed = permittedRoles(policy, method);
  return roleKeys.some((role) => allowed.includes(role));
}

export function registerRoutePermissions(fastify: FastifyInstance): void {
  fastify.addHook('preHandler', async (request: FastifyRequest, reply) => {
    // POS terminal tokens use their own context and route contracts. This
    // matrix is deliberately scoped to the dashboard-facing web API.
    if (!request.authUser || request.authUser.ctx !== 'dashboard') return;

    const path = request.url.split('?')[0] ?? request.url;
    if (!isDashboardRouteAllowed(request.authUser.roleKeys, path, request.method)) {
      return reply.code(403).send({
        error: {
          code: 'FORBIDDEN',
          message: 'Your role does not have permission to perform this action.',
        },
      });
    }
  });
}
