/// ManagerApprovalsScreen — Approval queue for discounts, refunds, voids, wastage.
/// Swipe to approve/reject. Pull-to-refresh.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/services/api_service.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/utils/currency.dart';

final _approvalsProvider = FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  final user = ref.watch(authProvider).valueOrNull;
  if (user == null) return [];
  return ApiService(token: user.token).getApprovalQueue();
});

class ManagerApprovalsScreen extends ConsumerWidget {
  const ManagerApprovalsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final approvalsAsync = ref.watch(_approvalsProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Approval Queue'),
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: () => ref.invalidate(_approvalsProvider)),
        ],
      ),
      body: approvalsAsync.when(
        data: (items) {
          if (items.isEmpty) return const Center(child: Text('Nothing pending.'));
          return ListView.builder(
            padding: const EdgeInsets.all(12),
            itemCount: items.length,
            itemBuilder: (ctx, i) => _ApprovalCard(item: items[i], ref: ref),
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text('Error: $e')),
      ),
    );
  }
}

class _ApprovalCard extends StatelessWidget {
  final Map<String, dynamic> item;
  final WidgetRef ref;
  const _ApprovalCard({required this.item, required this.ref});

  Color _typeColor(String type) {
    switch (type) {
      case 'refund': return const Color(0xFFDC3545);
      case 'discount': return const Color(0xFF3B82F6);
      case 'void': return const Color(0xFFF59E0B);
      case 'wastage': return const Color(0xFF6C757D);
      default: return const Color(0xFF0EA5E9);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final type = item['type'] as String? ?? 'unknown';
    final color = _typeColor(type);
    final amount = (item['amount'] as num?)?.toDouble() ?? 0;

    return Dismissible(
      key: Key(item['id'] as String),
      background: Container(
        alignment: Alignment.centerLeft,
        padding: const EdgeInsets.only(left: 20),
        color: const Color(0xFF22C55E),
        child: const Row(children: [Icon(Icons.check, color: Colors.white), SizedBox(width: 8), Text('APPROVE', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800))]),
      ),
      secondaryBackground: Container(
        alignment: Alignment.centerRight,
        padding: const EdgeInsets.only(right: 20),
        color: const Color(0xFFDC3545),
        child: const Row(mainAxisSize: MainAxisSize.min, children: [Text('REJECT', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800)), SizedBox(width: 8), Icon(Icons.close, color: Colors.white)]),
      ),
      confirmDismiss: (direction) async {
        final action = direction == DismissDirection.startToEnd ? 'approve' : 'reject';
        try {
          final user = ref.read(authProvider).valueOrNull;
          if (user != null) {
            await ApiService(token: user.token).approve(item['id'] as String, action);
            ref.invalidate(_approvalsProvider);
          }
        } catch (e) {
          if (context.mounted) {
            ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Failed: $e')));
          }
          return false;
        }
        return true;
      },
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(color: color.withOpacity(0.15), borderRadius: BorderRadius.circular(6)),
                    child: Text(type.toUpperCase(), style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: color)),
                  ),
                  const Spacer(),
                  if (amount > 0) Text(fmtPkrDecimal(amount), style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: color)),
                ],
              ),
              const SizedBox(height: 8),
              Text(item['description'] as String? ?? 'No description', style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
              const SizedBox(height: 4),
              Text('Requested by: ${item['requested_by']}', style: TextStyle(fontSize: 12, color: theme.colorScheme.onSurfaceVariant)),
            ],
          ),
        ),
      ),
    );
  }
}
