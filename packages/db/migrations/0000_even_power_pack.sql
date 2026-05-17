DO $$ BEGIN
 CREATE TYPE "public"."subscription_billing_cycle" AS ENUM('monthly', 'quarterly', 'yearly');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."subscription_status" AS ENUM('trial', 'active', 'past_due', 'suspended', 'cancelled');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."ticket_priority" AS ENUM('low', 'normal', 'high', 'urgent');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."ticket_status" AS ENUM('open', 'pending_client', 'pending_support', 'resolved', 'closed');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."client_status" AS ENUM('onboarding', 'active', 'suspended', 'cancelled');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."device_kind" AS ENUM('pos', 'kds', 'customer_display', 'manager_tablet', 'printer_bridge');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."license_status" AS ENUM('issued', 'activated', 'revoked', 'expired');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."outlet_status" AS ENUM('active', 'inactive', 'suspended', 'closed');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."ownership_arch" AS ENUM('A_single_owner', 'B_partnership', 'C_franchise');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."business_day_status" AS ENUM('draft', 'open', 'closed', 'locked');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."cash_entry_kind" AS ENUM('opening_float', 'order_payment', 'refund', 'expense', 'petty_cash', 'bank_deposit', 'adjustment', 'closing_count');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."table_status" AS ENUM('available', 'occupied', 'reserved', 'cleaning', 'blocked');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."menu_item_status" AS ENUM('active', 'inactive', '86d');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."order_status" AS ENUM('open', 'sent_to_kitchen', 'partially_ready', 'ready', 'served', 'paid', 'voided', 'refunded', 'hold', 'cancelled', 'conflict');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."order_type" AS ENUM('dine_in', 'takeaway', 'delivery', 'advance', 'catering', 'hold', 'return', 'aggregator');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."kitchen_ticket_status" AS ENUM('pending', 'in_progress', 'ready', 'bumped', 'recalled');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."fiscal_invoice_status" AS ENUM('queued', 'submitted', 'accepted', 'rejected', 'failed', 'abandoned', 'requires_manual_review');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."payment_method" AS ENUM('cash', 'card', 'jazzcash', 'easypaisa', 'sadapay', 'raast', 'due_tab', 'corporate_account', 'credit_note', 'loyalty_points', 'split');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."delivery_status" AS ENUM('pending', 'assigned', 'accepted_by_rider', 'picked_up', 'en_route', 'delivered', 'failed', 'cancelled');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."third_party_platform" AS ENUM('own_fleet', 'foodpanda', 'careem', 'cheetay', 'other');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."inventory_unit" AS ENUM('kg', 'g', 'l', 'ml', 'pcs', 'dozen', 'box', 'bag', 'bottle');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."purchase_order_status" AS ENUM('draft', 'sent', 'partially_received', 'received', 'cancelled');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."notification_channel" AS ENUM('in_app', 'push', 'whatsapp', 'sms', 'email');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."notification_severity" AS ENUM('info', 'success', 'warning', 'danger', 'critical');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "app_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"app_name" text NOT NULL,
	"version_semver" text NOT NULL,
	"release_channel" text NOT NULL,
	"released_at" timestamp with time zone DEFAULT now() NOT NULL,
	"download_url" text,
	"sha256_checksum" text,
	"release_notes" text,
	"is_minimum_required" boolean DEFAULT false NOT NULL,
	"is_yanked" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "branch_online_status" (
	"outlet_id" uuid PRIMARY KEY NOT NULL,
	"client_id" uuid NOT NULL,
	"is_online" boolean DEFAULT false NOT NULL,
	"last_heartbeat_at" timestamp with time zone,
	"last_online_at" timestamp with time zone,
	"last_offline_at" timestamp with time zone,
	"active_devices_count" integer DEFAULT 0 NOT NULL,
	"consecutive_offline_minutes" integer DEFAULT 0 NOT NULL,
	"alert_sent_owner" boolean DEFAULT false NOT NULL,
	"alert_sent_superadmin" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "feature_flags" (
	"key" text PRIMARY KEY NOT NULL,
	"display_name" text NOT NULL,
	"description" text NOT NULL,
	"category" text NOT NULL,
	"default_enabled" boolean DEFAULT true NOT NULL,
	"applies_to_arch" text[] DEFAULT ARRAY['A','B','C'] NOT NULL,
	"requires_plan_codes" text[],
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "platform_audit_logs" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_type" text NOT NULL,
	"actor_id" uuid,
	"client_id" uuid,
	"outlet_id" uuid,
	"module" text NOT NULL,
	"action" text NOT NULL,
	"resource_type" text,
	"resource_id" text,
	"before_state" jsonb,
	"after_state" jsonb,
	"ip_address" "inet",
	"user_agent" text,
	"request_id" uuid,
	"metadata" jsonb DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "platform_invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"invoice_number" text NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"subtotal_pkr" numeric(14, 2) NOT NULL,
	"tax_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_pkr" numeric(14, 2) NOT NULL,
	"amount_paid_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"status" text NOT NULL,
	"due_date" date NOT NULL,
	"paid_at" timestamp with time zone,
	"payment_method" text,
	"payment_reference" text,
	"line_items" jsonb NOT NULL,
	"pdf_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_invoices_invoice_number_unique" UNIQUE("invoice_number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "subscription_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"display_name" text NOT NULL,
	"description" text,
	"base_price_pkr" numeric(14, 2) NOT NULL,
	"per_branch_price_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"per_device_price_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"max_branches" integer,
	"max_devices_per_branch" integer,
	"default_billing_cycle" "subscription_billing_cycle" DEFAULT 'monthly' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_public" boolean DEFAULT true NOT NULL,
	"feature_defaults" jsonb DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscription_plans_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "superadmin_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"full_name" text NOT NULL,
	"role" text NOT NULL,
	"totp_secret" text,
	"totp_enabled" boolean DEFAULT false NOT NULL,
	"ip_whitelist" text[] DEFAULT '{}' NOT NULL,
	"failed_login_count" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"last_login_at" timestamp with time zone,
	"last_login_ip" "inet",
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "superadmin_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "support_ticket_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ticket_id" uuid NOT NULL,
	"author_type" text NOT NULL,
	"author_id" uuid,
	"body" text NOT NULL,
	"attachments" jsonb DEFAULT '[]' NOT NULL,
	"is_internal" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "support_tickets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ticket_number" text NOT NULL,
	"client_id" uuid NOT NULL,
	"opened_by_user_id" uuid,
	"assigned_to_superadmin_id" uuid,
	"subject" text NOT NULL,
	"category" text NOT NULL,
	"priority" "ticket_priority" DEFAULT 'normal' NOT NULL,
	"status" "ticket_status" DEFAULT 'open' NOT NULL,
	"first_response_at" timestamp with time zone,
	"resolved_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "support_tickets_ticket_number_unique" UNIQUE("ticket_number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "brand_settings" (
	"brand_id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"receipt_template_id" uuid,
	"primary_color" text,
	"secondary_color" text,
	"custom_css" text,
	"social_links" jsonb DEFAULT '{}' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "brands" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"logo_url" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "client_feature_overrides" (
	"client_id" uuid NOT NULL,
	"feature_key" text NOT NULL,
	"is_enabled" boolean NOT NULL,
	"reason" text,
	"set_by" uuid,
	"set_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "client_settings" (
	"client_id" uuid PRIMARY KEY NOT NULL,
	"default_gst_pct" numeric(5, 2) DEFAULT '0' NOT NULL,
	"default_service_charge_pct" numeric(5, 2) DEFAULT '0' NOT NULL,
	"rounding_strategy" text DEFAULT 'nearest_1' NOT NULL,
	"business_day_cutover_hour" smallint DEFAULT 4 NOT NULL,
	"enforce_shift_hour_login" boolean DEFAULT true NOT NULL,
	"pin_lockout_threshold" smallint DEFAULT 5 NOT NULL,
	"pin_lockout_minutes" smallint DEFAULT 15 NOT NULL,
	"cash_variance_alert_threshold_pkr" numeric(14, 2) DEFAULT '200' NOT NULL,
	"high_void_alert_pct" numeric(5, 2) DEFAULT '5.00' NOT NULL,
	"large_discount_alert_threshold_pkr" numeric(14, 2) DEFAULT '500' NOT NULL,
	"receipt_footer_text" text,
	"receipt_show_qr" boolean DEFAULT true NOT NULL,
	"whatsapp_enabled" boolean DEFAULT false NOT NULL,
	"loyalty_enabled" boolean DEFAULT false NOT NULL,
	"reviews_enabled" boolean DEFAULT false NOT NULL,
	"fbr_enabled" boolean DEFAULT false NOT NULL,
	"pra_enabled" boolean DEFAULT false NOT NULL,
	"default_kitchen_routing" text DEFAULT 'printer' NOT NULL,
	"raw_settings" jsonb DEFAULT '{}' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"legal_name" text NOT NULL,
	"display_name" text NOT NULL,
	"ntn" text,
	"strn" text,
	"cnic_of_owner" text,
	"primary_contact_name" text NOT NULL,
	"primary_contact_phone" text NOT NULL,
	"primary_contact_email" text NOT NULL,
	"billing_email" text NOT NULL,
	"ownership_arch" "ownership_arch" NOT NULL,
	"subscription_plan_id" uuid NOT NULL,
	"subscription_status" "subscription_status" DEFAULT 'trial' NOT NULL,
	"subscription_started_at" timestamp with time zone,
	"trial_ends_at" timestamp with time zone,
	"current_period_end" timestamp with time zone,
	"custom_pricing_pkr" numeric(14, 2),
	"max_branches_override" integer,
	"status" "client_status" DEFAULT 'onboarding' NOT NULL,
	"suspended_reason" text,
	"province" text,
	"default_timezone" text DEFAULT 'Asia/Karachi' NOT NULL,
	"default_locale" text DEFAULT 'en-PK' NOT NULL,
	"notes_internal" text,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_superadmin" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "device_heartbeats" (
	"id" bigserial NOT NULL,
	"device_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"is_online" boolean DEFAULT true NOT NULL,
	"app_version" text,
	"pending_sync_count" integer DEFAULT 0 NOT NULL,
	"battery_pct" smallint,
	"network_type" text,
	"metrics" jsonb DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "devices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"license_key_id" uuid NOT NULL,
	"device_kind" "device_kind" NOT NULL,
	"device_label" text NOT NULL,
	"fingerprint_hash" text NOT NULL,
	"os_name" text,
	"os_version" text,
	"app_version" text,
	"registered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone,
	"last_seen_ip" "inet",
	"is_active" boolean DEFAULT true NOT NULL,
	"deactivated_at" timestamp with time zone,
	"deactivated_reason" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "license_keys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"key_value" text NOT NULL,
	"key_signature" text NOT NULL,
	"issued_to_device_label" text,
	"issued_by_superadmin" uuid,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"activated_at" timestamp with time zone,
	"activated_device_id" uuid,
	"expires_at" timestamp with time zone,
	"status" "license_status" DEFAULT 'issued' NOT NULL,
	"revoked_at" timestamp with time zone,
	"revoked_reason" text,
	"revoked_by_superadmin" uuid,
	CONSTRAINT "license_keys_key_value_unique" UNIQUE("key_value")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "outlet_operating_hours" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"day_of_week" smallint NOT NULL,
	"opens_at" text NOT NULL,
	"closes_at" text NOT NULL,
	"crosses_midnight" boolean DEFAULT false NOT NULL,
	"is_closed" boolean DEFAULT false NOT NULL,
	"effective_from" date,
	"effective_to" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "outlet_tax_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"name" text NOT NULL,
	"applies_to_order_types" text[] NOT NULL,
	"gst_pct" numeric(5, 2) DEFAULT '0' NOT NULL,
	"service_charge_pct" numeric(5, 2) DEFAULT '0' NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"effective_from" date DEFAULT CURRENT_DATE NOT NULL,
	"effective_to" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "outlets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"brand_id" uuid NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"address_line1" text NOT NULL,
	"address_line2" text,
	"city" text NOT NULL,
	"province" text NOT NULL,
	"postal_code" text,
	"geo_lat" numeric(9, 6),
	"geo_lng" numeric(9, 6),
	"phone" text,
	"ntn_override" text,
	"strn_override" text,
	"status" "outlet_status" DEFAULT 'active' NOT NULL,
	"timezone" text DEFAULT 'Asia/Karachi' NOT NULL,
	"business_day_cutover_hour" smallint,
	"kitchen_routing" text,
	"fbr_pos_id" text,
	"fbr_enabled" boolean,
	"province_tax_authority" text,
	"opening_balance_float_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "registers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"device_id" uuid,
	"name" text NOT NULL,
	"starting_bill_number" integer DEFAULT 1 NOT NULL,
	"current_bill_number" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "business_days" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"business_date" date NOT NULL,
	"status" "business_day_status" DEFAULT 'draft' NOT NULL,
	"opened_at" timestamp with time zone,
	"started_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"locked_at" timestamp with time zone,
	"opening_cash_float_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"closing_cash_counted_pkr" numeric(14, 2),
	"variance_pkr" numeric(14, 2),
	"variance_reason" text,
	"opened_by" uuid,
	"closed_by" uuid,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "cash_book_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"business_day_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"kind" "cash_entry_kind" NOT NULL,
	"direction" text NOT NULL,
	"amount_pkr" numeric(14, 2) NOT NULL,
	"reference_type" text,
	"reference_id" uuid,
	"description" text,
	"recorded_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "daily_cash_books" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"business_day_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"opening_balance_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"cash_in_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"cash_out_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"closing_balance_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_cash_books_business_day_id_unique" UNIQUE("business_day_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "daily_settlements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"business_day_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"total_orders_count" integer DEFAULT 0 NOT NULL,
	"total_revenue_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"cash_collected_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"card_collected_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"jazzcash_collected_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"easypaisa_collected_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"sadapay_collected_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"raast_collected_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"due_unpaid_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"third_party_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_discounts_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_voids_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_refunds_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"gst_collected_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"service_charges_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"expenses_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"bank_deposit_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"petty_cash_out_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"expected_cash_in_drawer_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"raw_breakdown" jsonb DEFAULT '{}' NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_settlements_business_day_id_unique" UNIQUE("business_day_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "brand_hq" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"brand_id" uuid NOT NULL,
	"hq_name" text NOT NULL,
	"hq_owner_user_id" uuid NOT NULL,
	"default_royalty_pct" numeric(5, 2) DEFAULT '0' NOT NULL,
	"default_marketing_fee_pct" numeric(5, 2) DEFAULT '0' NOT NULL,
	"menu_push_strategy" text DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "brand_hq_brand_id_unique" UNIQUE("brand_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "business_partnerships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"formation_date" date,
	"agreement_document_url" text,
	"profit_distribution_method" text NOT NULL,
	"custom_formula" jsonb,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "franchise_agreements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"franchise_owner_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"agreement_number" text NOT NULL,
	"signed_date" date NOT NULL,
	"effective_from" date NOT NULL,
	"effective_to" date,
	"royalty_pct" numeric(5, 2) NOT NULL,
	"marketing_fee_pct" numeric(5, 2) DEFAULT '0' NOT NULL,
	"fixed_monthly_fee_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"agreement_document_url" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"terminated_at" timestamp with time zone,
	"termination_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "franchise_owners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"brand_hq_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"franchisee_name" text NOT NULL,
	"cnic" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "franchise_royalty_invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"franchise_agreement_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"gross_revenue_pkr" numeric(14, 2) NOT NULL,
	"royalty_pkr" numeric(14, 2) NOT NULL,
	"marketing_fee_pkr" numeric(14, 2) NOT NULL,
	"fixed_fee_pkr" numeric(14, 2) NOT NULL,
	"total_due_pkr" numeric(14, 2) NOT NULL,
	"paid_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"status" text NOT NULL,
	"due_date" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hq_visibility_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"brand_hq_id" uuid NOT NULL,
	"resource_type" text NOT NULL,
	"visibility_level" text NOT NULL,
	"applies_to_outlet_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "owners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"cnic" text,
	"ownership_pct" numeric(5, 2) DEFAULT '100.00' NOT NULL,
	"is_primary" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_profit_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"partnership_id" uuid NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"total_revenue_pkr" numeric(14, 2) NOT NULL,
	"total_expenses_pkr" numeric(14, 2) NOT NULL,
	"net_profit_pkr" numeric(14, 2) NOT NULL,
	"per_partner_breakdown" jsonb NOT NULL,
	"is_finalized" boolean DEFAULT false NOT NULL,
	"finalized_by" uuid,
	"finalized_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"partnership_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"partner_name" text NOT NULL,
	"cnic" text,
	"share_pct" numeric(5, 2) NOT NULL,
	"joined_at" date NOT NULL,
	"exited_at" date,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "floor_tables" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"section_id" uuid NOT NULL,
	"name" text NOT NULL,
	"capacity" smallint DEFAULT 4 NOT NULL,
	"status" "table_status" DEFAULT 'available' NOT NULL,
	"pos_x" numeric(6, 2),
	"pos_y" numeric(6, 2),
	"shape" text DEFAULT 'rectangle' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"hlc_timestamp" text DEFAULT '' NOT NULL,
	"sync_status" text DEFAULT 'synced' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "table_reservations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"table_id" uuid NOT NULL,
	"customer_name" text NOT NULL,
	"customer_phone" text,
	"party_size" smallint NOT NULL,
	"reserved_for" timestamp with time zone NOT NULL,
	"duration_minutes" integer DEFAULT 90 NOT NULL,
	"status" text DEFAULT 'confirmed' NOT NULL,
	"notes" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "table_sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"name" text NOT NULL,
	"color_hex" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "blocked_users_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"action" text NOT NULL,
	"reason" text,
	"performed_by" uuid NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"sync_broadcasted" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "legal_acceptances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"document_key" text NOT NULL,
	"version" text NOT NULL,
	"accepted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "permissions" (
	"key" text PRIMARY KEY NOT NULL,
	"display_name" text NOT NULL,
	"description" text,
	"module" text NOT NULL,
	"is_sensitive" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pin_override_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"requested_by_user_id" uuid NOT NULL,
	"approved_by_user_id" uuid NOT NULL,
	"permission_key" text NOT NULL,
	"resource_type" text,
	"resource_id" text,
	"reason" text,
	"override_token_jti" uuid NOT NULL,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"used_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "pin_override_logs_override_token_jti_unique" UNIQUE("override_token_jti")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "role_permission_sets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"role_key" text NOT NULL,
	"display_name" text NOT NULL,
	"is_system" boolean DEFAULT false NOT NULL,
	"is_enabled" boolean DEFAULT true NOT NULL,
	"permission_keys" text[] NOT NULL,
	"applies_to_arch" text[],
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "staff_attendance" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"check_in_at" timestamp with time zone DEFAULT now() NOT NULL,
	"check_out_at" timestamp with time zone,
	"check_in_device_id" uuid,
	"check_out_device_id" uuid,
	"shift_session_id" uuid,
	"hours_worked" numeric(6, 2),
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_login_restrictions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"day_of_week" smallint NOT NULL,
	"allowed_from_pkt" text NOT NULL,
	"allowed_to_pkt" text NOT NULL,
	"crosses_midnight" boolean DEFAULT false NOT NULL,
	"effective_from" date,
	"effective_to" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_permission_overrides" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"permission_key" text NOT NULL,
	"effect" text NOT NULL,
	"granted_by" uuid,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_role_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role_key" text NOT NULL,
	"outlet_id" uuid,
	"assigned_by" uuid,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_shift_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"register_id" uuid,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"override_until" timestamp with time zone,
	"override_reason" text,
	"override_approved_by" uuid,
	"hlc_timestamp" text NOT NULL,
	"sync_status" text DEFAULT 'pending' NOT NULL,
	"synced_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"email" text,
	"phone" text,
	"full_name" text NOT NULL,
	"display_name" text,
	"avatar_url" text,
	"password_hash" text,
	"pin_hash" text,
	"preferred_locale" text DEFAULT 'en-PK' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_blocked" boolean DEFAULT false NOT NULL,
	"blocked_at" timestamp with time zone,
	"blocked_by" uuid,
	"block_reason" text,
	"pin_locked_until" timestamp with time zone,
	"pin_failed_count" smallint DEFAULT 0 NOT NULL,
	"password_failed_count" smallint DEFAULT 0 NOT NULL,
	"two_fa_enabled" boolean DEFAULT false NOT NULL,
	"two_fa_secret" text,
	"two_fa_required" boolean DEFAULT false NOT NULL,
	"last_login_at" timestamp with time zone,
	"last_login_ip" text,
	"must_change_pin" boolean DEFAULT false NOT NULL,
	"must_change_password" boolean DEFAULT false NOT NULL,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"deleted_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "combo_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"combo_id" uuid NOT NULL,
	"menu_item_id" uuid NOT NULL,
	"variant_id" uuid,
	"qty" numeric(8, 3) DEFAULT '1' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "combo_meals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"name_ur" text,
	"description" text,
	"image_url" text,
	"price_pkr" numeric(14, 2) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "item_availability_toggles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"menu_item_id" uuid NOT NULL,
	"variant_id" uuid,
	"is_available" boolean DEFAULT false NOT NULL,
	"reason" text,
	"toggled_by" uuid,
	"hlc_timestamp" text NOT NULL,
	"toggled_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "item_modifier_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"menu_item_id" uuid NOT NULL,
	"modifier_group_id" uuid NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "item_variants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"menu_item_id" uuid NOT NULL,
	"name" text NOT NULL,
	"name_ur" text,
	"sku" text,
	"price_pkr" numeric(14, 2) NOT NULL,
	"cost_price_pkr" numeric(14, 2),
	"is_available" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "menu_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"department_id" uuid,
	"name" text NOT NULL,
	"name_ur" text,
	"description" text,
	"image_url" text,
	"color_hex" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "menu_departments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "menu_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"name" text NOT NULL,
	"name_ur" text,
	"description" text,
	"image_url" text,
	"sku" text,
	"barcode" text,
	"base_price_pkr" numeric(14, 2) NOT NULL,
	"cost_price_pkr" numeric(14, 2),
	"status" "menu_item_status" DEFAULT 'active' NOT NULL,
	"is_available" boolean DEFAULT true NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"has_variants" boolean DEFAULT false NOT NULL,
	"track_inventory" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"tax_category_id" uuid,
	"kitchen_station_id" uuid,
	"prep_time_minutes" smallint,
	"tags" text[] DEFAULT '{}' NOT NULL,
	"metadata" jsonb DEFAULT '{}' NOT NULL,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "menu_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"version_number" integer NOT NULL,
	"label" text,
	"snapshot_json" jsonb NOT NULL,
	"published_at" timestamp with time zone,
	"published_by" uuid,
	"is_active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "modifier_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"name_ur" text,
	"is_required" boolean DEFAULT false NOT NULL,
	"min_selections" smallint DEFAULT 0 NOT NULL,
	"max_selections" smallint DEFAULT 1 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "modifiers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"name" text NOT NULL,
	"name_ur" text,
	"price_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"is_available" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "outlet_menu_overrides" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"menu_item_id" uuid NOT NULL,
	"variant_id" uuid,
	"override_price_pkr" numeric(14, 2),
	"is_available" boolean,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pricing_schedules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid,
	"name" text NOT NULL,
	"start_date" date,
	"end_date" date,
	"days_of_week" smallint[],
	"start_time" text,
	"end_time" text,
	"discount_pct" numeric(5, 2),
	"overrides" jsonb DEFAULT '[]' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "product_platform_prices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"menu_item_id" uuid NOT NULL,
	"variant_id" uuid,
	"platform" text NOT NULL,
	"price_pkr" numeric(14, 2) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "audit_logs" (
	"id" bigserial NOT NULL,
	"tenant_id" uuid NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_type" text NOT NULL,
	"actor_id" uuid,
	"outlet_id" uuid,
	"module" text NOT NULL,
	"action" text NOT NULL,
	"resource_type" text,
	"resource_id" text,
	"before_state" jsonb,
	"after_state" jsonb,
	"ip_address" text,
	"user_agent" text,
	"device_id" uuid,
	"request_id" uuid,
	"pin_override_id" uuid,
	"metadata" jsonb DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hold_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"order_id" text NOT NULL,
	"held_by" uuid NOT NULL,
	"held_at" timestamp with time zone DEFAULT now() NOT NULL,
	"released_at" timestamp with time zone,
	"released_by" uuid,
	"note" text,
	CONSTRAINT "hold_orders_order_id_unique" UNIQUE("order_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "order_discounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"order_id" text NOT NULL,
	"discount_type" text NOT NULL,
	"discount_pct" numeric(5, 2),
	"discount_pkr" numeric(14, 2),
	"promo_code" text,
	"approved_by" uuid,
	"pin_override_id" uuid,
	"applied_at" timestamp with time zone DEFAULT now() NOT NULL,
	"applied_by" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "order_item_modifiers" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"order_item_id" text NOT NULL,
	"modifier_id" uuid NOT NULL,
	"name" text NOT NULL,
	"qty" numeric(8, 3) DEFAULT '1' NOT NULL,
	"unit_price_pkr" numeric(14, 2) NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "order_items" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"order_id" text NOT NULL,
	"menu_item_id" uuid NOT NULL,
	"variant_id" uuid,
	"name" text NOT NULL,
	"qty" numeric(8, 3) NOT NULL,
	"unit_price_pkr" numeric(14, 2) NOT NULL,
	"discount_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"line_total_pkr" numeric(14, 2) NOT NULL,
	"kitchen_status" text DEFAULT 'pending' NOT NULL,
	"kitchen_station_id" uuid,
	"special_instructions" text,
	"sent_to_kitchen_at" timestamp with time zone,
	"ready_at" timestamp with time zone,
	"voided_at" timestamp with time zone,
	"voided_by" uuid,
	"void_reason" text,
	"hlc_timestamp" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "order_status_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"order_id" text NOT NULL,
	"from_status" "order_status",
	"to_status" "order_status" NOT NULL,
	"changed_by" uuid,
	"reason" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"hlc_timestamp" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "orders" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"business_day_id" uuid NOT NULL,
	"register_id" uuid NOT NULL,
	"bill_number" integer NOT NULL,
	"plt_number" text NOT NULL,
	"order_type" "order_type" NOT NULL,
	"status" "order_status" DEFAULT 'open' NOT NULL,
	"table_id" uuid,
	"section_id" uuid,
	"waiter_user_id" uuid,
	"cashier_user_id" uuid NOT NULL,
	"customer_id" uuid,
	"menu_version_id" uuid NOT NULL,
	"platform_pricing" text DEFAULT 'restaurant' NOT NULL,
	"subtotal_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"discount_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"discount_pct" numeric(5, 2) DEFAULT '0' NOT NULL,
	"gst_pct" numeric(5, 2) DEFAULT '0' NOT NULL,
	"gst_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"service_charge_pct" numeric(5, 2) DEFAULT '0' NOT NULL,
	"service_charge_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"paid_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"change_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"remarks" text,
	"is_late_arrival" boolean DEFAULT false NOT NULL,
	"clock_skewed" boolean DEFAULT false NOT NULL,
	"device_id" uuid NOT NULL,
	"hlc_timestamp" text NOT NULL,
	"client_now" timestamp with time zone,
	"server_received_at" timestamp with time zone,
	"sync_status" text DEFAULT 'pending' NOT NULL,
	"synced_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"deleted_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "kitchen_printers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"station_id" uuid,
	"name" text NOT NULL,
	"connection_type" text DEFAULT 'network' NOT NULL,
	"ip_address" text,
	"port" integer DEFAULT 9100 NOT NULL,
	"usb_vendor_id" text,
	"usb_product_id" text,
	"driver_key" text DEFAULT 'generic_escpos' NOT NULL,
	"paper_width_mm" smallint DEFAULT 80 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "kitchen_stations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"name" text NOT NULL,
	"color_hex" text,
	"target_prep_minutes" smallint DEFAULT 10 NOT NULL,
	"routing_rules" jsonb DEFAULT '[]' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "kitchen_ticket_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"ticket_id" text NOT NULL,
	"order_item_id" text NOT NULL,
	"name" text NOT NULL,
	"qty" text NOT NULL,
	"modifiers_summary" text,
	"special_instructions" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"done_at" timestamp with time zone,
	"done_by" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "kitchen_tickets" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"order_id" text NOT NULL,
	"station_id" uuid,
	"status" "kitchen_ticket_status" DEFAULT 'pending' NOT NULL,
	"order_type" text NOT NULL,
	"table_label" text,
	"bill_number" integer NOT NULL,
	"waiter_name" text,
	"remarks" text,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"ready_at" timestamp with time zone,
	"bumped_at" timestamp with time zone,
	"bumped_by" uuid,
	"target_ready_at" timestamp with time zone,
	"sla_breached" boolean DEFAULT false NOT NULL,
	"hlc_timestamp" text NOT NULL,
	"sync_status" text DEFAULT 'pending' NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "bank_deposits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"business_day_id" uuid NOT NULL,
	"amount_pkr" numeric(14, 2) NOT NULL,
	"bank_name" text,
	"deposit_slip_number" text,
	"deposit_slip_url" text,
	"deposited_by" uuid NOT NULL,
	"deposited_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "cash_drawer_events" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"amount_pkr" numeric(14, 2) NOT NULL,
	"reference_order_id" text,
	"note" text,
	"performed_by" uuid NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"hlc_timestamp" text NOT NULL,
	"sync_status" text DEFAULT 'pending' NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "cash_drawer_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"register_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"business_day_id" uuid NOT NULL,
	"shift_session_id" uuid,
	"opened_by" uuid NOT NULL,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"opening_float_pkr" numeric(14, 2) NOT NULL,
	"closed_by" uuid,
	"closed_at" timestamp with time zone,
	"counted_cash_pkr" numeric(14, 2),
	"expected_cash_pkr" numeric(14, 2),
	"variance_pkr" numeric(14, 2),
	"variance_reason" text,
	"hlc_timestamp" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "corporate_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"company_name" text NOT NULL,
	"contact_name" text,
	"contact_phone" text,
	"contact_email" text,
	"ntn" text,
	"credit_limit_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"current_balance_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"payment_terms_days" smallint DEFAULT 30 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "credit_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"original_order_id" text,
	"customer_id" uuid,
	"amount_pkr" numeric(14, 2) NOT NULL,
	"remaining_pkr" numeric(14, 2) NOT NULL,
	"reason" text NOT NULL,
	"expires_at" timestamp with time zone,
	"issued_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "due_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"order_id" text NOT NULL,
	"customer_id" uuid,
	"customer_name" text,
	"customer_phone" text,
	"total_due_pkr" numeric(14, 2) NOT NULL,
	"paid_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"remaining_pkr" numeric(14, 2) NOT NULL,
	"due_date" date,
	"status" text DEFAULT 'unpaid' NOT NULL,
	"settled_at" timestamp with time zone,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "expense_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "expenses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"business_day_id" uuid NOT NULL,
	"category_id" uuid,
	"description" text NOT NULL,
	"amount_pkr" numeric(14, 2) NOT NULL,
	"receipt_url" text,
	"approved_by" uuid,
	"recorded_by" uuid NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "fiscal_invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"order_id" text NOT NULL,
	"tax_authority" text NOT NULL,
	"status" "fiscal_invoice_status" DEFAULT 'queued' NOT NULL,
	"invoice_number" text,
	"qr_data" text,
	"submitted_at" timestamp with time zone,
	"accepted_at" timestamp with time zone,
	"rejected_at" timestamp with time zone,
	"rejection_reason" text,
	"retry_count" smallint DEFAULT 0 NOT NULL,
	"next_retry_at" timestamp with time zone,
	"abandoned_at" timestamp with time zone,
	"abandoned_by" uuid,
	"abandon_reason" text,
	"payload" jsonb NOT NULL,
	"provider_response" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fiscal_invoices_order_id_unique" UNIQUE("order_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "outlet_tax_authorities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"authority_code" text NOT NULL,
	"is_enabled" boolean DEFAULT false NOT NULL,
	"pos_id" text,
	"encrypted_api_key" text,
	"encrypted_api_secret" text,
	"last_test_at" timestamp with time zone,
	"last_test_ok" boolean,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "payments" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"order_id" text NOT NULL,
	"business_day_id" uuid NOT NULL,
	"method" "payment_method" NOT NULL,
	"amount_pkr" numeric(14, 2) NOT NULL,
	"change_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"reference_number" text,
	"provider_transaction_id" text,
	"provider_status" text,
	"provider_response" jsonb,
	"is_voided" boolean DEFAULT false NOT NULL,
	"voided_at" timestamp with time zone,
	"voided_by" uuid,
	"void_reason" text,
	"cash_drawer_session_id" uuid,
	"device_id" uuid NOT NULL,
	"hlc_timestamp" text NOT NULL,
	"sync_status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "petty_cash" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"name" text NOT NULL,
	"balance_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"limit_pkr" numeric(14, 2),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "petty_cash_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"petty_cash_id" uuid NOT NULL,
	"business_day_id" uuid NOT NULL,
	"direction" text NOT NULL,
	"amount_pkr" numeric(14, 2) NOT NULL,
	"description" text NOT NULL,
	"receipt_url" text,
	"approved_by" uuid,
	"recorded_by" uuid NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "discount_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"discount_type" text NOT NULL,
	"value" numeric(10, 4) NOT NULL,
	"applies_to_order_types" text[] DEFAULT '{}' NOT NULL,
	"requires_manager_pin" boolean DEFAULT false NOT NULL,
	"max_uses_per_day" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "refunds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"order_id" text NOT NULL,
	"payment_id" text NOT NULL,
	"amount_pkr" numeric(14, 2) NOT NULL,
	"reason" text NOT NULL,
	"refund_method" text NOT NULL,
	"approved_by" uuid NOT NULL,
	"pin_override_id" uuid,
	"processed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sale_returns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"original_order_id" text NOT NULL,
	"return_order_id" text,
	"reason" text NOT NULL,
	"total_return_pkr" numeric(14, 2) NOT NULL,
	"fiscal_credit_note_number" text,
	"processed_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "voids" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"order_id" text,
	"order_item_id" text,
	"void_type" text NOT NULL,
	"amount_pkr" numeric(14, 2) NOT NULL,
	"reason" text NOT NULL,
	"requested_by" uuid NOT NULL,
	"approved_by" uuid,
	"pin_override_id" uuid,
	"status" text DEFAULT 'pending' NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"hlc_timestamp" text NOT NULL,
	"sync_status" text DEFAULT 'pending' NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "delivery_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"order_id" text NOT NULL,
	"platform" "third_party_platform" DEFAULT 'own_fleet' NOT NULL,
	"external_order_id" text,
	"external_ref_no" text,
	"rider_id" uuid,
	"dispatcher_id" uuid,
	"zone_id" uuid,
	"status" "delivery_status" DEFAULT 'pending' NOT NULL,
	"customer_name" text,
	"customer_phone" text,
	"delivery_address" text,
	"geo_lat" numeric(9, 6),
	"geo_lng" numeric(9, 6),
	"fee_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"cod_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"commission_pct" numeric(5, 2),
	"commission_pkr" numeric(14, 2),
	"assigned_at" timestamp with time zone,
	"picked_up_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"cancel_reason" text,
	"proof_signature_url" text,
	"proof_photo_url" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "delivery_zones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"name" text NOT NULL,
	"polygon_geojson" jsonb NOT NULL,
	"base_fee_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"per_km_fee_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"estimated_minutes" integer,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "dispatchers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rider_cod_reconciliations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"business_day_id" uuid NOT NULL,
	"rider_id" uuid NOT NULL,
	"expected_cash_pkr" numeric(14, 2) NOT NULL,
	"counted_cash_pkr" numeric(14, 2) NOT NULL,
	"variance_pkr" numeric(14, 2) NOT NULL,
	"variance_reason" text,
	"reconciled_by" uuid,
	"reconciled_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "riders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"user_id" uuid,
	"display_name" text NOT NULL,
	"cnic" text,
	"phone" text NOT NULL,
	"vehicle_plate" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_blocked" boolean DEFAULT false NOT NULL,
	"block_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "third_party_item_mappings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"platform" "third_party_platform" NOT NULL,
	"external_item_id" text NOT NULL,
	"external_variant_id" text,
	"menu_item_id" uuid NOT NULL,
	"variant_id" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "third_party_platform_configs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"platform" "third_party_platform" NOT NULL,
	"external_outlet_id" text NOT NULL,
	"is_enabled" boolean DEFAULT false NOT NULL,
	"auto_accept" boolean DEFAULT false NOT NULL,
	"default_prep_minutes" integer DEFAULT 20 NOT NULL,
	"commission_pct" numeric(5, 2),
	"encrypted_api_key" text,
	"encrypted_api_secret" text,
	"encrypted_webhook_secret" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "third_party_webhook_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"outlet_id" uuid,
	"platform" "third_party_platform" NOT NULL,
	"event" text NOT NULL,
	"signature_valid" boolean NOT NULL,
	"external_order_id" text,
	"http_status_returned" smallint,
	"payload" jsonb NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	"error" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "inventory_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"batch_number" text,
	"received_qty" numeric(14, 4) NOT NULL,
	"remaining_qty" numeric(14, 4) NOT NULL,
	"cost_per_unit" numeric(14, 4) NOT NULL,
	"expires_at" date,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"purchase_order_id" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "inventory_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"sku" text,
	"unit" "inventory_unit" NOT NULL,
	"current_stock" numeric(14, 4) DEFAULT '0' NOT NULL,
	"reorder_point" numeric(14, 4) DEFAULT '0' NOT NULL,
	"reorder_qty" numeric(14, 4) DEFAULT '0' NOT NULL,
	"cost_per_unit" numeric(14, 4) DEFAULT '0' NOT NULL,
	"valuation_method" text DEFAULT 'fifo' NOT NULL,
	"supplier_id" uuid,
	"is_active" boolean DEFAULT true NOT NULL,
	"outlet_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "inventory_movements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"movement_type" text NOT NULL,
	"qty" numeric(14, 4) NOT NULL,
	"cost_per_unit" numeric(14, 4),
	"reference_type" text,
	"reference_id" text,
	"note" text,
	"performed_by" uuid,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "purchase_order_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"purchase_order_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"ordered_qty" numeric(14, 4) NOT NULL,
	"received_qty" numeric(14, 4) DEFAULT '0' NOT NULL,
	"unit_price_pkr" numeric(14, 4) NOT NULL,
	"total_pkr" numeric(14, 2) NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "purchase_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"supplier_id" uuid NOT NULL,
	"po_number" text NOT NULL,
	"status" "purchase_order_status" DEFAULT 'draft' NOT NULL,
	"expected_delivery_date" date,
	"total_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"notes" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "raw_material_sales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"qty" numeric(14, 4) NOT NULL,
	"unit_price_pkr" numeric(14, 4) NOT NULL,
	"total_pkr" numeric(14, 2) NOT NULL,
	"buyer_name" text,
	"buyer_phone" text,
	"payment_method" text DEFAULT 'cash' NOT NULL,
	"sold_by" uuid NOT NULL,
	"sold_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "recipe_ingredients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"recipe_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"qty" numeric(14, 6) NOT NULL,
	"unit" text NOT NULL,
	"waste_factor_pct" numeric(5, 2) DEFAULT '0' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "recipes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"menu_item_id" uuid,
	"variant_id" uuid,
	"name" text NOT NULL,
	"yield_qty" numeric(10, 4) DEFAULT '1' NOT NULL,
	"yield_unit" text DEFAULT 'pcs' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "stock_adjustments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"adjustment_qty" numeric(14, 4) NOT NULL,
	"reason" text NOT NULL,
	"adjusted_by" uuid NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "stock_issue_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"stock_issue_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"issued_qty" numeric(14, 4) NOT NULL,
	"returned_qty" numeric(14, 4) DEFAULT '0' NOT NULL,
	"unit_cost_pkr" numeric(14, 4)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "stock_issues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"issue_number" text NOT NULL,
	"issued_to" text NOT NULL,
	"status" text DEFAULT 'issued' NOT NULL,
	"notes" text,
	"issued_by" uuid NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "stock_return_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"stock_return_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"qty" numeric(14, 4) NOT NULL,
	"unit_cost_pkr" numeric(14, 4),
	"reason" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "stock_returns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"supplier_id" uuid,
	"return_number" text NOT NULL,
	"purchase_order_id" uuid,
	"reason" text NOT NULL,
	"total_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"returned_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "supplier_stalls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"supplier_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"unit_price_pkr" numeric(14, 4) NOT NULL,
	"min_order_qty" numeric(14, 4),
	"lead_time_days" smallint,
	"is_preferred" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "suppliers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"contact_name" text,
	"phone" text,
	"email" text,
	"address" text,
	"ntn" text,
	"payment_terms_days" smallint DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vendor_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"supplier_id" uuid NOT NULL,
	"purchase_order_id" uuid,
	"amount_pkr" numeric(14, 2) NOT NULL,
	"payment_method" text NOT NULL,
	"reference_number" text,
	"paid_by" uuid NOT NULL,
	"paid_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "waste_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"qty" numeric(14, 4) NOT NULL,
	"cost_pkr" numeric(14, 2),
	"reason" text NOT NULL,
	"recorded_by" uuid NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "customers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text,
	"phone" text,
	"email" text,
	"cnic" text,
	"date_of_birth" date,
	"preferred_locale" text DEFAULT 'en-PK' NOT NULL,
	"loyalty_points" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_spent_pkr" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_orders" integer DEFAULT 0 NOT NULL,
	"is_blocked" boolean DEFAULT false NOT NULL,
	"marketing_opt_in" boolean DEFAULT false NOT NULL,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "data_deletion_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"requested_by" uuid,
	"reason" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"processed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "loyalty_programs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"points_per_pkr" numeric(10, 4) DEFAULT '1' NOT NULL,
	"pkr_per_point" numeric(10, 4) DEFAULT '1' NOT NULL,
	"min_redeem_points" numeric(14, 2) DEFAULT '100' NOT NULL,
	"expiry_days" integer,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "loyalty_tiers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"program_id" uuid NOT NULL,
	"name" text NOT NULL,
	"min_points" numeric(14, 2) NOT NULL,
	"multiplier" numeric(5, 2) DEFAULT '1' NOT NULL,
	"benefits" jsonb DEFAULT '[]' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "loyalty_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"program_id" uuid NOT NULL,
	"transaction_type" text NOT NULL,
	"points" numeric(14, 2) NOT NULL,
	"order_id" text,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "marketing_campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"channel" text NOT NULL,
	"segment_rules" jsonb DEFAULT '{}' NOT NULL,
	"message_template" text NOT NULL,
	"scheduled_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"status" text DEFAULT 'draft' NOT NULL,
	"recipient_count" integer DEFAULT 0 NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "review_forms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid,
	"name" text NOT NULL,
	"questions" jsonb DEFAULT '[]' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "review_responses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"form_id" uuid NOT NULL,
	"order_id" text,
	"customer_id" uuid,
	"overall_rating" smallint,
	"answers" jsonb DEFAULT '[]' NOT NULL,
	"comment" text,
	"is_public" boolean DEFAULT false NOT NULL,
	"responded_at" timestamp with time zone,
	"response_text" text,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "event_outbox" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"event" text NOT NULL,
	"envelope" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"dispatched_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "saved_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"report_key" text NOT NULL,
	"name" text NOT NULL,
	"filters" jsonb DEFAULT '{}' NOT NULL,
	"format" text DEFAULT 'json' NOT NULL,
	"file_url" text,
	"generated_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "scheduled_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"report_key" text NOT NULL,
	"name" text NOT NULL,
	"filters" jsonb DEFAULT '{}' NOT NULL,
	"format" text DEFAULT 'pdf' NOT NULL,
	"cron_expression" text NOT NULL,
	"recipient_user_ids" uuid[] DEFAULT '{}' NOT NULL,
	"recipient_emails" text[] DEFAULT '{}' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_run_at" timestamp with time zone,
	"next_run_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "compliance_audit_exports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid,
	"export_type" text NOT NULL,
	"from_date" text NOT NULL,
	"to_date" text NOT NULL,
	"file_url" text,
	"signature_hash" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"requested_by" uuid NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "conflict_logs" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"sync_session_id" uuid NOT NULL,
	"table_name" text NOT NULL,
	"record_id" text NOT NULL,
	"device_hlc" text NOT NULL,
	"server_hlc" text NOT NULL,
	"resolution" text NOT NULL,
	"device_payload" jsonb,
	"server_payload" jsonb,
	"resolved_payload" jsonb,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sync_idempotency_keys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"device_id" uuid NOT NULL,
	"table_name" text NOT NULL,
	"record_id" text NOT NULL,
	"hlc" text NOT NULL,
	"response_json" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sync_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"push_records_sent" integer DEFAULT 0 NOT NULL,
	"push_records_accepted" integer DEFAULT 0 NOT NULL,
	"push_records_conflicted" integer DEFAULT 0 NOT NULL,
	"push_records_rejected" integer DEFAULT 0 NOT NULL,
	"pull_records_received" integer DEFAULT 0 NOT NULL,
	"bytes_pushed" text DEFAULT '0' NOT NULL,
	"bytes_pulled" text DEFAULT '0' NOT NULL,
	"starting_hlc" text,
	"ending_hlc" text,
	"network_quality" text,
	"error_summary" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "print_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"printer_id" uuid NOT NULL,
	"job_type" text NOT NULL,
	"reference_id" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" smallint DEFAULT 0 NOT NULL,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "thermal_printers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid NOT NULL,
	"device_id" uuid,
	"name" text NOT NULL,
	"printer_type" text DEFAULT 'receipt' NOT NULL,
	"connection_type" text DEFAULT 'network' NOT NULL,
	"ip_address" text,
	"port" integer DEFAULT 9100 NOT NULL,
	"usb_vendor_id" text,
	"usb_product_id" text,
	"driver_key" text DEFAULT 'generic_escpos' NOT NULL,
	"paper_width_mm" smallint DEFAULT 80 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "notification_dispatch_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"notification_id" uuid NOT NULL,
	"channel" "notification_channel" NOT NULL,
	"attempted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"delivered_at" timestamp with time zone,
	"provider_message_id" text,
	"ok" boolean NOT NULL,
	"error" text,
	"cost_pkr" numeric(10, 4)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "notification_preferences" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"default_channels" notification_channel[] DEFAULT ARRAY['in_app','push']::notification_channel[] NOT NULL,
	"per_event" jsonb DEFAULT '{}' NOT NULL,
	"quiet_hours_start_pkt" text,
	"quiet_hours_end_pkt" text,
	"push_token" text,
	"push_token_platform" text,
	"push_token_updated_at" timestamp with time zone,
	"whatsapp_number" text,
	"sms_number" text,
	"email" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"outlet_id" uuid,
	"recipient_user_id" uuid,
	"recipient_role_key" text,
	"event_key" text NOT NULL,
	"severity" "notification_severity" NOT NULL,
	"title_en" text NOT NULL,
	"title_ur" text,
	"body_en" text NOT NULL,
	"body_ur" text,
	"action_url" text,
	"resource_type" text,
	"resource_id" text,
	"data" jsonb DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone,
	"archived_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "whatsapp_notification_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"recipient_phone" text NOT NULL,
	"template_key" text NOT NULL,
	"variables" jsonb NOT NULL,
	"meta_message_id" text,
	"status" text DEFAULT 'queued' NOT NULL,
	"failure_code" text,
	"failure_reason" text,
	"sent_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"read_at" timestamp with time zone,
	"cost_pkr" numeric(10, 4)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "whatsapp_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"template_key" text NOT NULL,
	"language" text NOT NULL,
	"meta_template_name" text NOT NULL,
	"meta_template_status" text NOT NULL,
	"variables_schema" jsonb NOT NULL,
	"preview" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "receipt_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"name" text NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"template_body" text NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "theme_configs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"outlet_id" uuid,
	"scope" text DEFAULT 'tenant' NOT NULL,
	"light_tokens" jsonb DEFAULT '{}' NOT NULL,
	"dark_tokens" jsonb DEFAULT '{}' NOT NULL,
	"default_mode" text DEFAULT 'system' NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
