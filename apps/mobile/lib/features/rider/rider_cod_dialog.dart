/// RiderCodDialog — Dialog for recording COD cash collection.
library;
import 'package:flutter/material.dart';
import '../../core/utils/currency.dart';

class RiderCodDialog extends StatefulWidget {
  final double expectedAmount;
  const RiderCodDialog({super.key, required this.expectedAmount});

  @override
  State<RiderCodDialog> createState() => _RiderCodDialogState();
}

class _RiderCodDialogState extends State<RiderCodDialog> {
  double? _collected;

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('COD Collection'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Expected: ${fmtPkr(widget.expectedAmount)}', style: const TextStyle(fontWeight: FontWeight.w600)),
          const SizedBox(height: 12),
          TextField(
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(labelText: 'Cash Collected (PKR)'),
            onChanged: (v) => _collected = double.tryParse(v),
          ),
        ],
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
        FilledButton(
          onPressed: () => Navigator.pop(context, _collected),
          child: const Text('Confirm'),
        ),
      ],
    );
  }
}
