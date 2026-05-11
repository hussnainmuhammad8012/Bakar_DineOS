/// Date / time formatting utilities.
library;
import 'package:intl/intl.dart';

String fmtDateTime(DateTime d) {
  return DateFormat('dd MMM yyyy, hh:mm a', 'en_PK').format(d);
}

String fmtTime(DateTime d) {
  return DateFormat('hh:mm a', 'en_PK').format(d);
}

String fmtRelative(DateTime d) {
  final diff = DateTime.now().difference(d);
  if (diff.inMinutes < 1) return 'just now';
  if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
  if (diff.inHours < 24) return '${diff.inHours}h ${diff.inMinutes % 60}m ago';
  return '${diff.inDays}d ago';
}

String fmtDuration(Duration d) {
  final m = d.inMinutes;
  final s = d.inSeconds % 60;
  return '${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
}
