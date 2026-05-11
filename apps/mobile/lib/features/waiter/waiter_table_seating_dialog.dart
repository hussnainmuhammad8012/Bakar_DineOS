/// WaiterTableSeatingDialog — Dialog for seating customers at a table.
library;
import 'package:flutter/material.dart';
import '../../core/models/table_model.dart';

class WaiterTableSeatingDialog extends StatefulWidget {
  final TableModel table;
  const WaiterTableSeatingDialog({super.key, required this.table});

  @override
  State<WaiterTableSeatingDialog> createState() => _WaiterTableSeatingDialogState();
}

class _WaiterTableSeatingDialogState extends State<WaiterTableSeatingDialog> {
  int _covers = 1;
  String _customerName = '';

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text('Seat at Table ${widget.table.name}'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              IconButton(
                icon: const Icon(Icons.remove_circle_outline),
                onPressed: _covers > 1 ? () => setState(() => _covers--) : null,
              ),
              Text('$_covers', style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w700)),
              IconButton(
                icon: const Icon(Icons.add_circle_outline),
                onPressed: _covers < widget.table.capacity ? () => setState(() => _covers++) : null,
              ),
            ],
          ),
          const SizedBox(height: 12),
          TextField(
            decoration: const InputDecoration(labelText: 'Customer Name (optional)'),
            onChanged: (v) => _customerName = v,
          ),
        ],
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
        FilledButton(
          onPressed: () => Navigator.pop(context, {'covers': _covers, 'customer_name': _customerName}),
          child: const Text('Seat'),
        ),
      ],
    );
  }
}
