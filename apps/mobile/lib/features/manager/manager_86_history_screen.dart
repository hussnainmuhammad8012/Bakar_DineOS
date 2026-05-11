/**
 * Manager86HistoryScreen — History of items marked 86 with reason and staff.
 */
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

class Manager86HistoryScreen extends ConsumerWidget {
  const Manager86HistoryScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final history = [
      {'item': 'Beef Burger', 'station': 'Grill', 'reason': 'Raw material shortage', 'by': 'Chef Ali', 'at': '10:30 AM'},
      {'item': 'Chicken Wings', 'station': 'Fry', 'reason': 'Stock finished', 'by': 'Chef Sara', 'at': '09:15 AM'},
    ];

    return Scaffold(
      appBar: AppBar(title: const Text('Item 86 History')),
      body: ListView.builder(
        padding: const EdgeInsets.all(12),
        itemCount: history.length,
        itemBuilder: (_, i) {
          final h = history[i];
          return Card(
            child: ListTile(
              leading: const Icon(Icons.block, color: Color(0xFFDC3545)),
              title: Text(h['item']!, style: const TextStyle(fontWeight: FontWeight.w700)),
              subtitle: Text('${h['station']} • ${h['reason']}\nBy ${h['by']} at ${h['at']}'),
              isThreeLine: true,
            ),
          );
        },
      ),
    );
  }
}
