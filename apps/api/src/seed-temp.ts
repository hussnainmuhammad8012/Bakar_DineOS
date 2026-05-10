import { Client } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import * as dotenv from 'dotenv';

dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL || "postgres://pos:dev@127.0.0.1:5432/pos";

async function seed() {
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();
  console.log('Connected to database for seeding...');

  try {
    // 1. Get a tenant
    const { rows: tenants } = await client.query('SELECT id FROM clients LIMIT 1');
    if (tenants.length === 0) {
      console.log('No tenants found. Please run basic seed first.');
      return;
    }
    const tenantId = tenants[0].id;

    // 2. Get/Create an outlet
    let { rows: outlets } = await client.query('SELECT id FROM outlets WHERE tenant_id = $1 LIMIT 1', [tenantId]);
    let outletId;
    if (outlets.length === 0) {
      outletId = uuidv4();
      const brandId = uuidv4(); // Dummy
      await client.query('INSERT INTO brands (id, tenant_id, name, slug) VALUES ($1, $2, $3, $4)', [brandId, tenantId, 'Test Brand', 'test-brand']);
      await client.query('INSERT INTO outlets (id, tenant_id, brand_id, name, code, address_line1, city, province) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)', 
        [outletId, tenantId, brandId, 'Main Outlet', 'MAIN', '123 Test St', 'Lahore', 'Punjab']);
    } else {
      outletId = outlets[0].id;
    }

    // 3. Get some menu items
    const { rows: itemRows } = await client.query('SELECT id, name, base_price_pkr FROM menu_items WHERE tenant_id = $1 LIMIT 5', [tenantId]);
    const items: any[] = [...itemRows];
    if (items.length === 0) {
        console.log('No menu items found. Seeding basic menu items...');
        const catId = uuidv4();
        await client.query('INSERT INTO menu_categories (id, tenant_id, name) VALUES ($1, $2, $3)', [catId, tenantId, 'General']);
        for (let i = 1; i <= 5; i++) {
            const id = uuidv4();
            const name = `Test Item ${i}`;
            const price = 500 + (i * 100);
            items.push({ id, name, base_price_pkr: price });
            await client.query('INSERT INTO menu_items (id, tenant_id, category_id, name, base_price_pkr) VALUES ($1, $2, $3, $4, $5)',
                [id, tenantId, catId, name, price]);
        }
    }

    // 4. Create Business Days for last 30 days
    console.log('Seeding business days and orders...');
    const now = new Date();
    const userId = (await client.query('SELECT id FROM users LIMIT 1')).rows[0]?.id || uuidv4();
    const registerId = (await client.query('SELECT id FROM registers LIMIT 1')).rows[0]?.id || uuidv4();
    const deviceId = uuidv4();

    for (let i = 0; i < 30; i++) {
      const date = new Date();
      date.setDate(now.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];

      const bdId = uuidv4();
      await client.query(`
        INSERT INTO business_days (id, tenant_id, outlet_id, business_date, status, opened_at)
        VALUES ($1, $2, $3, $4, 'open', now())
        ON CONFLICT DO NOTHING
      `, [bdId, tenantId, outletId, dateStr]);

      // 5. Create 5-10 orders per day
      const orderCount = Math.floor(Math.random() * 5) + 5;
      for (let j = 0; j < orderCount; j++) {
        const orderId = uuidv4();
        const item = items[Math.floor(Math.random() * items.length)];
        const qty = Math.floor(Math.random() * 3) + 1;
        const subtotal = Number(item.base_price_pkr) * qty;
        const discount = Math.random() > 0.8 ? subtotal * 0.1 : 0;
        const gst = (subtotal - discount) * 0.16;
        const total = subtotal - discount + gst;

        await client.query(`
          INSERT INTO orders (
            id, tenant_id, outlet_id, business_day_id, register_id, 
            bill_number, plt_number, order_type, status, 
            cashier_user_id, menu_version_id, device_id, hlc_timestamp,
            subtotal_pkr, discount_pkr, gst_pkr, total_pkr, client_now
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, 'dine_in', 'paid', 
            $8, $9, $10, $11, $12, $13, $14, $15, $16
          )
        `, [
          orderId, tenantId, outletId, bdId, registerId,
          (i * 100) + j, `PLT-${i}-${j}`, userId, uuidv4(), deviceId, Date.now().toString(),
          subtotal, discount, gst, total, date
        ]);

        // Order Item
        await client.query(`
          INSERT INTO order_items (
            id, tenant_id, outlet_id, order_id, menu_item_id, name,
            qty, unit_price_pkr, line_total_pkr, hlc_timestamp
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        `, [
          uuidv4(), tenantId, outletId, orderId, item.id, item.name,
          qty, item.base_price_pkr, subtotal, Date.now().toString()
        ]);

        // Payment
        await client.query(`
          INSERT INTO payments (id, tenant_id, outlet_id, order_id, business_day_id, method, amount_pkr, created_by, device_id, hlc_timestamp)
          VALUES ($1, $2, $3, $4, $5, 'cash', $6, $7, $8, $9)
        `, [uuidv4(), tenantId, outletId, orderId, bdId, total, userId, deviceId, Date.now().toString()]);
      }
    }

    console.log('Seeding completed successfully!');
  } catch (err) {
    console.error('Seeding failed:', err);
  } finally {
    await client.end();
  }
}

seed();
