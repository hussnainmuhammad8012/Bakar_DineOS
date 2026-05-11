/// OwnerAuditScreen — Global read-only audit log viewer.
/// Searchable, filterable by severity, infinite scroll.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/models/audit_event_model.dart';
import '../../core/services/api_service.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/utils/dates.dart';

final _auditProvider = FutureProvider.family.autoDispose<List<AuditEventModel>, int>((ref, page) async {
  final user = ref.watch(authProvider).valueOrNull;
  if (user == null) return [];
  return ApiService(token: user.token).getAuditEvents(page: page, limit: 50);
});

class OwnerAuditScreen extends ConsumerStatefulWidget {
  const OwnerAuditScreen({super.key});

  @override
  ConsumerState<OwnerAuditScreen> createState() => _OwnerAuditScreenState();
}

class _OwnerAuditScreenState extends ConsumerState<OwnerAuditScreen> {
  final int _page = 1;
  final List<AuditEventModel> _events = [];
  String _search = '';
  String _severityFilter = 'all';

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final filtered = _events.where((e) {
      final matchesSearch = _search.isEmpty ||
        e.eventType.contains(_search) ||
        e.actorName.toLowerCase().contains(_search.toLowerCase()) ||
        e.details.toLowerCase().contains(_search.toLowerCase());
      final matchesSeverity = _severityFilter == 'all' || e.severity == _severityFilter;
      return matchesSearch && matchesSeverity;
    }).toList();

    return Scaffold(
      appBar: AppBar(title: const Text('Audit Log')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              children: [
                TextField(
                  decoration: const InputDecoration(prefixIcon: Icon(Icons.search), hintText: 'Search events, actors...'),
                  onChanged: (v) => setState(() => _search = v),
                ),
                const SizedBox(height: 8),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: ['all', 'info', 'warning', 'critical'].map((s) => Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: ChoiceChip(
                        label: Text(s.toUpperCase()),
                        selected: _severityFilter == s,
                        onSelected: (_) => setState(() => _severityFilter = s),
                      ),
                    )).toList(),
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: ListView.builder(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              itemCount: filtered.length,
              itemBuilder: (ctx, i) => _AuditEventCard(event: filtered[i]),
            ),
          ),
        ],
      ),
    );
  }
}

class _AuditEventCard extends StatelessWidget {
  final AuditEventModel event;
  const _AuditEventCard({required this.event});

  Color _severityColor(String s) {
    switch (s) {
      case 'critical': return const Color(0xFFDC3545);
      case 'warning': return const Color(0xFFF59E0B);
      case 'info': return const Color(0xFF0EA5E9);
      default: return const Color(0xFF6C757D);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final color = _severityColor(event.severity);

    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: color.withOpacity(0.2)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(width: 8, height: 8, margin: const EdgeInsets.only(top: 6), decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(4))),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(event.eventType.toUpperCase(), style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: color)),
                    const Spacer(),
                    Text(fmtRelative(event.createdAt), style: TextStyle(fontSize: 11, color: theme.colorScheme.onSurfaceVariant)),
                  ],
                ),
                const SizedBox(height: 4),
                Text(event.details, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                const SizedBox(height: 4),
                Text('${event.actorName} · ${event.outletName ?? 'Global'}', style: TextStyle(fontSize: 11, color: theme.colorScheme.onSurfaceVariant)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
