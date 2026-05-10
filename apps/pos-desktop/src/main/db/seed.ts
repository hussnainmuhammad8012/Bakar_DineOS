/**
 * Local development seeder for POS Desktop
 * Ensures we have test users and basic data even without a cloud sync.
 */
import Database from 'better-sqlite3';
import { ulid } from '@pos/sync-protocol';

export function seedLocalDatabase(db: Database.Database) {
  // FORCE DELETE and RE-SEED for development testing
  console.log('[DB] 🚨 FORCE SEEDING LOCAL DATABASE...');
  
  // Disable FKs for the duration of the seeding process
  db.pragma('foreign_keys = OFF');

  db.transaction(() => {
    try {
      db.prepare('DELETE FROM menu_items_local').run();
      db.prepare('DELETE FROM menu_categories_local').run();
      db.prepare('DELETE FROM users_local').run();
      db.prepare('DELETE FROM user_role_assignments_local').run();
      db.prepare('DELETE FROM user_shift_sessions_local').run();
      
      // Categories
      const catFastFood = ulid();
      const catDesi = ulid();
      const catBeverages = ulid();
      const catDesserts = ulid();

      db.prepare(`INSERT INTO menu_categories_local (id, name, sort_order, is_active) VALUES (?, 'Fast Food', 1, 1)`).run(catFastFood);
      db.prepare(`INSERT INTO menu_categories_local (id, name, sort_order, is_active) VALUES (?, 'Desi Cuisine', 2, 1)`).run(catDesi);
      db.prepare(`INSERT INTO menu_categories_local (id, name, sort_order, is_active) VALUES (?, 'Beverages', 3, 1)`).run(catBeverages);
      db.prepare(`INSERT INTO menu_categories_local (id, name, sort_order, is_active) VALUES (?, 'Desserts', 4, 1)`).run(catDesserts);
      
      const items = [
        // Fast Food
        { id: 'ff-1', cat: catFastFood, name: 'Zinger Burger', price: 550 },
        { id: 'ff-2', cat: catFastFood, name: 'Beef Burger', price: 650 },
        { id: 'ff-3', cat: catFastFood, name: 'Fries (L)', price: 250 },
        { id: 'ff-4', cat: catFastFood, name: 'Club Sandwich', price: 480 },
        
        // Desi
        { id: 'de-1', cat: catDesi, name: 'Chicken Karahi (Half)', price: 1200 },
        { id: 'de-2', cat: catDesi, name: 'Mutton Seekh Kabab', price: 850 },
        { id: 'de-3', cat: catDesi, name: 'Garlic Naan', price: 60 },
        { id: 'de-4', cat: catDesi, name: 'Biryani (Special)', price: 450 },

        // Beverages
        { id: 'bv-1', cat: catBeverages, name: 'Coke 500ml', price: 120 },
        { id: 'bv-2', cat: catBeverages, name: 'Fresh Lime', price: 180 },
        { id: 'bv-3', cat: catBeverages, name: 'Mineral Water (S)', price: 60 },
        { id: 'bv-4', cat: catBeverages, name: 'Tea', price: 80 },

        // Desserts
        { id: 'ds-1', cat: catDesserts, name: 'Gulab Jamun (2pc)', price: 150 },
        { id: 'ds-2', cat: catDesserts, name: 'Ice Cream Scoop', price: 220 },
        { id: 'ds-3', cat: catDesserts, name: 'Kulfi', price: 120 },
      ];
      
      const stmt = db.prepare(`INSERT INTO menu_items_local (id, category_id, name, base_price, is_active) VALUES (?, ?, ?, ?, 1)`);
      for (const item of items) {
        stmt.run(item.id, item.cat, item.name, item.price);
      }
      
      // Test user
      const userId = 'user-1';
      db.prepare(`
        INSERT INTO users_local (id, tenant_id, full_name, display_name, pin_hash, is_active, hlc_timestamp)
        VALUES (?, 'dev-tenant', 'Ahmed Khan', 'Ahmed', '$2a$10$adsh44KhmUF7BrQVeVdUouDEX6RZ6T0rvNu.5nuMguy575qOnOnQi', 1, '0:0:00000000')
      `).run(userId);
      
      db.prepare(`INSERT INTO user_role_assignments_local (id, user_id, role_key) VALUES (?, ?, ?)`).run(ulid(), userId, 'admin');

      console.log('[DB] ✅ FORCE SEED COMPLETE WITH EXTENDED DATA');
    } catch (err) {
      console.error('[DB] Seeding logic error:', err);
    }
  })();

  // Re-enable FKs
  db.pragma('foreign_keys = ON');
}
