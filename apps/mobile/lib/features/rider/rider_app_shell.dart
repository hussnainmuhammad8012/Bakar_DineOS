/// RiderAppShell — Phone-portrait bottom navigation for delivery staff.
/// Screens: My Deliveries, Earnings, Profile.
library;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'rider_deliveries_screen.dart';
import 'rider_earnings_screen.dart';
import 'rider_profile_screen.dart';

class RiderAppShell extends StatefulWidget {
  const RiderAppShell({super.key});

  @override
  State<RiderAppShell> createState() => _RiderAppShellState();
}

class _RiderAppShellState extends State<RiderAppShell> {
  int _index = 0;

  final _screens = const [
    RiderDeliveriesScreen(),
    RiderEarningsScreen(),
    RiderProfileScreen(),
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
        items: const [
          BottomNavigationBarItem(icon: Icon(Icons.delivery_dining_outlined), activeIcon: Icon(Icons.delivery_dining), label: 'Deliveries'),
          BottomNavigationBarItem(icon: Icon(Icons.account_balance_wallet_outlined), activeIcon: Icon(Icons.account_balance_wallet), label: 'Earnings'),
          BottomNavigationBarItem(icon: Icon(Icons.person_outline), activeIcon: Icon(Icons.person), label: 'Profile'),
        ],
      ),
    );
  }
}

