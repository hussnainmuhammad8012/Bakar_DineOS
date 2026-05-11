/// OwnerFinanceScreen — Branch-wise P&L, expenses, tax liabilities summary.
/// Read-only financial widgets with period selector.
library;
import 'package:flutter/material.dart';
import '../../core/utils/currency.dart';

class OwnerFinanceScreen extends StatefulWidget {
  const OwnerFinanceScreen({super.key});

  @override
  State<OwnerFinanceScreen> createState() => _OwnerFinanceScreenState();
}

class _OwnerFinanceScreenState extends State<OwnerFinanceScreen> {
  String _period = 'today';

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Financial Summary'),
        actions: [
          DropdownButton<String>(
            value: _period,
            underline: const SizedBox(),
            items: const [
              DropdownMenuItem(value: 'today', child: Text('Today')),
              DropdownMenuItem(value: 'week', child: Text('This Week')),
              DropdownMenuItem(value: 'month', child: Text('This Month')),
            ],
            onChanged: (v) { if (v != null) setState(() => _period = v); },
          ),
          const SizedBox(width: 12),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _FinanceSection(
            title: 'Revenue',
            rows: [
              _FinanceRow(label: 'Gross Sales', value: fmtPkr(128450)),
              _FinanceRow(label: 'Discounts', value: '-${fmtPkr(5200)}', negative: true),
              _FinanceRow(label: 'Net Revenue', value: fmtPkr(123250), bold: true),
            ],
          ),
          _FinanceSection(
            title: 'By Tender',
            rows: [
              _FinanceRow(label: 'Cash', value: fmtPkr(65400)),
              _FinanceRow(label: 'Card', value: fmtPkr(42300)),
              _FinanceRow(label: 'Wallet / QR', value: fmtPkr(15550)),
            ],
          ),
          _FinanceSection(
            title: 'Taxes',
            rows: [
              _FinanceRow(label: 'GST Collected', value: fmtPkr(18500)),
              _FinanceRow(label: 'Service Charge', value: fmtPkr(8200)),
            ],
          ),
          _FinanceSection(
            title: 'Expenses',
            rows: [
              _FinanceRow(label: 'Inventory COGS', value: fmtPkr(48200)),
              _FinanceRow(label: 'Staff Payroll', value: fmtPkr(35000)),
              _FinanceRow(label: 'Rent & Utilities', value: fmtPkr(18000)),
              _FinanceRow(label: 'Total Expenses', value: fmtPkr(101200), bold: true),
            ],
          ),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: const Color(0xFF1F7A4D).withOpacity(0.1),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFF1F7A4D).withOpacity(0.3)),
            ),
            child: Row(
              children: [
                const Text('Net Profit', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                const Spacer(),
                Text(fmtPkr(22050), style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: Color(0xFF22C55E))),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _FinanceSection extends StatelessWidget {
  final String title;
  final List<_FinanceRow> rows;
  const _FinanceSection({required this.title, required this.rows});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: theme.colorScheme.outline.withOpacity(0.3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(height: 10),
          ...rows,
        ],
      ),
    );
  }
}

class _FinanceRow extends StatelessWidget {
  final String label;
  final String value;
  final bool bold;
  final bool negative;
  const _FinanceRow({required this.label, required this.value, this.bold = false, this.negative = false});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Text(label, style: TextStyle(fontSize: 13, fontWeight: bold ? FontWeight.w700 : FontWeight.w500, color: Theme.of(context).colorScheme.onSurfaceVariant)),
          const Spacer(),
          Text(value, style: TextStyle(
            fontSize: 13,
            fontWeight: bold ? FontWeight.w800 : FontWeight.w600,
            color: negative ? const Color(0xFFDC3545) : null,
            fontFeatures: const [FontFeature.tabularFigures()],
          )),
        ],
      ),
    );
  }
}
