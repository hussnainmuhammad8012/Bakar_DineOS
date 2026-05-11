# DineOS Unified Mobile App

Flutter 3.x multi-role application for the DineOS restaurant management ecosystem.

## Target Roles & Devices

| Role | Device | Orientation | Entry Point |
|------|--------|-------------|-------------|
| Waiter / Counter Staff | Android Tablet (8"–10") | Landscape | `WaiterAppShell` |
| Rider / Delivery Staff | Android Phone | Portrait | `RiderAppShell` |
| Branch Manager | Android Phone | Portrait | `ManagerAppShell` |
| Owner / Super Admin | Android Phone / Tablet | Responsive | `OwnerAppShell` |
| Kitchen Staff / KDS | Android Tablet (10", wall-mount) | Landscape | `KitchenAppShell` |

## Architecture

- **State Management:** `flutter_riverpod`
- **Networking:** `dio` + `socket_io_client` for real-time
- **Offline:** `drift` (SQLite) + `hive` for cart and pending actions
- **Auth:** JWT via `flutter_secure_storage`, biometric via `local_auth`
- **Printing:** Bluetooth thermal via `flutter_blue_plus`
- **Theming:** `google_fonts` (Inter) with light/dark/KDS variants

## Build

```bash
cd apps/mobile
flutter pub get
flutter build apk --release
```

## Environment

Set `API_BASE` and `WS_BASE` at build time:

```bash
flutter build apk --dart-define=API_BASE=https://api.dineos.dev/v1 --dart-define=WS_BASE=wss://api.dineos.dev
```
