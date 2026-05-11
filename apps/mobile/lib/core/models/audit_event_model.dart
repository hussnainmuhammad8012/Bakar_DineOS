/**
 * AuditEventModel — for Auditor and Owner global audit views.
 */
import 'package:freezed_annotation/freezed_annotation.dart';

part 'audit_event_model.freezed.dart';
part 'audit_event_model.g.dart';

@freezed
class AuditEventModel with _$AuditEventModel {
  const factory AuditEventModel({
    required String id,
    required String eventType,
    required String actorName,
    String? actorId,
    String? targetId,
    String? targetType,
    required String details,
    String? outletId,
    String? outletName,
    required String severity, // info, warning, critical
    required DateTime createdAt,
    Map<String, dynamic>? metadata,
  }) = _AuditEventModel;

  factory AuditEventModel.fromJson(Map<String, dynamic> json) => _$AuditEventModelFromJson(json);
}
