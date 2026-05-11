/// ManagerActiveOrdersScreen — Live orders with status filters and search.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/models/order_model.dart';
import '../../core/services/api_service.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/utils/currency.dart';

final _managerOrdersProvider = FutureProvider.autoDispose<List<OrderModel>>((ref) async {
  final user = ref.read(authProvider).valueOrNull;
  if (user == null) return [];
  final api = ApiService(token: user.token);
  return api.getActiveOrders(outletId: user.outletId);
});

class ManagerActiveOrdersScreen extends ConsumerStatefulWidget {
  const ManagerActiveOrdersScreen({super.key});

  @override
  ConsumerState<ManagerActiveOrdersScreen> createState() => _ManagerActiveOrdersScreenState();
}

class _ManagerActiveOrdersScreenState extends ConsumerState<ManagerActiveOrdersScreen> {
  String _filter = 'all';

  Color _statusColor(String status, BuildContext ctx) {
    final cs = Theme.of(ctx).colorScheme;
    switch (status) {
      case 'open': return cs.primary;
      case 'pending': return const Color(0xFFF59E0B);
      case 'preparing': return const Color(0xFF3B82F6);
      case 'ready': return const Color(0xFF22C55E);
      case 'served': return const Color(0xFF10B981);
      case 'paid': return const Color(0xFF059669);
      default: return cs.outline;
    }
  }

  @override
  Widget build(BuildContext context) {
    final ordersAsync = ref.watch(_managerOrdersProvider);
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Active Orders'),
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: () => ref.invalidate(_managerOrdersProvider)),
        ],
      ),
      body: Column(
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            child: Row(
              children: [
                _FilterChip(label: 'All', value: 'all', selected: _filter, onSelected: (v) => setState(() => _filter = v)),
                _FilterChip(label: 'Open', value: 'open', selected: _filter, onSelected: (v) => setState(() => _filter = v)),
                _FilterChip(label: 'Pending', value: 'pending', selected: _filter, onSelected: (v) => setState(() => _filter = v)),
                _FilterChip(label: 'Ready', value: 'ready', selected: _filter, onSelected: (v) => setState(() => _filter = v)),
                _FilterChip(label: 'Paid', value: 'paid', selected: _filter, onSelected: (v) => setState(() => _filter = v)),
              ],
            ),
          ),
          Expanded(
            child: ordersAsync.when(
              data: (orders) {
                final filtered = _filter == 'all' ? orders : orders.where((o) => o.status == _filter).toList();
                if (filtered.isEmpty) {
                  return const Center(child: Text('No orders match this filter'));
                }
                return ListView.builder(
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  itemCount: filtered.length,
                  itemBuilder: (context, index) {
                    final order = filtered[index];
                    return Card(
                      margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      child: ListTile(
                        leading: CircleAvatar(
                          backgroundColor: _statusColor(order.status, context).withOpacity(0.12),
                          child: Text(
                            order.status.substring(0, 1).toUpperCase(),
                            style: TextStyle(color: _statusColor(order.status, context), fontWeight: FontWeight.w700),
                          ),
                        ),
                        title: Text(order.orderNumber, style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w700)),
                        subtitle: Text('${order.items.length} items • ${order.tableName ?? order.customerName ?? "Walk-in"}'),
                        trailing: Text(formatPkr(order.total), style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w700, color: theme.colorScheme.primary)),
                      ),
                    );
                  },
                );
              },
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (err, _) => Center(child: Text('Error: $err')),
            ),
          ),
        ],
      ),
    );
  }
}

class _FilterChip extends StatelessWidget {
  final String label;
  final String value;
  final String selected;
  final ValueChanged<String> onSelected;

  const _FilterChip({required this.label, required this.value, required this.selected, required this.onSelected});

  @override
  Widget build(BuildContext context) {
    final isActive = selected == value;
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: ChoiceChip(
        label: Text(label),
        selected: isActive,
        onSelected: (_) => onSelected(value),
        selectedColor: theme.colorScheme.primary.withOpacity(0.15),
        labelStyle: TextStyle(
          color: isActive ? theme.colorScheme.primary : theme.colorScheme.textSecondary,
          fontWeight: isActive ? FontWeight.w700 : FontWeight.w600,
        ),
      ),
    );
  }
}
