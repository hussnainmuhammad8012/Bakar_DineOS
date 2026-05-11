/**
 * ManagerLowStockScreen — Low stock items below reorder point.
 */
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

class ManagerLowStockScreen extends ConsumerWidget {
  const ManagerLowStockScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final items = [
      {'name': 'Chicken Breast', 'unit': 'kg', 'current': 12.0, 'reorder': 20.0},
      {'name': 'Cooking Oil', 'unit': 'L', 'current': 3.0, 'reorder': 10.0},
      {'name': 'Burger Buns', 'unit': 'pcs', 'current': 45.0, 'reorder': 100.0},
    ];

    return Scaffold(
      appBar: AppBar(title: const Text('Low Stock Alerts')),
      body: ListView.builder(
        padding: const EdgeInsets.all(12),
        itemCount: items.length,
        itemBuilder: (_, i) {
          final it = items[i];
          final current = (it['current'] as num).toDouble();
          final reorder = (it['reorder'] as num).toDouble();
          final pct = (current / reorder).clamp(0.0, 1.0);
          return Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(it['name'] as String, style: const TextStyle(fontWeight: FontWeight.w700)),
                      ),
                      Text('${current.toStringAsFixed(1)} / ${reorder.toStringAsFixed(1)} ${it['unit']}',
                          style: TextStyle(fontWeight: FontWeight.w700, color: pct < 0.3 ? const Color(0xFFDC3545) : const Color(0xFFF59E0B))),
                    ],
                  ),
                  const SizedBox(height: 8),
                  LinearProgressIndicator(
                    value: pct,
                    backgroundColor: theme.colorScheme.surfaceVariant,
                    valueColor: AlwaysStoppedAnimation(pct < 0.3 ? const Color(0xFFDC3545) : const Color(0xFFF59E0B)),
                    minHeight: 6,
                    borderRadius: BorderRadius.circular(3),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
