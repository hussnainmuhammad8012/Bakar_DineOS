/// OwnerSettingsScreen — Tenant-wide settings, branches, billing, and logout.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/providers/auth_provider.dart';

class OwnerSettingsScreen extends ConsumerWidget {
  const OwnerSettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('Settings')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _SectionTitle('Business', theme),
          _SettingsTile(icon: Icons.business_outlined, label: 'Branches', onTap: () {}),
          _SettingsTile(icon: Icons.group_outlined, label: 'Roles & Access', onTap: () {}),
          _SettingsTile(icon: Icons.receipt_long_outlined, label: 'Billing & Subscription', onTap: () {}),
          const SizedBox(height: 16),
          _SectionTitle('Integrations', theme),
          _SettingsTile(icon: Icons.sync_alt_outlined, label: 'Aggregator Platforms', onTap: () {}),
          _SettingsTile(icon: Icons.account_balance_outlined, label: 'FBR / Tax Settings', onTap: () {}),
          _SettingsTile(icon: Icons.notifications_outlined, label: 'Push Notifications', onTap: () {}),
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
