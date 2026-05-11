/**
 * KitchenHistoryScreen — Completed tickets with timestamps and station filter.
 */
import 'package:flutter/material.dart';

class KitchenHistoryScreen extends StatelessWidget {
  const KitchenHistoryScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    final history = [
      _HistoryItem(ticket: '#1042', items: 4, station: 'Grill', elapsed: '12m', completedAt: '11:45 AM'),
      _HistoryItem(ticket: '#1041', items: 2, station: 'Fry', elapsed: '8m', completedAt: '11:38 AM'),
      _HistoryItem(ticket: '#1040', items: 6, station: 'Grill', elapsed: '18m', completedAt: '11:30 AM'),
      _HistoryItem(ticket: '#1039', items: 3, station: 'Cold', elapsed: '5m', completedAt: '11:22 AM'),
      _HistoryItem(ticket: '#1038', items: 5, station: 'Fry', elapsed: '14m', completedAt: '11:15 AM'),
    ];

    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        elevation: 0,
        title: const Text('History', style: TextStyle(fontWeight: FontWeight.w700)),
        actions: [
          DropdownButton<String>(
            dropdownColor: const Color(0xFF111111),
            value: 'All',
            items: ['All', 'Grill', 'Fry', 'Cold'].map((s) => DropdownMenuItem(
              value: s,
              child: Text(s, style: const TextStyle(color: Colors.white, fontSize: 14)),
            )).toList(),
            onChanged: (_) {},
            underline: const SizedBox.shrink(),
          ),
          const SizedBox(width: 12),
        ],
      ),
      body: ListView.builder(
        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 12),
        itemCount: history.length,
        itemBuilder: (context, index) {
          final item = history[index];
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
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(item.ticket, style: theme.textTheme.titleMedium?.copyWith(color: Colors.white, fontWeight: FontWeight.w700)),
                      const SizedBox(height: 4),
                      Text('${item.items} items • ${item.station}', style: theme.textTheme.bodySmall?.copyWith(color: Colors.white70)),
                    ],
                  ),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(item.completedAt, style: theme.textTheme.bodySmall?.copyWith(color: Colors.white54)),
                    const SizedBox(height: 4),
                    Text('${item.elapsed}', style: theme.textTheme.bodySmall?.copyWith(color: const Color(0xFF22C55E), fontWeight: FontWeight.w700)),
                  ],
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _HistoryItem {
  final String ticket;
  final int items;
  final String station;
  final String elapsed;
  final String completedAt;
  _HistoryItem({required this.ticket, required this.items, required this.station, required this.elapsed, required this.completedAt});
}
