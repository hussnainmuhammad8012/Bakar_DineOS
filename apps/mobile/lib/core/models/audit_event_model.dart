/// AuditEventModel — for Auditor and Owner global audit views.
/// Plain Dart (no code generation required).
library;

class AuditEventModel {
  final String id;
  final String eventType;
  final String actorName;
  final String? actorId;
  final String? targetId;
  final String? targetType;
  final String details;
  final String? outletId;
  final String? outletName;
  final String severity; // info, warning, critical
  final DateTime createdAt;
  final Map<String, dynamic>? metadata;

  AuditEventModel({
    required this.id,
    required this.eventType,
    required this.actorName,
    this.actorId,
    this.targetId,
    this.targetType,
    required this.details,
    this.outletId,
    this.outletName,
    required this.severity,
    required this.createdAt,
    this.metadata,
  });

  factory AuditEventModel.fromJson(Map<String, dynamic> json) {
    return AuditEventModel(
      id: json['id'] as String? ?? '',
      eventType: json['event_type'] as String? ?? '',
      actorName: json['actor_name'] as String? ?? '',
      actorId: json['actor_id'] as String?,
      targetId: json['target_id'] as String?,
      targetType: json['target_type'] as String?,
      details: json['details'] as String? ?? '',
      outletId: json['outlet_id'] as String?,
      outletName: json['outlet_name'] as String?,
      severity: json['severity'] as String? ?? 'info',
      createdAt: DateTime.tryParse(json['created_at'] as String) ?? DateTime.now(),
      metadata: json['metadata'] as Map<String, dynamic>?,
    );
  }
}
