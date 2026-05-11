/// KitchenEightySixScreen — Out-of-stock items with reason and revert action.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/services/api_service.dart';

final _active86Provider = FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  final user = ref.read(authProvider).valueOrNull;
  if (user == null) return [];
  final all = await ApiService(token: user.token).get86History(outletId: user.outletId);
  return all.where((h) => h['is_active'] == true || h['status'] == 'active').toList();
});

class KitchenEightySixScreen extends ConsumerStatefulWidget {
  const KitchenEightySixScreen({super.key});

  @override
  ConsumerState<KitchenEightySixScreen> createState() => _KitchenEightySixScreenState();
}

class _KitchenEightySixScreenState extends ConsumerState<KitchenEightySixScreen> {
  bool _busy = false;

  Future<void> _restore(String orderId, String itemId) async {
    if (_busy) return;
    setState(() => _busy = true);
    final user = ref.read(authProvider).valueOrNull;
    if (user == null) return;
    try {
      await ApiService(token: user.token).updateItem86(orderId, itemId, false);
      ref.invalidate(_active86Provider);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Item restored'), backgroundColor: Color(0xFF22C55E)),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Restore failed: $e')),
        );
      }
    } finally {
      setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final itemsAsync = ref.watch(_active86Provider);

    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        elevation: 0,
        title: const Text('Item 86', style: TextStyle(fontWeight: FontWeight.w700)),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: () => ref.invalidate(_active86Provider),
          ),
        ],
      ),
      body: itemsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, _) => Center(child: Text('Error: $err', style: const TextStyle(color: Colors.white54))),
        data: (items) {
          if (items.isEmpty) {
            return const Center(
              child: Text('No items are currently 86’d', style: TextStyle(color: Colors.white54)),
            );
          }
          return ListView.builder(
            padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 12),
            itemCount: items.length,
            itemBuilder: (context, index) {
              final item = items[index];
              final name = item['item_name'] ?? item['item'] ?? 'Unknown';
              final station = item['station'] ?? '';
              final reason = item['reason'] ?? '';
              final triggeredAt = item['created_at'] ?? item['at'] ?? '';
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
                    const Icon(Icons.block, color: Color(0xFFEF4444)),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(name, style: theme.textTheme.bodyLarge?.copyWith(color: Colors.white, fontWeight: FontWeight.w700)),
                          const SizedBox(height: 4),
                          Text('$station • $reason', style: theme.textTheme.bodySmall?.copyWith(color: Colors.white70)),
                          const SizedBox(height: 4),
                          Text('Since $triggeredAt', style: theme.textTheme.bodySmall?.copyWith(color: Colors.white54)),
                        ],
                      ),
                    ),
                    ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF22C55E),
                        foregroundColor: Colors.black,
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                        textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                      ),
                      onPressed: _busy
                          ? null
                          : () => _restore(
                                item['order_id'] ?? '',
                                item['item_id'] ?? item['id'] ?? '',
                              ),
                      child: _busy
                          ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.black))
                          : const Text('Restore'),
                    ),
                  ],
                ),
              );
            },
          );
        },
      ),
    );
  }
}
