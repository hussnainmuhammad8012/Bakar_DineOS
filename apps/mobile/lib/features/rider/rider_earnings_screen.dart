/// RiderEarningsScreen — Daily/weekly earnings summary with COD stats.
library;
import 'package:flutter/material.dart';

class RiderEarningsScreen extends StatelessWidget {
  const RiderEarningsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;

    return Scaffold(
      appBar: AppBar(title: const Text('Earnings')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _EarningsCard(
              label: 'Today',
              deliveries: 12,
              cashCollected: 8450.0,
              earnings: 1200.0,
              theme: theme,
            ),
            const SizedBox(height: 12),
            _EarningsCard(
              label: 'This Week',
              deliveries: 68,
              cashCollected: 48200.0,
              earnings: 6800.0,
              theme: theme,
            ),
            const SizedBox(height: 24),
            Text('Recent Trips', style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
            const SizedBox(height: 12),
            _TripTile(time: '11:30 AM', address: 'Gulshan-e-Iqbal, Karachi', amount: 750, status: 'completed', theme: theme),
            _TripTile(time: '10:15 AM', address: 'Clifton Block 5, Karachi', amount: 1200, status: 'completed', theme: theme),
            _TripTile(time: '09:00 AM', address: 'Saddar, Karachi', amount: 450, status: 'completed', theme: theme),
          ],
        ),
      ),
    );
  }
}

class _EarningsCard extends StatelessWidget {
  final String label;
  final int deliveries;
  final double cashCollected;
  final double earnings;
  final ThemeData theme;

  const _EarningsCard({
    required this.label,
    required this.deliveries,
    required this.cashCollected,
    required this.earnings,
    required this.theme,
  });

  @override
  Widget build(BuildContext context) {
    final cs = theme.colorScheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700, color: cs.primary)),
            const SizedBox(height: 12),
            Row(
              children: [
                _StatBox(label: 'Deliveries', value: '$deliveries', theme: theme),
                const SizedBox(width: 12),
                _StatBox(label: 'Cash Collected', value: 'PKR ${cashCollected.toStringAsFixed(0)}', theme: theme),
                const SizedBox(width: 12),
                _StatBox(label: 'Earnings', value: 'PKR ${earnings.toStringAsFixed(0)}', theme: theme, isHighlight: true),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _StatBox extends StatelessWidget {
  final String label;
  final String value;
  final ThemeData theme;
  final bool isHighlight;

  const _StatBox({required this.label, required this.value, required this.theme, this.isHighlight = false});

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: isHighlight ? theme.colorScheme.primary.withOpacity(0.08) : theme.colorScheme.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(8),
        ),
        child: Column(
          children: [
            Text(value, style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w700, color: isHighlight ? theme.colorScheme.primary : null)),
            const SizedBox(height: 4),
            Text(label, style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.textSecondary)),
          ],
        ),
      ),
    );
  }
}

class _TripTile extends StatelessWidget {
  final String time;
  final String address;
  final double amount;
  final String status;
  final ThemeData theme;

  const _TripTile({required this.time, required this.address, required this.amount, required this.status, required this.theme});

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        leading: CircleAvatar(
          backgroundColor: theme.colorScheme.primary.withOpacity(0.1),
          child: Icon(Icons.motorcycle, color: theme.colorScheme.primary),
        ),
        title: Text(address, maxLines: 1, overflow: TextOverflow.ellipsis),
        subtitle: Text(time),
        trailing: Text(
          'PKR ${amount.toStringAsFixed(0)}',
          style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w700, color: theme.colorScheme.primary),
        ),
      ),
    );
  }
}
