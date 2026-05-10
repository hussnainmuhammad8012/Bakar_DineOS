import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App.tsx";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      refetchOnWindowFocus: false,
      retry: false,
    },
  },
});

// ─── Browser Fallback (Part 7.4) ───────────────────────────────────────────
// If we're running in a normal browser (not Electron), inject a mock bridge
if (!window.pos) {
  console.warn("[POS] No Electron IPC bridge found — using web mock");
  // Event handler registry for mock IPC
  const __eventHandlers: Record<string, Set<Function>> = {};
  (window as any).pos = {
    __eventHandlers,
    invoke: async (channel: string, payload: any) => {
      console.log(`[IPC Mock] invoke ${channel}`, payload);
      // Basic mocks to allow UI testing in browser
      if (channel === "pos:auth:check_activation")
        return { is_activated: true };
      if (channel === "pos:user:list")
        return [
          {
            id: "user-cashier",
            full_name: "Ahmed Ali",
            display_name: "Ahmed",
            role_keys: ["cashier"],
          },
          {
            id: "user-waiter",
            full_name: "Sara Khan",
            display_name: "Sara",
            role_keys: ["waiter"],
          },
          {
            id: "user-manager",
            full_name: "Bundu Khan",
            display_name: "Bundu",
            role_keys: ["manager", "cashier"],
          },
          {
            id: "user-admin",
            full_name: "Admin User",
            display_name: "Admin",
            role_keys: ["admin"],
          },
        ];
      if (channel === "pos:auth:login") {
        const userId = payload?.user_id ?? "user-cashier";
        const userMap: Record<string, any> = {
          "user-cashier": {
            id: "user-cashier",
            full_name: "Ahmed Ali",
            display_name: "Ahmed",
            role_keys: ["cashier"],
          },
          "user-waiter": {
            id: "user-waiter",
            full_name: "Sara Khan",
            display_name: "Sara",
            role_keys: ["waiter"],
          },
          "user-manager": {
            id: "user-manager",
            full_name: "Bundu Khan",
            display_name: "Bundu",
            role_keys: ["manager", "cashier"],
          },
          "user-admin": {
            id: "user-admin",
            full_name: "Admin User",
            display_name: "Admin",
            role_keys: ["admin"],
          },
        };
        const user = userMap[userId] ?? userMap["user-cashier"];
        // Emit post-login event so App.tsx can route
        setTimeout(() => {
          const handlers = __eventHandlers["pos:ui:post_login"];
          if (handlers) handlers.forEach((h) => h({ shiftOpen: true }));
        }, 100);
        return {
          user,
          shift_session_id: "mock-session-" + Date.now(),
          permissions: [
            "pos:order:create",
            "pos:payment:tender",
            "pos:menu:view",
            "pos:business_day:open",
          ],
          shift_open: true,
        };
      }
      if (channel === "pos:menu:get_for_outlet")
        return {
          categories: [
            { id: "cat-1", name: "Burgers", sort_order: 1, is_active: true },
            { id: "cat-2", name: "Drinks", sort_order: 2, is_active: true },
            { id: "cat-3", name: "Sides", sort_order: 3, is_active: true },
          ],
          items: [
            {
              id: "item-1",
              category_id: "cat-1",
              name: "Classic Beef Burger",
              base_price: 850,
              variants: [
                {
                  id: "v-s",
                  name: "Single",
                  label: "S",
                  price: 850,
                  price_delta: 0,
                  is_available: true,
                },
                {
                  id: "v-d",
                  name: "Double",
                  label: "D",
                  price: 1100,
                  price_delta: 250,
                  is_available: true,
                },
              ],
              modifier_groups: [
                {
                  id: "mg-1",
                  name: "Extras",
                  min_select: 0,
                  max_select: 3,
                  modifiers: [
                    { id: "m-1", name: "Extra Cheese", price: 80 },
                    { id: "m-2", name: "Jalapeños", price: 50 },
                    { id: "m-3", name: "Bacon", price: 120 },
                  ],
                },
              ],
            },
            {
              id: "item-2",
              category_id: "cat-2",
              name: "Coca Cola",
              base_price: 150,
              variants: [],
              modifier_groups: [],
            },
            {
              id: "item-3",
              category_id: "cat-2",
              name: "Mango Juice",
              base_price: 200,
              variants: [],
              modifier_groups: [],
            },
            {
              id: "item-4",
              category_id: "cat-1",
              name: "Zinger Burger",
              base_price: 950,
              variants: [
                {
                  id: "v-z1",
                  name: "Regular",
                  label: "R",
                  price: 950,
                  price_delta: 0,
                  is_available: true,
                },
                {
                  id: "v-z2",
                  name: "Large",
                  label: "L",
                  price: 1150,
                  price_delta: 200,
                  is_available: true,
                },
              ],
              modifier_groups: [],
            },
            {
              id: "item-5",
              category_id: "cat-3",
              name: "French Fries",
              base_price: 350,
              variants: [],
              modifier_groups: [
                {
                  id: "mg-2",
                  name: "Sauce",
                  min_select: 1,
                  max_select: 1,
                  modifiers: [
                    { id: "m-s1", name: "Ketchup", price: 0 },
                    { id: "m-s2", name: "Chilli Sauce", price: 0 },
                    { id: "m-s3", name: "Mayo", price: 0 },
                  ],
                },
              ],
            },
            {
              id: "item-6",
              category_id: "cat-3",
              name: "Coleslaw",
              base_price: 150,
              variants: [],
              modifier_groups: [],
            },
          ],
          modifiers: [],
          combos: [],
          availability: [],
          version_id: "mock-v1",
        };
      if (channel === "pos:tables:get_grid")
        return {
          sections: [
            {
              id: "hall-1",
              name: "Main Hall",
              parent_hall_id: null,
              sort_order: 1,
            },
            {
              id: "hall-2",
              name: "Outdoor",
              parent_hall_id: null,
              sort_order: 2,
            },
            {
              id: "sec-1a",
              name: "Section A",
              parent_hall_id: "hall-1",
              sort_order: 1,
            },
            {
              id: "sec-1b",
              name: "Section B",
              parent_hall_id: "hall-1",
              sort_order: 2,
            },
            {
              id: "sec-out",
              name: "Garden",
              parent_hall_id: "hall-2",
              sort_order: 1,
            },
          ],
          tables: [
            {
              id: "t1",
              name: "T1",
              section_id: "sec-1a",
              capacity: 4,
              status: "free",
            },
            {
              id: "t2",
              name: "T2",
              section_id: "sec-1a",
              capacity: 4,
              status: "occupied",
              active_order_id: "ord-001",
              active_order_item_count: 3,
            },
            {
              id: "t3",
              name: "T3",
              section_id: "sec-1a",
              capacity: 2,
              status: "free",
            },
            {
              id: "t4",
              name: "T4",
              section_id: "sec-1a",
              capacity: 6,
              status: "reserved",
            },
            {
              id: "t5",
              name: "T5",
              section_id: "sec-1a",
              capacity: 4,
              status: "bill_printed",
              active_order_id: "ord-002",
              active_order_item_count: 5,
            },
            {
              id: "t6",
              name: "T6",
              section_id: "sec-1b",
              capacity: 8,
              status: "free",
            },
            {
              id: "t7",
              name: "T7",
              section_id: "sec-1b",
              capacity: 4,
              status: "out_of_service",
            },
            {
              id: "t8",
              name: "T8",
              section_id: "sec-1b",
              capacity: 4,
              status: "occupied",
              active_order_id: "ord-003",
              active_order_item_count: 2,
            },
            {
              id: "o1",
              name: "O1",
              section_id: "sec-out",
              capacity: 6,
              status: "free",
            },
            {
              id: "o2",
              name: "O2",
              section_id: "sec-out",
              capacity: 6,
              status: "free",
            },
            {
              id: "o3",
              name: "O3",
              section_id: "sec-out",
              capacity: 4,
              status: "occupied",
              active_order_id: "ord-004",
              active_order_item_count: 4,
            },
          ],
        };
      if (channel === "pos:manager:shift_snapshot")
        return {
          business_day_id: "day-mock-001",
          opened_at: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
          total_revenue: 187540,
          order_count: 43,
          avg_ticket: 4361,
          total_discounts: 12500,
          total_voids: 3200,
          cash_balance: 95000,
          top_items: [
            { name: "Classic Beef Burger", qty: 28, revenue: 23800 },
            { name: "Zinger Burger", qty: 21, revenue: 19950 },
            { name: "French Fries", qty: 38, revenue: 13300 },
            { name: "Coca Cola", qty: 52, revenue: 7800 },
          ],
        };
      if (channel === "pos:manager:active_orders")
        return [
          {
            id: "ord-001",
            order_number: "0043",
            order_type: "dine_in",
            table_name: "T2",
            waiter_name: "Sara",
            item_count: 3,
            total: 2550,
            status: "open",
            created_at: new Date(Date.now() - 22 * 60000).toISOString(),
          },
          {
            id: "ord-002",
            order_number: "0042",
            order_type: "dine_in",
            table_name: "T5",
            waiter_name: "Sara",
            item_count: 5,
            total: 4150,
            status: "bill_printed",
            created_at: new Date(Date.now() - 45 * 60000).toISOString(),
          },
          {
            id: "ord-003",
            order_number: "0041",
            order_type: "takeaway",
            table_name: undefined,
            waiter_name: "Ahmed",
            item_count: 2,
            total: 1700,
            status: "open",
            created_at: new Date(Date.now() - 8 * 60000).toISOString(),
          },
        ];
      if (channel === "pos:manager:void_queue")
        return [
          {
            id: "void-1",
            order_id: "ord-005",
            order_number: "0039",
            reason: "Customer changed mind",
            requested_by: "Ahmed",
            amount: 850,
            created_at: new Date(Date.now() - 3 * 60000).toISOString(),
          },
        ];
      if (channel === "pos:sync:get_outbox_depth") return 0;
      if (channel === "pos:order:hold") return { success: true };
      if (channel === "pos:order:create")
        return { id: payload?.id ?? "mock-order" };
      if (channel === "pos:order:print_kitchen") return { success: true };
      if (channel === "pos:tables:set_status") return { success: true };
      if (channel === "pos:order:approve_void") return { success: true };
      if (channel === "pos:order:reject_void") return { success: true };
      return {};
    },
    on: (channel: string, cb: Function) => {
      if (!__eventHandlers[channel]) __eventHandlers[channel] = new Set();
      __eventHandlers[channel].add(cb);
      console.log(`[IPC Mock] subscribed ${channel}`);
      return () => {
        __eventHandlers[channel]?.delete(cb);
        console.log(`[IPC Mock] unsubscribed ${channel}`);
      };
    },
  };
}

const root = document.getElementById("root");
if (!root) throw new Error("No #root element found");

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>,
);
