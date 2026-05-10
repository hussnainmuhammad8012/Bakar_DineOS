import { db } from './apps/api/src/db.ts';

async function check() {
  try {
    const clients = await db.query('SELECT id, legal_name, display_name FROM clients');
    console.log('Clients:', clients);
    
    if (clients.length > 0) {
      const settings = await db.query('SELECT * FROM client_settings WHERE client_id = $1', [clients[0].id]);
      console.log('Settings for first client:', settings);
    }
  } catch (err) {
    console.error('Error checking DB:', err);
  }
}

check();
