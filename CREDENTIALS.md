# 📋 Test Credentials Reference Sheet

**Print this page for quick reference during testing!**

---

## 🌐 Portal URLs

| Portal | URL | Purpose |
|--------|-----|---------|
| **Web Dashboard** | http://localhost:3000 | Operations, Orders, Reports |
| **Superadmin Portal** | http://localhost:3001 | System Admin, Clients, Feature Flags |
| **API** | http://localhost:4000 | REST API endpoints |
| **Superadmin API** | http://localhost:4001 | Superadmin endpoints |

---

## 🔐 Login Credentials

### Primary Test Account (Full Access)
```
Email:    owner@bundukhan.pk
Password: password123
PIN:      1234
Role:     Owner/Superadmin
Access:   All features, all outlets
```

### Manager Accounts
```
Manager 1
Email:    manager1@bundukhan.pk
Password: password123
PIN:      5678
Role:     Manager
Access:   Operations, Limited Admin

Manager 2
Email:    manager2@bundukhan.pk
Password: password123
PIN:      9012
Role:     Manager
Access:   Operations, Limited Admin
```

### Staff Accounts
```
Kitchen Staff 1
Email:    staff1@bundukhan.pk
Password: password123
PIN:      3456
Role:     Kitchen
Access:   Kitchen tickets, Orders

Kitchen Staff 2
Email:    staff2@bundukhan.pk
Password: password123
PIN:      7890
Role:     Kitchen
Access:   Kitchen tickets, Orders

Cashier
Email:    cashier@bundukhan.pk
Password: password123
PIN:      1111
Role:     Cashier
Access:   Payments, Sales

Waiter
Email:    waiter@bundukhan.pk
Password: password123
PIN:      2222
Role:     Waiter
Access:   Order Entry, Service
```

---

## 🏢 Outlets & License Keys

### Bundu Khan Brand
| Outlet | Code | City | License Key |
|--------|------|------|-------------|
| Gulberg | LHR-GUL-01 | Lahore | BK-GUL-2026-TEST-001 |
| Johar Town | LHR-JOH-02 | Lahore | BK-JOH-2026-TEST-002 |
| Defence | LHR-DEF-03 | Lahore | BK-DEF-2026-TEST-003 |

### KFC Brand
| Outlet | Code | City | License Key |
|--------|------|------|-------------|
| Main Branch | ISB-KFC-01 | Islamabad | KFC-ISB-2026-TEST-001 |
| Mall Branch | ISB-KFC-02 | Islamabad | KFC-ML-2026-TEST-002 |

### Chai Wala Brand
| Outlet | Code | City | License Key |
|--------|------|------|-------------|
| Main | KHI-CW-01 | Karachi | CW-KHI-2026-TEST-001 |

---

## 🗂️ Test Data Summary

- **Total Brands:** 3
- **Total Outlets:** 6
- **Total License Keys:** 6 (1 per outlet)
- **Total Users:** 7
- **User Roles:** 5 (Owner, Manager, Kitchen, Cashier, Waiter)
- **Tenant ID:** `33e73dab-1a1a-4b87-a68b-2d5d32e96805`

---

## 📊 Key Test Scenarios

### Scenario 1: Check Reports Working
1. Login: http://localhost:3000 as `owner@bundukhan.pk`
2. Go to: Reports section
3. Execute any report
4. **Verify:** Shows real data (columns with actual values)

### Scenario 2: Switch Outlets
1. In Reports, select "Bundu Khan - Gulberg"
2. Generate report → Note the numbers
3. Switch to "Bundu Khan - Johar Town"
4. **Verify:** Numbers are different (data isolated per outlet)

### Scenario 3: Test Role Restrictions
1. Logout and login as `manager1@bundukhan.pk`
2. Try to access Settings → Admin features
3. **Verify:** Manager sees limited options vs Owner

### Scenario 4: Enable Feature Flag
1. Go to: http://localhost:3001 (Superadmin) as `owner@bundukhan.pk`
2. Find: Feature Flags
3. Toggle: `fbr_compliance` = ON
4. Go back to Dashboard and check Reports
5. **Verify:** Compliance reports now available

---

## 🚀 Quick Actions

| Action | Where | How |
|--------|-------|-----|
| **View all outlets** | Dashboard | Outlet dropdown (top navigation) |
| **View all users** | Dashboard → Settings | Users menu item |
| **View all license keys** | Superadmin → Licensing | Licensing section |
| **Generate report** | Dashboard → Reports | Select report, click Execute |
| **Enable compliance** | Superadmin → Features | Toggle `fbr_compliance` |
| **Check audit log** | Dashboard → Compliance | Audit Log section |

---

## ✅ Quick Verification Checklist

- [ ] Can login to http://localhost:3000 ✓
- [ ] Can login to http://localhost:3001 ✓
- [ ] See 6 outlets in system ✓
- [ ] Reports show data in table ✓
- [ ] Can switch outlets ✓
- [ ] Can switch between user accounts ✓
- [ ] Manager account has limited access ✓
- [ ] No console errors (F12) ✓

---

## 🔧 Database Connection (for direct queries)

```
Host:     localhost (or your container name)
Port:     5432
Database: dine_os
User:     postgres (or app_user)
Password: password123
```

**Quick Query Examples:**
```sql
-- List all outlets
SELECT name, code, timezone FROM outlets;

-- List test users
SELECT email, full_name FROM users WHERE email LIKE '%@bundukhan.pk%';

-- Count data per outlet
SELECT outlet_id, COUNT(*) FROM orders GROUP BY outlet_id;

-- Check feature flags
SELECT key, display_name, default_enabled FROM feature_flags;
```

---

## 🐛 Quick Troubleshooting

| Problem | Solution |
|---------|----------|
| Can't login | Check email spelling, use `password123` for web |
| Reports blank | Wait 5 seconds, refresh page |
| Port in use | Different service using same port - check which |
| API error | Check terminal where API is running for error logs |
| No outlets visible | Verify test data loaded - run SQL: `SELECT COUNT(*) FROM outlets;` |

---

## 📁 Important Files

| File | Purpose |
|------|---------|
| `seed_test_data_comprehensive.sql` | Create test data |
| `TEST_GUIDE_COMPREHENSIVE.md` | Detailed testing guide |
| `QUICK_START_TESTING.md` | Quick start instructions |
| `CREDENTIALS.md` | This file |

---

**Last Updated:** 2024
**Created For:** Dine-OS Testing
