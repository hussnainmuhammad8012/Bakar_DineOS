// Shared TypeScript types for the POS platform.
// Generated from Drizzle schema + Zod validators; do not add business logic here.
export type { AuthUser, SuperAdminUser, PosJwtPayload, DashboardJwtPayload, SuperAdminJwtPayload } from './auth.ts';
export type { TenantContext, OutletScope } from './tenant.ts';
export type {
  OwnershipArch,
  SubscriptionStatus,
  ClientStatus,
  LicenseStatus,
  DeviceKind,
  OutletStatus,
  BusinessDayStatus,
  OrderType,
  OrderStatus,
  PaymentMethod,
  KitchenTicketStatus,
  DeliveryStatus,
  ThirdPartyPlatform,
  NotificationSeverity,
  NotificationChannel,
  ActorType,
} from './enums.ts';
export type { Paginated, CursorPage, ApiError, ApiSuccess } from './common.ts';
