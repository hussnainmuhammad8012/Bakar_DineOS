/// ManagerLowStockScreen — Inventory items under reorder level.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/services/api_service.dart';

final _lowStockProvider = FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  final user = ref.read(authProvider).valueOrNull;
  if (user == null) return [];
  final items = await ApiService(token: user.token).getInventoryItems(outletId: user.outletId);
  return items.where((item) {
    final current = (item['current_stock'] ?? 0) as num;
    final reorder = (item['reorder_point'] ?? 0) as num;
    return current <= reorder && reorder > 0;
  }).toList();
});

class ManagerLowStockScreen extends ConsumerWidget {
  const ManagerLowStockScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final lowStockAsync = ref.watch(_lowStockProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Low Stock'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: () => ref.invalidate(_lowStockProvider),
          ),
        ],
      ),
      body: lowStockAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, _) => Center(child: Text('Error: $err')),
        data: (lowStock) {
          if (lowStock.isEmpty) {
            return const Center(child: Text('No low stock items.'));
          }
          return ListView.builder(
            padding: const EdgeInsets.all(12),
            itemCount: lowStock.length,
            itemBuilder: (_, i) {
              final item = lowStock[i];
              final current = (item['current_stock'] ?? 0).toDouble();
              final reorder = (item['reorder_point'] ?? 1).toDouble();
              final unit = item['stocking_unit'] ?? item['base_unit'] ?? '';
              final pct = reorder > 0 ? (current / reorder).clamp(0.0, 1.0) : 0.0;
              return Card(
                child: ListTile(
                  leading: const Icon(Icons.warning_amber, color: Color(0xFFF59E0B)),
                  title: Text(
                    item['display_name'] ?? item['name'] ?? 'Unknown',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text('Current: $current $unit | Reorder at: $reorder $unit'),
                  trailing: SizedBox(
                    width: 48,
                    height: 48,
                    child: CircularProgressIndicator(
                      value: pct,
                      backgroundColor: Colors.grey[200],
                      valueColor: AlwaysStoppedAnimation<Color>(
                        pct < 0.3 ? const Color(0xFFEF4444) : const Color(0xFFF59E0B),
                      ),
                    ),
                  ),
                ),
              );
            },
          );
        },
      ),
    );
  }
}
