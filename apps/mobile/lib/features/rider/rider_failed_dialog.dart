/// RiderFailedDialog — Dialog for recording a failed delivery reason.
library;
import 'package:flutter/material.dart';

class RiderFailedDialog extends StatefulWidget {
  const RiderFailedDialog({super.key});

  @override
  State<RiderFailedDialog> createState() => _RiderFailedDialogState();
}

class _RiderFailedDialogState extends State<RiderFailedDialog> {
  final _reasons = ['Customer not available', 'Wrong address', 'Customer refused', 'Restaurant issue', 'Other'];
  String? _selectedReason;
  final _otherController = TextEditingController();

  @override
  void dispose() {
    _otherController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Failed Delivery'),
      content: StatefulBuilder(
        builder: (_, setState) => Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ..._reasons.map((r) => RadioListTile<String>(
              title: Text(r),
              value: r,
              groupValue: _selectedReason,
              onChanged: (v) => setState(() => _selectedReason = v),
              contentPadding: EdgeInsets.zero,
            )),
            if (_selectedReason == 'Other')
              TextField(
                controller: _otherController,
                decoration: const InputDecoration(labelText: 'Specify reason'),
              ),
          ],
        ),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
        FilledButton(
          onPressed: _selectedReason == null
              ? null
              : () {
                  final reason = _selectedReason == 'Other' ? _otherController.text : _selectedReason!;
                  Navigator.pop(context, reason);
                },
          child: const Text('Confirm'),
        ),
      ],
    );
  }
}
