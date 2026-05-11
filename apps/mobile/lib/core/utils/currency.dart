/// Currency formatting for PKR with Pakistani locale grouping.
library;
import 'package:intl/intl.dart';

String fmtPkr(double amount) {
  return 'PKR ${NumberFormat('#,##0', 'en_PK').format(amount.round())}';
}

String fmtPkrDecimal(double amount) {
  return 'PKR ${NumberFormat('#,##0.00', 'en_PK').format(amount)}';
}

String formatPkr(double amount) => fmtPkr(amount);
