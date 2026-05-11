/// WaiterKitchenScreen — Real-time per-item kitchen status monitor.
/// Shows Pending / Preparing / Ready / Served per order item.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/models/order_model.dart';
import '../../core/services/api_service.dart';
import '../../core/providers/auth_provider.dart';

final _kitchenOrdersProvider = FutureProvider.autoDispose<List<OrderModel>>((ref) async {
  final user = ref.read(authProvider).valueOrNull;
  if (user == null) return [];
  final api = ApiService(token: user.token);
  final orders = await api.getActiveOrders(outletId: user.outletId);
  return orders.where((o) => o.status == 'open' || o.status == 'pending' || o.status == 'preparing' || o.status == 'ready').toList();
});

class WaiterKitchenScreen extends ConsumerWidget {
  const WaiterKitchenScreen({super.key});

  Color _itemStatusColor(String? status, BuildContext ctx) {
    final cs = Theme.of(ctx).colorScheme;
    switch (status) {
      case 'pending': return const Color(0xFFF59E0B);
      case 'preparing': return const Color(0xFF3B82F6);
      case 'ready': return const Color(0xFF22C55E);
      case 'served': return const Color(0xFF6C757D);
      default: return cs.outline;
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final ordersAsync = ref.watch(_kitchenOrdersProvider);
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Kitchen Status'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: () => ref.invalidate(_kitchenOrdersProvider),
          ),
        ],
      ),
      body: ordersAsync.when(
        data: (orders) {
          if (orders.isEmpty) {
            return const Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.kitchen_outlined, size: 64, color: Colors.grey),
                  SizedBox(height: 16),
                  Text('No active kitchen orders', style: TextStyle(color: Colors.grey)),
                ],
              ),
            );
          }
          return RefreshIndicator(
            onRefresh: () async => ref.invalidate(_kitchenOrdersProvider),
            child: ListView.builder(
              padding: const EdgeInsets.symmetric(vertical: 8),
              itemCount: orders.length,
              itemBuilder: (context, orderIndex) {
                final order = orders[orderIndex];
                return Card(
                  margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text(
                              order.orderNumber,
                              style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700),
                            ),
                            const SizedBox(width: 8),
                            if (order.tableName != null)
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                decoration: BoxDecoration(
                                  color: theme.colorScheme.surfaceContainerHighest,
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: Text(
                                  order.tableName!,
                                  style: theme.textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600),
                                ),
                              ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        ...order.items.map((item) {
                          final color = _itemStatusColor(item.kitchenStatus, context);
                          return Padding(
                            padding: const EdgeInsets.symmetric(vertical: 4),
                            child: Row(
                              children: [
                                Container(
                                  width: 10,
                                  height: 10,
                                  decoration: BoxDecoration(color: color, shape: BoxShape.circle),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(
                                    '${item.qty}x ${item.name}',
                                    style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                                  ),
                                ),
                                Text(
                                  item.kitchenStatus?.toUpperCase() ?? 'PENDING',
                                  style: theme.textTheme.bodySmall?.copyWith(
                                    color: color,
                                    fontWeight: FontWeight.w700,
                                    fontSize: 11,
                                  ),
                                ),
                              ],
                            ),
                          );
                        }),
                      ],
                    ),
                  ),
                );
              },
            ),
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, _) => Center(child: Text('Error: $err')),
      ),
    );
  }
}
