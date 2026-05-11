/// OwnerOverviewScreen — Multi-branch status grid with online/offline indicator,
/// today's revenue per branch, and aggregate KPI strip.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/services/api_service.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/utils/currency.dart';

final _branchesProvider = FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  final user = ref.watch(authProvider).valueOrNull;
  if (user == null) return [];
  return ApiService(token: user.token).getBranches();
});

class OwnerOverviewScreen extends ConsumerWidget {
  const OwnerOverviewScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final branchesAsync = ref.watch(_branchesProvider);
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('All Branches'),
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: () => ref.invalidate(_branchesProvider)),
        ],
      ),
      body: branchesAsync.when(
        data: (branches) {
          final totalRevenue = branches.fold<double>(0, (s, b) => s + ((b['today_revenue'] as num?)?.toDouble() ?? 0));
          final onlineCount = branches.where((b) => b['is_online'] == true).length;
          final activeOrders = branches.fold<int>(0, (s, b) => s + ((b['active_orders'] as num?)?.toInt() ?? 0));

          return RefreshIndicator(
            onRefresh: () async => ref.invalidate(_branchesProvider),
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                // Aggregate strip
                Row(
                  children: [
                    _AggCard(label: 'Branches', value: '${branches.length}', icon: Icons.business, color: const Color(0xFF0EA5E9)),
                    const SizedBox(width: 10),
                    _AggCard(label: 'Online', value: '$onlineCount', icon: Icons.cloud_done, color: const Color(0xFF22C55E)),
                    const SizedBox(width: 10),
                    _AggCard(label: 'Active Orders', value: '$activeOrders', icon: Icons.receipt, color: const Color(0xFFF59E0B)),
                    const SizedBox(width: 10),
                    _AggCard(label: 'Revenue', value: fmtPkr(totalRevenue), icon: Icons.payments, color: const Color(0xFFC49A2A)),
                  ],
                ),
                const SizedBox(height: 20),
                Text('Branch Status', style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                const SizedBox(height: 10),
                ...branches.map((b) => _BranchCard(branch: b)),
              ],
            ),
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text('Error: $e')),
      ),
    );
  }
}

class _AggCard extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  final Color color;
  const _AggCard({required this.label, required this.value, required this.icon, required this.color});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: theme.colorScheme.surface,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: theme.colorScheme.outline.withOpacity(0.3)),
        ),
        child: Column(
          children: [
            Icon(icon, size: 20, color: color),
            const SizedBox(height: 6),
            Text(value, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: color, fontFeatures: const [FontFeature.tabularFigures()])),
            const SizedBox(height: 2),
            Text(label.toUpperCase(), style: TextStyle(fontSize: 9, fontWeight: FontWeight.w800, color: theme.colorScheme.onSurfaceVariant)),
          ],
        ),
      ),
    );
  }
}

class _BranchCard extends StatelessWidget {
  final Map<String, dynamic> branch;
  const _BranchCard({required this.branch});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isOnline = branch['is_online'] == true;
    final rev = (branch['today_revenue'] as num?)?.toDouble() ?? 0;
    final active = (branch['active_orders'] as num?)?.toInt() ?? 0;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(
          children: [
            Container(
              width: 10,
              height: 10,
              decoration: BoxDecoration(color: isOnline ? const Color(0xFF22C55E) : const Color(0xFFDC3545), borderRadius: BorderRadius.circular(5)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(branch['name'] as String? ?? 'Unnamed', style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                  const SizedBox(height: 2),
                  Text('$active active orders · ${isOnline ? 'Online' : 'Offline'}', style: TextStyle(fontSize: 12, color: theme.colorScheme.onSurfaceVariant)),
                ],
              ),
            ),
            Text(fmtPkr(rev), style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Color(0xFFC49A2A))),
          ],
        ),
      ),
    );
  }
}
