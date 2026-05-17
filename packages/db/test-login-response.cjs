async function testLogin() {
  const res = await fetch('http://localhost:4000/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'owner@livetest.com',
      password: 'password123'
    })
  });
  const data = await res.json();
  console.log(JSON.stringify(data, null, 2));
}
testLogin();
