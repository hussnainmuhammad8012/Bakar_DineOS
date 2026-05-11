/// ManagerDashboardScreen — KPI cards, active orders count, staff on shift,
/// FBR pending, quick-action FAB for EOD trigger.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/models/kpi_model.dart';
import '../../core/services/api_service.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/utils/currency.dart';

final _managerKpiProvider = FutureProvider.autoDispose<KpiModel>((ref) async {
  final user = ref.watch(authProvider).valueOrNull;
  if (user == null) throw Exception('Not authenticated');
  return ApiService(token: user.token).getKpis(outletId: user.outletId);
});

class ManagerDashboardScreen extends ConsumerWidget {
  const ManagerDashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final kpiAsync = ref.watch(_managerKpiProvider);
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('Manager Dashboard')),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _showEodDialog(context, ref),
        icon: const Icon(Icons.nightlight_round),
        label: const Text('Trigger EOD'),
      ),
      body: kpiAsync.when(
        data: (k) => RefreshIndicator(
          onRefresh: () async => ref.invalidate(_managerKpiProvider),
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Text('Today at a glance', style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700, color: theme.colorScheme.onSurfaceVariant)),
              const SizedBox(height: 12),
              _KpiGrid(kpis: k),
              const SizedBox(height: 24),
              _AlertTile(
                icon: Icons.warning_amber_rounded,
                color: k.voidCount > 0 ? const Color(0xFFDC3545) : const Color(0xFF22C55E),
                title: '${k.voidCount} voids today',
                subtitle: fmtPkr(k.voidAmount),
              ),
              _AlertTile(
                icon: Icons.account_balance_wallet,
                color: k.cashVariance != 0 ? const Color(0xFFF59E0B) : const Color(0xFF22C55E),
                title: 'Cash Variance',
                subtitle: fmtPkr(k.cashVariance),
              ),
              _AlertTile(
                icon: Icons.receipt_long,
                color: k.fbrPending > 0 ? const Color(0xFFF59E0B) : const Color(0xFF22C55E),
                title: 'FBR Pending',
                subtitle: '${k.fbrPending} invoices',
              ),
              _AlertTile(
                icon: Icons.inventory_2,
                color: k.lowStockCount > 0 ? const Color(0xFFDC3545) : const Color(0xFF22C55E),
                title: 'Low Stock Items',
                subtitle: '${k.lowStockCount} items below reorder',
              ),
            ],
          ),
        ),
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text('Error: $e')),
      ),
    );
  }

  void _showEodDialog(BuildContext context, WidgetRef ref) {
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        title: const Text('End of Day'),
        content: const Text('This will close the current business day. All shifts must be closed first. Continue?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          FilledButton(
            onPressed: () async {
              Navigator.pop(context);
              final user = ref.read(authProvider).valueOrNull;
              if (user?.outletId != null) {
                await ApiService(token: user!.token).triggerEod(user.outletId!);
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('EOD triggered')));
                }
              }
            },
            child: const Text('Trigger EOD'),
          ),
        ],
      ),
    );
  }
}

class _KpiGrid extends StatelessWidget {
  final KpiModel kpis;
  const _KpiGrid({required this.kpis});

  @override
  Widget build(BuildContext context) {
    final items = [
      _KpiItem(label: 'Revenue', value: fmtPkr(kpis.todayRevenue), icon: Icons.payments, color: const Color(0xFFC49A2A)),
      _KpiItem(label: 'Orders', value: '${kpis.orderCount}', icon: Icons.receipt, color: const Color(0xFF22C55E)),
      _KpiItem(label: 'Avg Ticket', value: fmtPkr(kpis.avgTicket), icon: Icons.confirmation_number, color: const Color(0xFF0EA5E9)),
      _KpiItem(label: 'Active', value: '${kpis.activeOrders}', icon: Icons.hourglass_top, color: const Color(0xFFF59E0B)),
      _KpiItem(label: 'Staff', value: '${kpis.staffOnShift}', icon: Icons.people, color: const Color(0xFF0EA5E9)),
      _KpiItem(label: 'FBR', value: '${kpis.fbrPending}', icon: Icons.receipt_long, color: kpis.fbrPending > 0 ? const Color(0xFFF59E0B) : const Color(0xFF22C55E)),
    ];

    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        mainAxisSpacing: 10,
        crossAxisSpacing: 10,
        childAspectRatio: 1.6,
      ),
      itemCount: items.length,
      itemBuilder: (ctx, i) => _KpiCard(item: items[i]),
    );
  }
}

class _KpiItem {
  final String label;
  final String value;
  final IconData icon;
  final Color color;
  _KpiItem({required this.label, required this.value, required this.icon, required this.color});
}

class _KpiCard extends StatelessWidget {
  final _KpiItem item;
  const _KpiCard({required this.item});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: theme.colorScheme.outline.withOpacity(0.3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(item.icon, size: 16, color: item.color),
              const SizedBox(width: 6),
              Text(item.label.toUpperCase(), style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: theme.colorScheme.onSurfaceVariant)),
            ],
          ),
          const Spacer(),
          Text(item.value, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: item.color, fontFeatures: const [FontFeature.tabularFigures()])),
        ],
      ),
    );
  }
}

class _AlertTile extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String title;
  final String subtitle;
  const _AlertTile({required this.icon, required this.color, required this.title, required this.subtitle});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: color.withOpacity(0.2)),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(color: color.withOpacity(0.1), borderRadius: BorderRadius.circular(8)),
            child: Icon(icon, color: color, size: 20),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                Text(subtitle, style: TextStyle(fontSize: 12, color: theme.colorScheme.onSurfaceVariant)),
              ],
            ),
          ),
          Icon(Icons.chevron_right, color: theme.colorScheme.onSurfaceVariant),
        ],
      ),
    );
  }
}
