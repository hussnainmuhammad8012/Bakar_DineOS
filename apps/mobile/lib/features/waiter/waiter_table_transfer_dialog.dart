/// WaiterTableTransferDialog — Dialog for transferring an order to another table.
library;
import 'package:flutter/material.dart';
import '../../core/models/table_model.dart';

class WaiterTableTransferDialog extends StatelessWidget {
  final TableModel fromTable;
  final List<TableModel> availableTables;
  const WaiterTableTransferDialog({super.key, required this.fromTable, required this.availableTables});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return AlertDialog(
      title: Text('Transfer from ${fromTable.name}'),
      content: SizedBox(
        width: double.maxFinite,
        child: ListView.builder(
          shrinkWrap: true,
          itemCount: availableTables.length,
          itemBuilder: (_, i) {
            final t = availableTables[i];
            return ListTile(
              leading: Icon(Icons.table_restaurant, color: theme.colorScheme.primary),
              title: Text(t.name),
              subtitle: Text('Capacity: ${t.capacity}'),
              onTap: () => Navigator.pop(context, t.id),
            );
          },
        ),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
      ],
    );
  }
}
