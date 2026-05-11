/// ManagerStaffScreen — Staff on shift, clock-in status, and roles.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/services/api_service.dart';
import '../../core/providers/auth_provider.dart';

final _staffProvider = FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  final user = ref.watch(authProvider).valueOrNull;
  if (user == null) return [];
  return ApiService(token: user.token).getStaff(outletId: user.outletId);
});

class ManagerStaffScreen extends ConsumerWidget {
  const ManagerStaffScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final staffAsync = ref.watch(_staffProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Staff On Shift'),
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: () => ref.invalidate(_staffProvider)),
        ],
      ),
      body: staffAsync.when(
        data: (staffList) {
          if (staffList.isEmpty) return const Center(child: Text('No staff found.'));
          return ListView.builder(
            padding: const EdgeInsets.symmetric(vertical: 8),
            itemCount: staffList.length,
            itemBuilder: (context, index) {
              final member = staffList[index];
              final name = member['name'] as String? ?? 'Unknown';
              final role = member['role'] as String? ?? 'Staff';
              final status = member['status'] as String? ?? 'off_duty';
              final since = member['since'] as String? ?? '—';

              return Card(
                margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: _statusColor(status).withOpacity(0.12),
                    child: Icon(Icons.person, color: _statusColor(status)),
                  ),
                  title: Text(name, style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w700)),
                  subtitle: Text('$role • Since $since'),
                  trailing: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: _statusColor(status).withOpacity(0.12),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      status.replaceAll('_', ' ').toUpperCase(),
                      style: TextStyle(
                        color: _statusColor(status),
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
              );
            },
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text('Error: $e')),
      ),
    );
  }

  Color _statusColor(String status) {
    switch (status) {
      case 'on_shift': return const Color(0xFF22C55E);
      case 'break': return const Color(0xFFF59E0B);
      case 'off_duty': return const Color(0xFF6C757D);
      default: return Colors.grey;
    }
  }
}

