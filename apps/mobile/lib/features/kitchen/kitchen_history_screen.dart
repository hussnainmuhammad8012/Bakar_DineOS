/// KitchenHistoryScreen — Completed ticket history with station filter.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/services/api_service.dart';

final _historyProvider = FutureProvider.autoDispose.family<List<Map<String, dynamic>>, String>((ref, status) async {
  final user = ref.read(authProvider).valueOrNull;
  if (user == null) return [];
  return ApiService(token: user.token).getKdsOrders(
    outletId: user.outletId,
    status: status,
  );
});

class KitchenHistoryScreen extends ConsumerStatefulWidget {
  const KitchenHistoryScreen({super.key});

  @override
  ConsumerState<KitchenHistoryScreen> createState() => _KitchenHistoryScreenState();
}

class _KitchenHistoryScreenState extends ConsumerState<KitchenHistoryScreen> {
  String _station = 'All';
  final _stations = ['All', 'Grill', 'Fry', 'Salad', 'Pasta', 'Drinks'];

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final historyAsync = ref.watch(_historyProvider('ready,served'));

    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        elevation: 0,
        title: const Text('History', style: TextStyle(fontWeight: FontWeight.w700)),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: () => ref.invalidate(_historyProvider('ready,served')),
          ),
        ],
      ),
      body: historyAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, _) => Center(child: Text('Error: $err', style: const TextStyle(color: Colors.white54))),
        data: (orders) {
          final tickets = orders.expand<Map<String, dynamic>>((order) {
            final items = (order['items'] as List<dynamic>? ?? []).cast<Map<String, dynamic>>();
            return items.where((item) {
              if (_station == 'All') return true;
              final station = item['station'] ?? '';
              return station == _station;
            }).map((item) {
              return {
                'ticket': '#${order['order_number'] ?? order['id'] ?? ''}',
                'items': '${item['name']} x${item['qty']}',
                'station': item['station'] ?? 'Kitchen',
                'elapsed': _elapsed(item['kitchen_ready_at'] ?? order['updated_at']),
                'completedAt': item['kitchen_ready_at'] ?? order['updated_at'] ?? '',
              };
            });
          }).toList();

          return Column(
            children: [
              // ── Station filter chips ──
              Container(
                height: 48,
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                child: ListView.builder(
                  scrollDirection: Axis.horizontal,
                  itemCount: _stations.length,
                  itemBuilder: (_, i) {
                    final s = _stations[i];
                    final active = s == _station;
                    return Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        label: Text(s),
                        selected: active,
                        onSelected: (_) => setState(() => _station = s),
                        selectedColor: const Color(0xFF3B82F6),
                        labelStyle: TextStyle(
                          color: active ? Colors.white : Colors.white70,
                          fontWeight: FontWeight.w600,
                        ),
                        backgroundColor: const Color(0xFF1A1A1A),
                      ),
                    );
                  },
                ),
              ),
              // ── History list ──
              Expanded(
                child: tickets.isEmpty
                    ? const Center(child: Text('No completed tickets.', style: TextStyle(color: Colors.white54)))
                    : ListView.builder(
                        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 12),
                        itemCount: tickets.length,
                        itemBuilder: (_, i) {
                          final t = tickets[i];
                          return Container(
                            margin: const EdgeInsets.only(bottom: 8),
                            padding: const EdgeInsets.all(14),
                            decoration: BoxDecoration(
                              color: const Color(0xFF111111),
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: Colors.white12),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 40,
                                  height: 40,
                                  alignment: Alignment.center,
                                  decoration: BoxDecoration(color: const Color(0xFF22C55E), borderRadius: BorderRadius.circular(20)),
                                  child: const Icon(Icons.check, color: Colors.black, size: 22),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(t['ticket']!, style: theme.textTheme.bodyLarge?.copyWith(color: Colors.white, fontWeight: FontWeight.w700)),
                                      const SizedBox(height: 4),
                                      Text(t['items']!, style: theme.textTheme.bodySmall?.copyWith(color: Colors.white70)),
                                      const SizedBox(height: 4),
                                      Text('${t['station']} • ${t['elapsed']} • ${t['completedAt']}', style: theme.textTheme.bodySmall?.copyWith(color: Colors.white54)),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          );
                        },
                      ),
              ),
            ],
          );
        },
      ),
    );
  }

  String _elapsed(dynamic timestamp) {
    if (timestamp == null || timestamp.toString().isEmpty) return '-';
    final dt = DateTime.tryParse(timestamp.toString());
    if (dt == null) return '-';
    final diff = DateTime.now().difference(dt);
    if (diff.inMinutes < 60) return '${diff.inMinutes}m';
    return '${diff.inHours}h ${diff.inMinutes % 60}m';
  }
}
