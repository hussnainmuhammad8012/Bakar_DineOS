/// WaiterOrderDetailScreen — Order detail with status flow actions.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/models/order_model.dart';
import '../../core/services/api_service.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/utils/currency.dart';

class WaiterOrderDetailScreen extends ConsumerStatefulWidget {
  final OrderModel order;
  const WaiterOrderDetailScreen({super.key, required this.order});

  @override
  ConsumerState<WaiterOrderDetailScreen> createState() => _WaiterOrderDetailScreenState();
}

class _WaiterOrderDetailScreenState extends ConsumerState<WaiterOrderDetailScreen> {
  late String _status;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _status = widget.order.status;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final o = widget.order;

    return Scaffold(
      appBar: AppBar(title: Text('Order #${o.orderNumber}')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                _StatusChip(status: _status),
                const Spacer(),
                Text(formatPkr(o.total), style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800, color: theme.colorScheme.primary)),
              ],
            ),
            const SizedBox(height: 16),
            Text('Items', style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            Expanded(
              child: ListView.builder(
                itemCount: o.items.length,
                itemBuilder: (_, i) {
                  final it = o.items[i];
                  return ListTile(
                    dense: true,
                    title: Text(it.name, style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: it.modifiers != null ? Text(it.modifiers!.join(', ')) : null,
                    trailing: Text('${it.qty}x · ${formatPkr(it.lineTotal)}', style: const TextStyle(fontWeight: FontWeight.w700)),
                  );
                },
              ),
            ),
            const Divider(),
            _buildActions(theme),
          ],
        ),
      ),
    );
  }

  Widget _buildActions(ThemeData theme) {
    if (_busy) {
      return const Center(child: Padding(padding: EdgeInsets.all(12), child: CircularProgressIndicator()));
    }
    switch (_status) {
      case 'open':
        return SizedBox(
          width: double.infinity,
          child: FilledButton.icon(
            onPressed: () => _updateStatus('sent_to_kitchen'),
            icon: const Icon(Icons.kitchen),
            label: const Text('Send to Kitchen'),
          ),
        );
      case 'sent_to_kitchen':
        return SizedBox(
          width: double.infinity,
          child: FilledButton.icon(
            onPressed: () => _updateStatus('ready'),
            icon: const Icon(Icons.check_circle),
            label: const Text('Mark Ready'),
          ),
        );
      case 'ready':
        return SizedBox(
          width: double.infinity,
          child: FilledButton.icon(
            onPressed: () => _updateStatus('served'),
            icon: const Icon(Icons.restaurant),
            label: const Text('Mark Served'),
          ),
        );
      case 'served':
        return SizedBox(
          width: double.infinity,
          child: FilledButton.icon(
            onPressed: () => _updateStatus('paid'),
            icon: const Icon(Icons.payments),
            label: const Text('Mark Paid'),
          ),
        );
      default:
        return Center(child: Text('Status: ${_status.toUpperCase()}', style: theme.textTheme.titleMedium));
    }
  }

  Future<void> _updateStatus(String next) async {
    final user = ref.read(authProvider).valueOrNull;
    if (user == null) return;
    setState(() => _busy = true);
    try {
      final api = ApiService(token: user.token);
      await api.updateOrderStatus(widget.order.id, next);
      setState(() => _status = next);
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Updated to $next')));
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }
}

class _StatusChip extends StatelessWidget {
  final String status;
  const _StatusChip({required this.status});

  Color _color(String s, BuildContext ctx) {
    final cs = Theme.of(ctx).colorScheme;
    switch (s) {
      case 'open': return cs.primary;
      case 'pending': return const Color(0xFFF59E0B);
      case 'sent_to_kitchen': return const Color(0xFF3B82F6);
      case 'ready': return const Color(0xFF22C55E);
      case 'served': return const Color(0xFF10B981);
      case 'paid': return const Color(0xFF059669);
      default: return cs.outline;
    }
  }

  String _label(String s) {
    switch (s) {
      case 'open': return 'Open';
      case 'sent_to_kitchen': return 'In Kitchen';
      case 'ready': return 'Ready';
      case 'served': return 'Served';
      case 'paid': return 'Paid';
      default: return s;
    }
  }

  @override
  Widget build(BuildContext context) {
    final color = _color(status, context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: color.withOpacity(0.12), borderRadius: BorderRadius.circular(20)),
      child: Text(_label(status), style: TextStyle(color: color, fontSize: 12, fontWeight: FontWeight.w700)),
    );
  }
}
