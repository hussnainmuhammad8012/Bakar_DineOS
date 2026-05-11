/// DineOS Unified Mobile App
/// --------------------------
/// Multi-role Flutter application serving:
///   - Waiter / Counter Staff  (tablet, landscape)
///   - Rider / Delivery Staff  (phone, portrait)
///   - Branch Manager        (phone, portrait)
///   - Owner / Super Admin   (phone/tablet, responsive)
///   - Kitchen Staff / KDS   (tablet, landscape)
///
/// Role detection → dynamic shell → real-time WebSocket sync.
library;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'core/theme/app_theme.dart';
import 'core/providers/auth_provider.dart';
import 'features/auth/login_screen.dart';
import 'features/waiter/waiter_app_shell.dart';
import 'features/rider/rider_app_shell.dart';
import 'features/manager/manager_app_shell.dart';
import 'features/owner/owner_app_shell.dart';
import 'features/kitchen/kitchen_app_shell.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
    DeviceOrientation.landscapeLeft,
    DeviceOrientation.landscapeRight,
  ]);
  runApp(const ProviderScope(child: DineOSMobileApp()));
}

class DineOSMobileApp extends ConsumerWidget {
  const DineOSMobileApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authState = ref.watch(authProvider);

    return MaterialApp(
      title: 'Dine-OS',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light,
      darkTheme: AppTheme.dark,
      themeMode: ThemeMode.system,
      home: authState.when(
        data: (user) {
          if (user == null) return const LoginScreen();
          return _roleShell(user.roleKeys);
        },
        loading: () => const _SplashScreen(),
        error: (_, __) => const LoginScreen(),
      ),
    );
  }

  Widget _roleShell(List<String> roleKeys) {
    // Priority: owner > manager > waiter > rider > kitchen
    if (roleKeys.contains('owner') || roleKeys.contains('admin')) {
      return const OwnerAppShell();
    }
    if (roleKeys.contains('outlet_manager') || roleKeys.contains('manager')) {
      return const ManagerAppShell();
    }
    if (roleKeys.contains('waiter') || roleKeys.contains('counter_staff')) {
      return const WaiterAppShell();
    }
    if (roleKeys.contains('rider') || roleKeys.contains('delivery_staff')) {
      return const RiderAppShell();
    }
    if (roleKeys.contains('kitchen') || roleKeys.contains('kitchen_staff')) {
      return const KitchenAppShell();
    }
    // Fallback
    return const LoginScreen();
  }
}

class _SplashScreen extends StatelessWidget {
  const _SplashScreen();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Theme.of(context).colorScheme.surface,
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 80,
              height: 80,
              decoration: BoxDecoration(
                color: const Color(0xFFFF6B35),
                borderRadius: BorderRadius.circular(20),
              ),
              child: const Center(
                child: Text(
                  'D',
                  style: TextStyle(fontSize: 40, fontWeight: FontWeight.w900, color: Colors.black),
                ),
              ),
            ),
            const SizedBox(height: 20),
            const Text('Dine-OS', style: TextStyle(fontSize: 28, fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            const SizedBox(
              width: 160,
              child: LinearProgressIndicator(minHeight: 3, borderRadius: BorderRadius.all(Radius.circular(2))),
            ),
          ],
        ),
      ),
    );
  }
}
