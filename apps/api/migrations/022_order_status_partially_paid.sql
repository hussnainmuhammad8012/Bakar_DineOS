-- Migration 022: B-014 — Add 'partially_paid' to order_status enum
-- PostgreSQL requires a transaction-safe ALTER TYPE ... ADD VALUE.
-- The new value is inserted BEFORE 'paid' to keep the logical ordering.

ALTER TYPE "public"."order_status" ADD VALUE IF NOT EXISTS 'partially_paid' BEFORE 'paid';
