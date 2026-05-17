async function provision() {
  try {
    const baseUrl = 'http://localhost:4001/api/superadmin/v1';
    
    // 1. Login to Superadmin API
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@dine-os.com',
        password: 'admin'
      })
    });
    
    if (!loginRes.ok) throw new Error(`Login failed: ${await loginRes.text()}`);
    const loginData = await loginRes.json();
    const token = loginData.access_token;
    console.log('✅ Superadmin Login Success');

    // 2. Create Client
    const clientRes = await fetch(`${baseUrl}/clients`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}` 
      },
      body: JSON.stringify({
        legalName: 'Test Restaurant',
        contactEmail: 'admin@testrest.com',
        contactPhone: '03001234567',
        subscriptionPlanId: 'c15c0e1f-80b6-4b9e-9566-f0f8a1a1c9d2',
        architecture: 'A'
      })
    });

    if (!clientRes.ok) throw new Error(`Client creation failed: ${await clientRes.text()}`);
    const clientData = await clientRes.json();
    console.log('✅ Client Provisioned:', clientData);
    return clientData.tenantId;
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

provision();
