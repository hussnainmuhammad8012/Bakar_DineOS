/// KitchenAppShell — Tablet-landscape, high-contrast KDS theme.
/// Permanent rail with station queue, history, and 86 management.
library;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../core/theme/app_theme.dart';
import 'kitchen_queue_screen.dart';
import 'kitchen_history_screen.dart';
import 'kitchen_86_screen.dart';

class KitchenAppShell extends StatefulWidget {
  const KitchenAppShell({super.key});

  @override
  State<KitchenAppShell> createState() => _KitchenAppShellState();
}

class _KitchenAppShellState extends State<KitchenAppShell> {
  int _index = 0;

  final _screens = const [
    KitchenQueueScreen(),
    KitchenHistoryScreen(),
    KitchenEightySixScreen(),
  ];

  @override
  void initState() {
    super.initState();
    SystemChrome.setPreferredOrientations([
      DeviceOrientation.landscapeLeft,
      DeviceOrientation.landscapeRight,
    ]);
  }

  @override
  void dispose() {
    SystemChrome.setPreferredOrientations([
      DeviceOrientation.portraitUp,
      DeviceOrientation.portraitDown,
      DeviceOrientation.landscapeLeft,
      DeviceOrientation.landscapeRight,
    ]);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Theme(
      data: AppTheme.kds,
      child: Scaffold(
        body: Row(
          children: [
            NavigationRail(
              extended: true,
              minExtendedWidth: 160,
              backgroundColor: Colors.black,
              selectedIndex: _index,
              onDestinationSelected: (i) => setState(() => _index = i),
              selectedIconTheme: const IconThemeData(color: Color(0xFF22C55E)),
              unselectedIconTheme: const IconThemeData(color: Colors.white54),
              selectedLabelTextStyle: const TextStyle(color: Color(0xFF22C55E), fontWeight: FontWeight.w700),
              unselectedLabelTextStyle: const TextStyle(color: Colors.white54, fontWeight: FontWeight.w600),
              destinations: const [
                NavigationRailDestination(icon: Icon(Icons.timer_outlined), selectedIcon: Icon(Icons.timer), label: Text('Queue')),
                NavigationRailDestination(icon: Icon(Icons.history_outlined), selectedIcon: Icon(Icons.history), label: Text('History')),
                NavigationRailDestination(icon: Icon(Icons.block_outlined), selectedIcon: Icon(Icons.block), label: Text('Item 86')),
              ],
            ),
            const VerticalDivider(thickness: 1, width: 1, color: Colors.white12),
            Expanded(child: _screens[_index]),
          ],
        ),
      ),
    );
  }
}

