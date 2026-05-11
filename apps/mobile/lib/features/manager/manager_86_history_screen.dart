/// Manager86HistoryScreen — History of items marked 86 with reason and staff.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/services/api_service.dart';

final _eightySixHistoryProvider = FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  final user = ref.read(authProvider).valueOrNull;
  if (user == null) return [];
  return ApiService(token: user.token).get86History(outletId: user.outletId);
});

class Manager86HistoryScreen extends ConsumerWidget {
  const Manager86HistoryScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final historyAsync = ref.watch(_eightySixHistoryProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Item 86 History'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: () => ref.invalidate(_eightySixHistoryProvider),
          ),
        ],
      ),
      body: historyAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, _) => Center(child: Text('Error: $err')),
        data: (history) {
          if (history.isEmpty) {
            return const Center(child: Text('No 86 history found.'));
          }
          return ListView.builder(
            padding: const EdgeInsets.all(12),
            itemCount: history.length,
            itemBuilder: (_, i) {
              final h = history[i];
              return Card(
                child: ListTile(
                  leading: const Icon(Icons.block, color: Color(0xFFDC3545)),
                  title: Text(
                    h['item_name'] ?? h['item'] ?? 'Unknown Item',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text(
                    '${h['station'] ?? ''} • ${h['reason'] ?? ''}\nBy ${h['staff_name'] ?? h['by'] ?? ''} at ${h['created_at'] ?? h['at'] ?? ''}',
                  ),
                  isThreeLine: true,
                ),
              );
            },
          );
        },
      ),
    );
  }
}
