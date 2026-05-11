/**
 * WaiterFloorScreen — Interactive floor map with table status cards.
 * Tap to seat, transfer, merge, or create order.
 * Real-time 86 alerts grey out affected items.
 */
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/models/table_model.dart';
import '../../core/services/api_service.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/utils/currency.dart';
import 'waiter_order_creation_sheet.dart';
import 'waiter_table_seating_dialog.dart';
import 'waiter_table_transfer_dialog.dart';
import 'waiter_table_merge_dialog.dart';

final _tablesProvider = FutureProvider.autoDispose<List<TableModel>>((ref) async {
  final api = ref.read(authProvider).valueOrNull?.let((u) => ApiService(token: u.token));
  return api?.getTables(outletId: ref.read(authProvider).valueOrNull?.outletId) ?? [];
});

extension _Let<T> on T {
  R let<R>(R Function(T) fn) => fn(this);
}

class WaiterFloorScreen extends ConsumerWidget {
  const WaiterFloorScreen({super.key});

  Color _statusColor(String status, BuildContext ctx) {
    final cs = Theme.of(ctx).colorScheme;
    switch (status) {
      case 'available': return cs.primary;
      case 'occupied': return const Color(0xFFF59E0B);
      case 'reserved': return const Color(0xFF3B82F6);
      case 'cleaning': return const Color(0xFF6C757D);
      case 'waiting_payment': return const Color(0xFFDC3545);
      default: return cs.outline;
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tablesAsync = ref.watch(_tablesProvider);
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Floor Map'),
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: () => ref.invalidate(_tablesProvider)),
        ],
      ),
      body: tablesAsync.when(
        data: (tables) {
          if (tables.isEmpty) return const Center(child: Text('No tables configured.'));
          // Group by floor then hall
          final floors = <int, Map<String, List<TableModel>>>{};
          for (final t in tables) {
            floors.putIfAbsent(t.floor, () => {});
            floors[t.floor]!.putIfAbsent(t.hall, () => []).add(t);
          }

          return ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: floors.length,
            itemBuilder: (ctx, fi) {
              final floor = floors.keys.elementAt(fi);
              final halls = floors[floor]!;
              return Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Floor $floor', style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700)),
                  const SizedBox(height: 12),
                  ...halls.entries.map((h) {
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(h.key, style: theme.textTheme.titleSmall?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
                        const SizedBox(height: 8),
                        Wrap(
                          spacing: 10,
                          runSpacing: 10,
                          children: h.value.map((t) => _TableCard(
                            table: t,
                            color: _statusColor(t.status, context),
                            onTap: () => _onTableTap(context, t),
                          )).toList(),
                        ),
                        const SizedBox(height: 20),
                      ],
                    );
                  }),
                  const Divider(),
                ],
              );
            },
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text('Error: $e')),
      ),
    );
  }

  void _onTableTap(BuildContext context, TableModel table) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (_) => _TableActionSheet(table: table),
    );
  }
}

class _TableCard extends StatelessWidget {
  final TableModel table;
  final Color color;
  final VoidCallback onTap;
  const _TableCard({required this.table, required this.color, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      child: Container(
        width: 110,
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: Theme.of(context).colorScheme.surface,
          border: Border.all(color: color, width: 2),
          borderRadius: BorderRadius.circular(10),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                Container(width: 8, height: 8, decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(4))),
                const SizedBox(width: 4),
                Expanded(
                  child: Text(table.name, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700), overflow: TextOverflow.ellipsis),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text('${table.capacity} seats', style: TextStyle(fontSize: 11, color: Theme.of(context).colorScheme.onSurfaceVariant)),
            if (table.currentCovers != null)
              Text('${table.currentCovers}/${table.capacity} occupied', style: TextStyle(fontSize: 10, color: color, fontWeight: FontWeight.w600)),
          ],
        ),
      ),
    );
  }
}

class _TableActionSheet extends StatelessWidget {
  final TableModel table;
  const _TableActionSheet({required this.table});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Table ${table.name}', style: theme.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: 4),
            Text('Status: ${table.status.replaceAll('_', ' ')}', style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
            const SizedBox(height: 16),
            if (table.status == 'available') ...[
              _ActionButton(icon: Icons.chair, label: 'Seat Customers', onTap: () {
                Navigator.pop(context);
                _showSeatDialog(context, table);
              }),
            ],
            if (table.status == 'occupied') ...[
              _ActionButton(icon: Icons.restaurant_menu, label: 'Create / Edit Order', onTap: () {
                Navigator.pop(context);
                showModalBottomSheet(context: context, isScrollControlled: true, builder: (_) => WaiterOrderCreationSheet(table: table));
              }),
              _ActionButton(icon: Icons.call_made, label: 'Transfer to Table', onTap: () {
                Navigator.pop(context);
                _showTransferDialog(context, table);
              }),
              _ActionButton(icon: Icons.merge_type, label: 'Merge Table', onTap: () {
                Navigator.pop(context);
                _showMergeDialog(context, table);
              }),
              _ActionButton(icon: Icons.call_split, label: 'Split Bill', onTap: () => Navigator.pop(context)),
              _ActionButton(icon: Icons.payment, label: 'Request Bill', onTap: () => Navigator.pop(context)),
              _ActionButton(icon: Icons.cleaning_services, label: 'Mark Cleaning', onTap: () => Navigator.pop(context)),
            ],
            if (table.status == 'cleaning') ...[
              _ActionButton(icon: Icons.check_circle, label: 'Mark Available', onTap: () => Navigator.pop(context)),
            ],
          ],
        ),
      ),
    );
  }

  void _showSeatDialog(BuildContext context, TableModel table) async {
    final result = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (_) => WaiterTableSeatingDialog(table: table),
    );
    if (result != null) {
      // TODO: call API to update table status to occupied with covers
    }
  }

  void _showTransferDialog(BuildContext context, TableModel table) async {
    final tablesAsync = context.findAncestorWidgetOfExactType<ConsumerWidget>();
    // Simplified: in real app, fetch available tables and show dialog
    final targetId = await showDialog<String>(
      context: context,
      builder: (_) => WaiterTableTransferDialog(fromTable: table, availableTables: []),
    );
    if (targetId != null) {
      // TODO: call API to transfer order
    }
  }

  void _showMergeDialog(BuildContext context, TableModel table) async {
    final targetId = await showDialog<String>(
      context: context,
      builder: (_) => WaiterTableMergeDialog(primaryTable: table, occupiedTables: []),
    );
    if (targetId != null) {
      // TODO: call API to merge tables
    }
  }
}

class _ActionButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  const _ActionButton({required this.icon, required this.label, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        leading: Icon(icon, color: Theme.of(context).colorScheme.primary),
        title: Text(label, style: const TextStyle(fontWeight: FontWeight.w600)),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        tileColor: Theme.of(context).colorScheme.surfaceVariant.withOpacity(0.3),
        onTap: onTap,
      ),
    );
  }
}
