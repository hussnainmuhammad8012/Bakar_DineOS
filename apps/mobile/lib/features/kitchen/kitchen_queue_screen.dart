/**
 * KitchenQueueScreen — Per-station ticket queue with large status buttons.
 * High-contrast, high-density layout optimized for wall-mounted tablets.
 * Elapsed timer, special notes, and 86 action per item.
 */
import 'package:flutter/material.dart';

class KitchenQueueScreen extends StatefulWidget {
  const KitchenQueueScreen({super.key});

  @override
  State<KitchenQueueScreen> createState() => _KitchenQueueScreenState();
}

class _KitchenQueueScreenState extends State<KitchenQueueScreen> {
  final List<_Ticket> _tickets = [
    _Ticket(id: '1', orderNumber: '1024', items: [
      _TicketItem(name: 'Chicken Burger', qty: 2, status: 'pending', notes: ['Extra cheese', 'No mayo']),
      _TicketItem(name: 'Fries', qty: 1, status: 'pending', notes: ['Peri Peri']),
    ]),
    _Ticket(id: '2', orderNumber: '1025', items: [
      _TicketItem(name: 'Beef Steak', qty: 1, status: 'preparing', notes: ['Medium rare', 'Mushroom sauce']),
    ]),
    _Ticket(id: '3', orderNumber: '1023', items: [
      _TicketItem(name: 'Soft Drink', qty: 3, status: 'ready', notes: []),
    ]),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        title: const Text('Kitchen Queue', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800)),
        actions: [
          Container(
            margin: const EdgeInsets.only(right: 16),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(color: const Color(0xFF22C55E).withOpacity(0.2), borderRadius: BorderRadius.circular(6), border: Border.all(color: const Color(0xFF22C55E))),
            child: const Text('GRILL STATION', style: TextStyle(color: Color(0xFF22C55E), fontWeight: FontWeight.w800, fontSize: 12)),
          ),
        ],
      ),
      body: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: _tickets.length,
        itemBuilder: (ctx, i) => _TicketCard(ticket: _tickets[i], onStatusChange: _onStatusChange),
      ),
    );
  }

  void _onStatusChange(String ticketId, int itemIndex, String newStatus) {
    setState(() {
      final t = _tickets.firstWhere((t) => t.id == ticketId);
      t.items[itemIndex] = t.items[itemIndex].copyWith(status: newStatus);
    });
  }
}

class _Ticket {
  final String id;
  final String orderNumber;
  List<_TicketItem> items;
  final DateTime receivedAt;
  _Ticket({required this.id, required this.orderNumber, required this.items}) : receivedAt = DateTime.now();
}

class _TicketItem {
  final String name;
  final int qty;
  final String status;
  final List<String> notes;
  _TicketItem({required this.name, required this.qty, required this.status, required this.notes});

  _TicketItem copyWith({String? status}) => _TicketItem(name: name, qty: qty, status: status ?? this.status, notes: notes);
}

class _TicketCard extends StatelessWidget {
  final _Ticket ticket;
  final void Function(String ticketId, int itemIndex, String status) onStatusChange;
  const _TicketCard({required this.ticket, required this.onStatusChange});

  @override
  Widget build(BuildContext context) {
    final elapsed = DateTime.now().difference(ticket.receivedAt);
    final elapsedStr = '${elapsed.inMinutes.toString().padLeft(2, '0')}:${(elapsed.inSeconds % 60).toString().padLeft(2, '0')}';

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF111111),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: Colors.white12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text('Order #${ticket.orderNumber}', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900, color: Colors.white)),
              const Spacer(),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(color: _elapsedColor(elapsed), borderRadius: BorderRadius.circular(6)),
                child: Text(elapsedStr, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: Colors.black)),
              ),
            ],
          ),
          const SizedBox(height: 12),
          ...ticket.items.asMap().entries.map((entry) {
            final idx = entry.key;
            final item = entry.value;
            return Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFF1A1A1A),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text('${item.qty}x', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: Colors.white)),
                      const SizedBox(width: 12),
                      Expanded(child: Text(item.name, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Colors.white))),
                    ],
                  ),
                  if (item.notes.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      children: item.notes.map((n) => Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(color: const Color(0xFFF59E0B).withOpacity(0.2), borderRadius: BorderRadius.circular(4)),
                        child: Text(n, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFFF59E0B))),
                      )).toList(),
                    ),
                  ],
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      _StatusBtn(label: 'PENDING', active: item.status == 'pending', color: const Color(0xFF6C757D), onTap: () => onStatusChange(ticket.id, idx, 'pending')),
                      const SizedBox(width: 8),
                      _StatusBtn(label: 'PREPARING', active: item.status == 'preparing', color: const Color(0xFF3B82F6), onTap: () => onStatusChange(ticket.id, idx, 'preparing')),
                      const SizedBox(width: 8),
                      _StatusBtn(label: 'READY', active: item.status == 'ready', color: const Color(0xFF22C55E), onTap: () => onStatusChange(ticket.id, idx, 'ready')),
                      const SizedBox(width: 8),
                      _StatusBtn(label: 'SERVED', active: item.status == 'served', color: const Color(0xFF0EA5E9), onTap: () => onStatusChange(ticket.id, idx, 'served')),
                      const Spacer(),
                      IconButton(
                        onPressed: () {},
                        icon: const Icon(Icons.block, color: Color(0xFFDC3545)),
                        tooltip: 'Mark 86 (Out of Stock)',
                      ),
                    ],
                  ),
                ],
              ),
            );
          }),
        ],
      ),
    );
  }

  Color _elapsedColor(Duration d) {
    if (d.inMinutes < 5) return const Color(0xFF22C55E);
    if (d.inMinutes < 10) return const Color(0xFFF59E0B);
    return const Color(0xFFDC3545);
  }
}

class _StatusBtn extends StatelessWidget {
  final String label;
  final bool active;
  final Color color;
  final VoidCallback onTap;
  const _StatusBtn({required this.label, required this.active, required this.color, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          color: active ? color : color.withOpacity(0.1),
          borderRadius: BorderRadius.circular(6),
          border: Border.all(color: color),
        ),
        child: Text(
          label,
          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: active ? Colors.black : color),
        ),
      ),
    );
  }
}
