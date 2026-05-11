/**
 * RiderDeliveriesScreen — Scoped delivery orders list with status flow.
 * Tap to open delivery detail with COD logging and customer call.
 */
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/models/delivery_model.dart';
import '../../core/services/api_service.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/utils/currency.dart';
import '../../core/utils/dates.dart';
import 'rider_cod_dialog.dart';
import 'rider_failed_dialog.dart';

final _deliveriesProvider = FutureProvider.autoDispose<List<DeliveryModel>>((ref) async {
  final user = ref.watch(authProvider).valueOrNull;
  if (user == null) return [];
  return ApiService(token: user.token).getMyDeliveries();
});

class RiderDeliveriesScreen extends ConsumerWidget {
  const RiderDeliveriesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final deliveriesAsync = ref.watch(_deliveriesProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('My Deliveries'),
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: () => ref.invalidate(_deliveriesProvider)),
        ],
      ),
      body: deliveriesAsync.when(
        data: (list) {
          if (list.isEmpty) {
            return const Center(child: Text('No deliveries assigned yet.'));
          }
          return ListView.builder(
            padding: const EdgeInsets.all(12),
            itemCount: list.length,
            itemBuilder: (ctx, i) => _DeliveryCard(delivery: list[i]),
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text('Error: $e')),
      ),
    );
  }
}

class _DeliveryCard extends StatelessWidget {
  final DeliveryModel delivery;
  const _DeliveryCard({required this.delivery});

  Color _statusColor(String s, ColorScheme cs) {
    switch (s) {
      case 'assigned': return cs.primary;
      case 'accepted': return const Color(0xFF3B82F6);
      case 'picked_up': return const Color(0xFFF59E0B);
      case 'on_route': return const Color(0xFFA78BFA);
      case 'delivered': return const Color(0xFF22C55E);
      case 'failed': return const Color(0xFFDC3545);
      case 'returned': return const Color(0xFF6C757D);
      default: return cs.outline;
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final color = _statusColor(delivery.status, cs);

    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: () => _openDetail(context),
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
                    child: Text(
                      delivery.status.replaceAll('_', ' ').toUpperCase(),
                      style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: color),
                    ),
                  ),
                  const Spacer(),
                  Text('#${delivery.orderNumber}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                ],
              ),
              const SizedBox(height: 10),
              Text(delivery.customerName, style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
              const SizedBox(height: 4),
              Row(
                children: [
                  Icon(Icons.location_on_outlined, size: 14, color: cs.onSurfaceVariant),
                  const SizedBox(width: 4),
                  Expanded(
                    child: Text(delivery.deliveryAddress, style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant), maxLines: 2, overflow: TextOverflow.ellipsis),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Text(fmtPkrDecimal(delivery.total), style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: cs.primary)),
                  const Spacer(),
                  if (delivery.isCod)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                      decoration: BoxDecoration(color: const Color(0xFFFFC107).withOpacity(0.15), borderRadius: BorderRadius.circular(4)),
                      child: const Text('COD', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: Color(0xFFF59E0B))),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _openDetail(BuildContext context) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (_) => _DeliveryDetailSheet(delivery: delivery),
    );
  }
}

class _DeliveryDetailSheet extends ConsumerStatefulWidget {
  final DeliveryModel delivery;
  const _DeliveryDetailSheet({required this.delivery});

  @override
  ConsumerState<_DeliveryDetailSheet> createState() => _DeliveryDetailSheetState();
}

class _DeliveryDetailSheetState extends ConsumerState<_DeliveryDetailSheet> {
  String _status = '';
  double? _collectedCash;
  String? _failureReason;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _status = widget.delivery.status;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final d = widget.delivery;

    return Container(
      height: MediaQuery.of(context).size.height * 0.8,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: theme.colorScheme.background,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Center(child: Container(width: 40, height: 4, decoration: BoxDecoration(color: theme.colorScheme.outline, borderRadius: BorderRadius.circular(2)))),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(child: Text('Delivery #${d.orderNumber}', style: theme.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800))),
              IconButton(icon: const Icon(Icons.call), onPressed: () => launchUrl(Uri.parse('tel:${d.customerPhone}'))),
            ],
          ),
          Text(d.customerName, style: theme.textTheme.bodyLarge?.copyWith(fontWeight: FontWeight.w600)),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: theme.colorScheme.surfaceVariant.withOpacity(0.3), borderRadius: BorderRadius.circular(10)),
            child: Row(
              children: [
                Icon(Icons.location_on, color: theme.colorScheme.primary),
                const SizedBox(width: 8),
                Expanded(child: Text(d.deliveryAddress, style: const TextStyle(fontSize: 13))),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Text('Items', style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
          ...?d.items?.map((it) => ListTile(
            dense: true,
            title: Text(it.name, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
            subtitle: it.modifiers != null ? Text(it.modifiers!.join(', '), style: TextStyle(fontSize: 11, color: theme.colorScheme.onSurfaceVariant)) : null,
            trailing: Text('${it.qty}x', style: const TextStyle(fontWeight: FontWeight.w700)),
          )),
          const Divider(),
          Row(
            children: [
              Text('Total', style: theme.textTheme.bodyLarge?.copyWith(fontWeight: FontWeight.w600)),
              const Spacer(),
              Text(fmtPkrDecimal(d.total), style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800, color: theme.colorScheme.primary)),
            ],
          ),
          if (d.isCod) ...[
            const SizedBox(height: 8),
            Row(
              children: [
                const Text('COD to Collect', style: TextStyle(fontWeight: FontWeight.w600)),
                const Spacer(),
                Text(fmtPkrDecimal(d.codAmount), style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Color(0xFFF59E0B))),
              ],
            ),
          ],
          const Spacer(),
          // Status flow buttons
          _buildStatusActions(theme),
        ],
      ),
    );
  }

  Widget _buildStatusActions(ThemeData theme) {
    if (_busy) return const Center(child: Padding(padding: EdgeInsets.all(12), child: CircularProgressIndicator()));
    switch (_status) {
      case 'assigned':
        return SizedBox(
          width: double.infinity,
          child: FilledButton.icon(
            onPressed: () => _updateStatus('accepted'),
            icon: const Icon(Icons.check),
            label: const Text('Accept Delivery'),
          ),
        );
      case 'accepted':
        return SizedBox(
          width: double.infinity,
          child: FilledButton.icon(
            onPressed: () => _updateStatus('picked_up'),
            icon: const Icon(Icons.takeout_dining),
            label: const Text('Mark Picked Up'),
          ),
        );
      case 'picked_up':
        return SizedBox(
          width: double.infinity,
          child: FilledButton.icon(
            onPressed: () => _updateStatus('on_route'),
            icon: const Icon(Icons.delivery_dining),
            label: const Text('Start Delivery'),
          ),
        );
      case 'on_route':
        return Column(
          children: [
            if (widget.delivery.isCod) ...[
              TextField(
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Cash Collected (PKR)'),
                onChanged: (v) => _collectedCash = double.tryParse(v),
              ),
              const SizedBox(height: 10),
            ],
            Row(
              children: [
                Expanded(
                  child: FilledButton.icon(
                    onPressed: () => _updateStatus('delivered', collectedCash: _collectedCash),
                    icon: const Icon(Icons.check_circle),
                    label: const Text('Delivered'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () async {
                      final reason = await showDialog<String>(
                        context: context,
                        builder: (_) => const RiderFailedDialog(),
                      );
                      if (reason != null) _updateStatus('failed', reason: reason);
                    },
                    icon: const Icon(Icons.cancel),
                    label: const Text('Failed'),
                  ),
                ),
              ],
            ),
          ],
        );
      default:
        return Center(child: Text('Status: ${_status.toUpperCase()}', style: theme.textTheme.titleMedium));
    }
  }

  Future<void> _updateStatus(String next, {String? reason, double? collectedCash}) async {
    final user = ref.read(authProvider).valueOrNull;
    if (user == null) return;
    setState(() => _busy = true);
    try {
      final api = ApiService(token: user.token);
      await api.updateDeliveryStatus(widget.delivery.id, next, reason: reason, collectedCash: collectedCash);
      setState(() => _status = next);
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Updated to $next')));
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }
}
