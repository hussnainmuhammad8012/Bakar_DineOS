/// KitchenQueueScreen — Per-station ticket queue with large status buttons.
/// High-contrast, high-density layout optimized for wall-mounted tablets.
/// Elapsed timer, special notes, and 86 action per item.
/// Fetches real data from KDS API.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/services/api_service.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/utils/sound_alerts.dart';

final _kdsProvider = FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  final user = ref.watch(authProvider).valueOrNull;
  if (user == null) return [];
  return ApiService(token: user.token).getKdsOrders(outletId: user.outletId);
});

class KitchenQueueScreen extends ConsumerStatefulWidget {
  const KitchenQueueScreen({super.key});

  @override
  ConsumerState<KitchenQueueScreen> createState() => _KitchenQueueScreenState();
}

class _KitchenQueueScreenState extends ConsumerState<KitchenQueueScreen> {
  int _previousCount = 0;

  @override
  Widget build(BuildContext context) {
    final kdsAsync = ref.watch(_kdsProvider);

    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        title: const Text('Kitchen Queue', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800)),
        actions: [
          Container(
            margin: const EdgeInsets.only(right: 16),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(color: const Color(0xFF22C55E).withOpacity(0.2), borderRadius: BorderRadius.circular(6), border: Border.all(color: const Color(0xFF22C55E))),
            child: const Text('GRILL STATION', style: TextStyle(color: Color(0xFF22C55E), fontWeight: FontWeight.w800, fontSize: 12)),
          ),
          IconButton(icon: const Icon(Icons.refresh, color: Colors.white), onPressed: () => ref.invalidate(_kdsProvider)),
        ],
      ),
      body: kdsAsync.when(
        data: (orders) {
          if (orders.length > _previousCount && _previousCount > 0) {
            SoundAlerts.playNewTicket();
          }
          _previousCount = orders.length;
          if (orders.isEmpty) {
            return const Center(child: Text('No tickets in queue', style: TextStyle(color: Colors.white54)));
          }
          return ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: orders.length,
            itemBuilder: (ctx, i) => _TicketCard(order: orders[i]),
          );
        },
        loading: () => const Center(child: CircularProgressIndicator(color: Color(0xFF22C55E))),
        error: (e, _) => Center(child: Text('Error: $e', style: const TextStyle(color: Colors.white))),
      ),
    );
  }
}

class _TicketCard extends ConsumerStatefulWidget {
  final Map<String, dynamic> order;
  const _TicketCard({required this.order});

  @override
  ConsumerState<_TicketCard> createState() => _TicketCardState();
}

class _TicketCardState extends ConsumerState<_TicketCard> {
  bool _busy = false;

  DateTime? _parseTime(String? iso) => iso != null ? DateTime.tryParse(iso) : null;

  Future<void> _updateItemStatus(String itemId, String status) async {
    if (_busy) return;
    setState(() => _busy = true);
    final user = ref.read(authProvider).valueOrNull;
    if (user == null) return;
    try {
      await ApiService(token: user.token).updateKitchenItemStatus(
        widget.order['id'] as String,
        itemId,
        status,
      );
      ref.invalidate(_kdsProvider);
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Update failed: $e')),
      );
    } finally {
      setState(() => _busy = false);
    }
  }

  Future<void> _mark86(String itemId, bool is86) async {
    if (_busy) return;
    setState(() => _busy = true);
    final user = ref.read(authProvider).valueOrNull;
    if (user == null) return;
    try {
      await ApiService(token: user.token).updateItem86(
        widget.order['id'] as String,
        itemId,
        is86,
      );
      ref.invalidate(_kdsProvider);
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('86 failed: $e')),
      );
    } finally {
      setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final createdAt = _parseTime(widget.order['created_at'] as String?) ?? DateTime.now();
    final elapsed = DateTime.now().difference(createdAt);
    final elapsedStr = '${elapsed.inMinutes.toString().padLeft(2, '0')}:${(elapsed.inSeconds % 60).toString().padLeft(2, '0')}';
    final items = (widget.order['items'] as List<dynamic>? ?? []).cast<Map<String, dynamic>>();

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF111111),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: Colors.white12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text('Order #${order['order_number'] ?? order['id']}', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900, color: Colors.white)),
              const Spacer(),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(color: _elapsedColor(elapsed), borderRadius: BorderRadius.circular(6)),
                child: Text(elapsedStr, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: Colors.black)),
              ),
            ],
          ),
          const SizedBox(height: 12),
          ...items.asMap().entries.map((entry) {
            final idx = entry.key;
            final item = entry.value;
            final status = item['kitchen_status'] as String? ?? 'pending';
            final notes = (item['notes'] as String?)?.split(',').where((s) => s.isNotEmpty).toList() ??
                          (item['modifiers'] as List<dynamic>? ?? []).map((e) => e.toString()).toList();
            return Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFF1A1A1A),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text('${item['qty']}x', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: Colors.white)),
                      const SizedBox(width: 12),
                      Expanded(child: Text(item['name'] as String? ?? '', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Colors.white))),
                    ],
                  ),
                  if (notes.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      children: notes.map((n) => Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(color: const Color(0xFFF59E0B).withOpacity(0.2), borderRadius: BorderRadius.circular(4)),
                        child: Text(n, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFFF59E0B))),
                      )).toList(),
                    ),
                  ],
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      _StatusBtn(label: 'PENDING', active: status == 'pending', color: const Color(0xFF6C757D), onTap: () => _updateItemStatus(item['id'] as String, 'pending')),
                      const SizedBox(width: 8),
                      _StatusBtn(label: 'PREPARING', active: status == 'preparing', color: const Color(0xFF3B82F6), onTap: () => _updateItemStatus(item['id'] as String, 'preparing')),
                      const SizedBox(width: 8),
                      _StatusBtn(label: 'READY', active: status == 'ready', color: const Color(0xFF22C55E), onTap: () => _updateItemStatus(item['id'] as String, 'ready')),
                      const SizedBox(width: 8),
                      _StatusBtn(label: 'SERVED', active: status == 'served', color: const Color(0xFF0EA5E9), onTap: () => _updateItemStatus(item['id'] as String, 'served')),
                      const Spacer(),
                      IconButton(
                        onPressed: () => _mark86(item['id'] as String, true),
                        icon: const Icon(Icons.block, color: Colors.white54),
                        tooltip: 'Mark 86 (Out of Stock)',
                      ),
                    ],
                  ),
                ],
              ),
            );
          }),
        ],
      ),
    );
  }

  Color _elapsedColor(Duration d) {
    if (d.inMinutes < 5) return const Color(0xFF22C55E);
    if (d.inMinutes < 10) return const Color(0xFFF59E0B);
    return const Color(0xFFDC3545);
  }
}

class _StatusBtn extends StatelessWidget {
  final String label;
  final bool active;
  final Color color;
  final VoidCallback onTap;
  const _StatusBtn({required this.label, required this.active, required this.color, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          color: active ? color : color.withOpacity(0.1),
          borderRadius: BorderRadius.circular(6),
          border: Border.all(color: color),
        ),
        child: Text(
          label,
          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: active ? Colors.black : color),
        ),
      ),
    );
  }
}
