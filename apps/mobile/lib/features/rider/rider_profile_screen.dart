/// RiderProfileScreen — Profile, stats, vehicle info, and logout.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/providers/auth_provider.dart';

class RiderProfileScreen extends ConsumerWidget {
  const RiderProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authProvider);
    final theme = Theme.of(context);
    final user = auth.valueOrNull;

    return Scaffold(
      appBar: AppBar(title: const Text('Profile')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Center(
            child: Column(
              children: [
                CircleAvatar(
                  radius: 48,
                  backgroundColor: theme.colorScheme.primary.withOpacity(0.1),
                  child: Icon(Icons.person, size: 48, color: theme.colorScheme.primary),
                ),
                const SizedBox(height: 12),
                Text(
                  user?.fullName ?? 'Rider',
                  style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 4),
                Text(
                  user?.email ?? '',
                  style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.textSecondary),
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),
          _SectionTitle('Performance', theme),
          const SizedBox(height: 8),
          _PerformanceGrid(theme: theme),
          const SizedBox(height: 24),
          _SectionTitle('Vehicle Info', theme),
          const SizedBox(height: 8),
          const _InfoTile(icon: Icons.motorcycle_outlined, label: 'Vehicle', value: 'Honda CD 70 — ABC-123'),
          const _InfoTile(icon: Icons.phone_outlined, label: 'Emergency Contact', value: '0300-1234567'),
          const SizedBox(height: 24),
          _SectionTitle('Account', theme),
          const SizedBox(height: 8),
          ListTile(
            leading: const Icon(Icons.logout, color: Colors.red),
            title: const Text('Log Out', style: TextStyle(color: Colors.red, fontWeight: FontWeight.w600)),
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
    return Text(text, style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700));
  }
}

class _PerformanceGrid extends StatelessWidget {
  final ThemeData theme;
  const _PerformanceGrid({required this.theme});

  @override
  Widget build(BuildContext context) {
    final stats = [
      _Stat(label: 'Rating', value: '4.8'),
      _Stat(label: 'Total Trips', value: '1,240'),
      _Stat(label: 'On-time %', value: '96%'),
      _Stat(label: 'Member Since', value: 'Jan 2024'),
    ];

    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: 10,
      crossAxisSpacing: 10,
      childAspectRatio: 1.6,
      children: stats.map((s) => _StatCard(stat: s, theme: theme)).toList(),
    );
  }
}

class _Stat {
  final String label;
  final String value;
  _Stat({required this.label, required this.value});
}

class _StatCard extends StatelessWidget {
  final _Stat stat;
  final ThemeData theme;
  const _StatCard({required this.stat, required this.theme});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: theme.dividerTheme.color ?? theme.colorScheme.outline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(stat.value, style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800, color: theme.colorScheme.primary)),
          const SizedBox(height: 4),
          Text(stat.label, style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.textSecondary)),
        ],
      ),
    );
  }
}

class _InfoTile extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;

  const _InfoTile({required this.icon, required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        leading: Icon(icon, color: theme.colorScheme.primary),
        title: Text(label, style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.textSecondary)),
        subtitle: Text(value, style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
      ),
    );
  }
}
