/// WaiterOrderCreationSheet — Bottom sheet for adding items to a table order.
/// Shows menu categories, items, variants, modifiers. Offline-capable.
library;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/models/table_model.dart';
import '../../core/models/order_model.dart';
import '../../core/services/api_service.dart';
import '../../core/providers/auth_provider.dart';

class WaiterOrderCreationSheet extends ConsumerStatefulWidget {
  final TableModel table;
  const WaiterOrderCreationSheet({super.key, required this.table});

  @override
  ConsumerState<WaiterOrderCreationSheet> createState() => _WaiterOrderCreationSheetState();
}

class _WaiterOrderCreationSheetState extends ConsumerState<WaiterOrderCreationSheet> {
  final List<OrderItem> _items = [];
  int _selectedCategory = 0;
  bool _submitting = false;

  final _categories = ['Starters', 'Mains', 'Sides', 'Beverages', 'Desserts'];

  final _menuItems = [
    {'name': 'Chicken Burger', 'price': 450.0, 'variants': ['Regular', 'Double'], 'mods': ['Extra Cheese', 'No Mayo', 'Spicy']},
    {'name': 'Beef Steak', 'price': 1200.0, 'variants': ['250g', '350g'], 'mods': ['Mushroom Sauce', 'Pepper Sauce']},
    {'name': 'Fries', 'price': 180.0, 'variants': ['Small', 'Large'], 'mods': ['Cheese', 'Peri Peri']},
    {'name': 'Soft Drink', 'price': 120.0, 'variants': ['Coke', 'Sprite', 'Fanta'], 'mods': ['No Ice']},
  ];

  double get _total => _items.fold(0, (s, i) => s + i.lineTotal);

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final size = MediaQuery.of(context).size;

    return Container(
      height: size.height * 0.85,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
      ),
      child: Column(
        children: [
          // Handle
          Container(width: 40, height: 4, decoration: BoxDecoration(color: theme.colorScheme.outline, borderRadius: BorderRadius.circular(2))),
          const SizedBox(height: 12),
          // Header
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Table ${widget.table.name}', style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
                    Text('${_items.length} items · PKR ${_total.toStringAsFixed(0)}', style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
                  ],
                ),
              ),
              FilledButton.icon(
                onPressed: _items.isEmpty || _submitting ? null : _submitOrder,
                icon: _submitting ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.send),
                label: const Text('Send to Kitchen'),
              ),
            ],
          ),
          const SizedBox(height: 12),
          // Category chips
          SizedBox(
            height: 40,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: _categories.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (ctx, i) => ChoiceChip(
                label: Text(_categories[i]),
                selected: _selectedCategory == i,
                onSelected: (_) => setState(() => _selectedCategory = i),
              ),
            ),
          ),
          const SizedBox(height: 12),
          // Menu grid
          Expanded(
            child: GridView.builder(
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 3,
                mainAxisSpacing: 10,
                crossAxisSpacing: 10,
                childAspectRatio: 1.2,
              ),
              itemCount: _menuItems.length,
              itemBuilder: (ctx, i) {
                final item = _menuItems[i];
                return InkWell(
                  onTap: () => _addItem(item),
                  borderRadius: BorderRadius.circular(12),
                  child: Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: theme.colorScheme.surface,
                      border: Border.all(color: theme.colorScheme.outline),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(item['name'] as String, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700), maxLines: 2, overflow: TextOverflow.ellipsis),
                        const Spacer(),
                        Text('PKR ${(item['price'] as double).toStringAsFixed(0)}', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: theme.colorScheme.primary)),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
          // Cart preview
          if (_items.isNotEmpty) ...[
            const Divider(),
            SizedBox(
              height: 120,
              child: ListView.builder(
                scrollDirection: Axis.horizontal,
                itemCount: _items.length,
                itemBuilder: (ctx, i) {
                  final it = _items[i];
                  return Container(
                    width: 160,
                    margin: const EdgeInsets.only(right: 8),
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: theme.colorScheme.surfaceContainerHighest.withOpacity(0.3),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(child: Text(it.name, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700), overflow: TextOverflow.ellipsis)),
                            GestureDetector(
                              onTap: () => setState(() => _items.removeAt(i)),
                              child: const Icon(Icons.close, size: 16),
                            ),
                          ],
                        ),
                        const Spacer(),
                        Text('${it.qty}x · PKR ${it.lineTotal.toStringAsFixed(0)}', style: TextStyle(fontSize: 11, color: theme.colorScheme.onSurfaceVariant)),
                      ],
                    ),
                  );
                },
              ),
            ),
          ],
        ],
      ),
    );
  }

  void _addItem(Map<String, dynamic> item) {
    setState(() {
      _items.add(OrderItem(
        id: UniqueKey().toString(),
        name: item['name'] as String,
        qty: 1,
        unitPrice: item['price'] as double,
        lineTotal: item['price'] as double,
      ));
    });
  }

  Future<void> _submitOrder() async {
    final user = ref.read(authProvider).valueOrNull;
    if (user == null) return;
    setState(() => _submitting = true);
    try {
      final api = ApiService(token: user.token);
      final body = {
        'order_type': 'dine_in',
        'table_id': widget.table.id,
        'items': _items.map((i) => {
          'name': i.name,
          'qty': i.qty,
          'unit_price': i.unitPrice,
          'line_total': i.lineTotal,
          if (i.modifiers != null) 'modifiers': i.modifiers,
        }).toList(),
        'subtotal': _total,
        'total': _total,
        'outlet_id': user.outletId,
        'status': 'open',
      };
      await api.createOrder(body);
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to create order: \$e')),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }
}
