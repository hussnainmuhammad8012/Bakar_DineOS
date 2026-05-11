/// WaiterAppShell — Tablet-landscape shell with permanent rail navigation.
/// Screens: Floor Map, Active Orders, Kitchen Monitor, Settings.
library;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'waiter_floor_screen.dart';
import 'waiter_orders_screen.dart';
import 'waiter_kitchen_screen.dart';

class WaiterAppShell extends StatefulWidget {
  const WaiterAppShell({super.key});

  @override
  State<WaiterAppShell> createState() => _WaiterAppShellState();
}

class _WaiterAppShellState extends State<WaiterAppShell> {
  int _index = 0;

  final _screens = const [
    WaiterFloorScreen(),
    WaiterOrdersScreen(),
    WaiterKitchenScreen(),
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
    final theme = Theme.of(context);
    return Scaffold(
      body: Row(
        children: [
          NavigationRail(
            extended: true,
            minExtendedWidth: 160,
            backgroundColor: theme.colorScheme.surface,
            selectedIndex: _index,
            onDestinationSelected: (i) => setState(() => _index = i),
            labelType: NavigationRailLabelType.none,
            destinations: const [
              NavigationRailDestination(icon: Icon(Icons.table_restaurant_outlined), selectedIcon: Icon(Icons.table_restaurant), label: Text('Floor')),
              NavigationRailDestination(icon: Icon(Icons.receipt_long_outlined), selectedIcon: Icon(Icons.receipt_long), label: Text('Orders')),
              NavigationRailDestination(icon: Icon(Icons.kitchen_outlined), selectedIcon: Icon(Icons.kitchen), label: Text('Kitchen')),
            ],
          ),
          const VerticalDivider(thickness: 1, width: 1),
          Expanded(child: _screens[_index]),
        ],
      ),
    );
  }
}
