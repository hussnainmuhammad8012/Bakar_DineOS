/**
 * KitchenEightySixScreen — Out-of-stock items with reason and revert action.
 */
import 'package:flutter/material.dart';

class KitchenEightySixScreen extends StatefulWidget {
  const KitchenEightySixScreen({super.key});

  @override
  State<KitchenEightySixScreen> createState() => _KitchenEightySixScreenState();
}

class _KitchenEightySixScreenState extends State<KitchenEightySixScreen> {
  final _items = [
    _EightySixItem(name: 'Beef Burger', station: 'Grill', reason: 'Raw material shortage', triggeredAt: '10:30 AM'),
    _EightySixItem(name: 'Chicken Wings', station: 'Fry', reason: 'Stock finished', triggeredAt: '09:15 AM'),
  ];

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        elevation: 0,
        title: const Text('Item 86', style: TextStyle(fontWeight: FontWeight.w700)),
      ),
      body: _items.isEmpty
          ? const Center(
              child: Text('No items are currently 86’d', style: TextStyle(color: Colors.white54)),
            )
          : ListView.builder(
              padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 12),
              itemCount: _items.length,
              itemBuilder: (context, index) {
                final item = _items[index];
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
                            Text(item.name, style: theme.textTheme.bodyLarge?.copyWith(color: Colors.white, fontWeight: FontWeight.w700)),
                            const SizedBox(height: 4),
                            Text('${item.station} • ${item.reason}', style: theme.textTheme.bodySmall?.copyWith(color: Colors.white70)),
                            const SizedBox(height: 4),
                            Text('Since ${item.triggeredAt}', style: theme.textTheme.bodySmall?.copyWith(color: Colors.white54)),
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
                        onPressed: () {
                          setState(() => _items.removeAt(index));
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text('${item.name} restored'), backgroundColor: const Color(0xFF22C55E)),
                          );
                        },
                        child: const Text('Restore'),
                      ),
                    ],
                  ),
                );
              },
            ),
    );
  }
}

class _EightySixItem {
  final String name;
  final String station;
  final String reason;
  final String triggeredAt;
  _EightySixItem({required this.name, required this.station, required this.reason, required this.triggeredAt});
}
