/// WaiterTableMergeDialog — Dialog for merging two tables.
library;
import 'package:flutter/material.dart';
import '../../core/models/table_model.dart';

class WaiterTableMergeDialog extends StatelessWidget {
  final TableModel primaryTable;
  final List<TableModel> occupiedTables;
  const WaiterTableMergeDialog({super.key, required this.primaryTable, required this.occupiedTables});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return AlertDialog(
      title: Text('Merge with ${primaryTable.name}'),
      content: SizedBox(
        width: double.maxFinite,
        child: occupiedTables.isEmpty
            ? const Text('No occupied tables to merge.')
            : ListView.builder(
                shrinkWrap: true,
                itemCount: occupiedTables.length,
                itemBuilder: (_, i) {
                  final t = occupiedTables[i];
                  return ListTile(
                    leading: Icon(Icons.merge_type, color: theme.colorScheme.primary),
                    title: Text(t.name),
                    subtitle: Text('Covers: ${t.currentCovers ?? 0}'),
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
