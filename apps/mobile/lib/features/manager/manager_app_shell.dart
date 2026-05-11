/// ManagerAppShell — Phone-portrait bottom nav for Branch Manager.
/// Dashboard, Active Orders, Approvals, Staff, Settings.
library;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'manager_dashboard_screen.dart';
import 'manager_approvals_screen.dart';
import 'manager_active_orders_screen.dart';
import 'manager_staff_screen.dart';
import 'manager_settings_screen.dart';

class ManagerAppShell extends StatefulWidget {
  const ManagerAppShell({super.key});

  @override
  State<ManagerAppShell> createState() => _ManagerAppShellState();
}

class _ManagerAppShellState extends State<ManagerAppShell> {
  int _index = 0;

  final _screens = const [
    ManagerDashboardScreen(),
    ManagerActiveOrdersScreen(),
    ManagerApprovalsScreen(),
    ManagerStaffScreen(),
    ManagerSettingsScreen(),
  ];

  @override
  void initState() {
    super.initState();
    SystemChrome.setPreferredOrientations([
      DeviceOrientation.portraitUp,
      DeviceOrientation.portraitDown,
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
    return Scaffold(
      body: IndexedStack(index: _index, children: _screens),
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _index,
        onTap: (i) => setState(() => _index = i),
        type: BottomNavigationBarType.fixed,
        items: const [
          BottomNavigationBarItem(icon: Icon(Icons.dashboard_outlined), activeIcon: Icon(Icons.dashboard), label: 'Home'),
          BottomNavigationBarItem(icon: Icon(Icons.receipt_long_outlined), activeIcon: Icon(Icons.receipt_long), label: 'Orders'),
          BottomNavigationBarItem(icon: Icon(Icons.approval_outlined), activeIcon: Icon(Icons.approval), label: 'Approvals'),
          BottomNavigationBarItem(icon: Icon(Icons.people_outline), activeIcon: Icon(Icons.people), label: 'Staff'),
          BottomNavigationBarItem(icon: Icon(Icons.settings_outlined), activeIcon: Icon(Icons.settings), label: 'More'),
        ],
      ),
    );
  }
}

