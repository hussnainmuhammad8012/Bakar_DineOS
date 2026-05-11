/// ManagerSettingsScreen — Outlet settings, shift management, and logout.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/providers/auth_provider.dart';

class ManagerSettingsScreen extends ConsumerWidget {
  const ManagerSettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('Settings')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _SectionTitle('Outlet', theme),
          _SettingsTile(icon: Icons.store_outlined, label: 'Outlet Info', onTap: () {}),
          _SettingsTile(icon: Icons.access_time_outlined, label: 'Business Hours', onTap: () {}),
          _SettingsTile(icon: Icons.local_offer_outlined, label: 'Promotions', onTap: () {}),
          const SizedBox(height: 16),
          _SectionTitle('Operations', theme),
          _SettingsTile(icon: Icons.point_of_sale_outlined, label: 'Register Management', onTap: () {}),
          _SettingsTile(icon: Icons.inventory_2_outlined, label: 'Stock Alerts', onTap: () {}),
          _SettingsTile(icon: Icons.print_outlined, label: 'Printer Settings', onTap: () {}),
          const SizedBox(height: 16),
          _SectionTitle('Account', theme),
          _SettingsTile(
            icon: Icons.logout,
            label: 'Log Out',
            iconColor: Colors.red,
            textColor: Colors.red,
            onTap: () => ref.read(authProvider.notifier).logout(),
          ),
        ],
      ),
    );
  }
}

class _SectionTitle extends StatelessWidget {
  final String text;
  final ThemeData theme;
  const _SectionTitle(this.text, this.theme);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Text(text, style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
    );
  }
}

class _SettingsTile extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final Color? iconColor;
  final Color? textColor;

  const _SettingsTile({
    required this.icon,
    required this.label,
    required this.onTap,
    this.iconColor,
    this.textColor,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        leading: Icon(icon, color: iconColor ?? theme.colorScheme.primary),
        title: Text(label, style: TextStyle(color: textColor, fontWeight: FontWeight.w600)),
        trailing: const Icon(Icons.chevron_right),
        onTap: onTap,
      ),
    );
  }
}
