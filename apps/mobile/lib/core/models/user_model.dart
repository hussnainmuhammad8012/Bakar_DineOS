/// UserModel — authenticated user with role keys and outlet scope.
/// Plain Dart (no code generation required).
library;

class UserModel {
  final String id;
  final String email;
  final String tenantId;
  final String fullName;
  final List<String> roleKeys;
  final String? outletId;
  final String? outletName;
  final String? token;
  final DateTime? expiresAt;

  UserModel({
    required this.id,
    required this.email,
    required this.tenantId,
    required this.fullName,
    required this.roleKeys,
    this.outletId,
    this.outletName,
    this.token,
    this.expiresAt,
  });

  factory UserModel.fromJson(Map<String, dynamic> json) {
    return UserModel(
      id: json['id'] as String? ?? '',
      email: json['email'] as String? ?? '',
      tenantId: json['tenant_id'] as String? ?? '',
      fullName: json['full_name'] as String? ?? '',
      roleKeys: (json['role_keys'] as List<dynamic>? ?? []).map((e) => e.toString()).toList(),
      outletId: json['outlet_id'] as String?,
      outletName: json['outlet_name'] as String?,
      token: json['token'] as String?,
      expiresAt: json['expires_at'] != null ? DateTime.tryParse(json['expires_at'] as String) : null,
    );
  }
}
