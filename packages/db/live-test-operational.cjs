async function liveTest() {
  const apiBase = 'http://localhost:4000/api/v1';
  const tenantId = 'b19fee2e-5864-44ac-a80c-e94a79dea54d';

  try {
    console.log('🚀 Starting Live Operational Test (Correct Credentials)...');

    // 1. Login to Tenant Dashboard API
    const loginRes = await fetch(`${apiBase}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@dine-os.com',
        password: 'admin'
      })
    });
    
    if (!loginRes.ok) throw new Error(`Dashboard Login failed: ${await loginRes.text()}`);
    const loginData = await loginRes.json();
    const token = loginData.access_token;
    console.log('✅ Dashboard Login Success');

    // 2. Create a Menu Department
    const deptRes = await fetch(`${apiBase}/menu/departments`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}` 
      },
      body: JSON.stringify({
        name: 'Main Menu',
        sort_order: 1
      })
    });
    if (!deptRes.ok) throw new Error(`Dept creation failed: ${await deptRes.text()}`);
    const { id: deptId } = await deptRes.json();
    console.log('✅ Menu Department Created:', deptId);

    // 3. Create a Menu Category
    const catRes = await fetch(`${apiBase}/menu/categories`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}` 
      },
      body: JSON.stringify({
        name: 'Beverages',
        description: 'Hot and cold drinks',
        department_id: deptId,
        is_active: true,
        sort_order: 1
      })
    });
    if (!catRes.ok) throw new Error(`Category creation failed: ${await catRes.text()}`);
    const { id: catId } = await catRes.json();
    console.log('✅ Menu Category Created:', catId);

    // 4. Create a Menu Item
    const itemRes = await fetch(`${apiBase}/menu/items`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}` 
      },
      body: JSON.stringify({
        category_id: catId,
        name: 'Cold Coffee',
        description: 'Best coffee in town',
        base_price: 250.00,
        tax_rate: 16.00,
        is_active: true,
        sort_order: 1
      })
    });
    if (!itemRes.ok) throw new Error(`Item creation failed: ${await itemRes.text()}`);
    const { id: itemId } = await itemRes.json();
    console.log('✅ Menu Item Created:', itemId);

    // 5. Verify Item exists
    const verifyRes = await fetch(`${apiBase}/menu/items?category_id=${catId}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const verifyData = await verifyRes.json();
    const found = verifyData.data.find(i => i.id === itemId);
    if (found) {
      console.log('⭐⭐ LIVE VERIFICATION SUCCESS: Item found in database via API');
      console.log('   Item Name:', found.name);
      console.log('   Price:', found.base_price);
    } else {
      throw new Error('Verification failed: Item not found');
    }

    console.log('🎉 Live Testing Completed Successfully!');
  } catch (err) {
    console.error('❌ Error during live test:', err.message);
    process.exit(1);
  }
}

liveTest();
