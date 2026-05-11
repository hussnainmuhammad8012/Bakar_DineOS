/**
 * UserModel — authenticated user with role keys and outlet scope.
 */
import 'package:freezed_annotation/freezed_annotation.dart';

part 'user_model.freezed.dart';
part 'user_model.g.dart';

@freezed
class UserModel with _$UserModel {
  const factory UserModel({
    required String id,
    required String email,
    required String tenantId,
    required String fullName,
    required List<String> roleKeys,
    String? outletId,
    String? outletName,
    String? token,
    DateTime? expiresAt,
  }) = _UserModel;

  factory UserModel.fromJson(Map<String, dynamic> json) => _$UserModelFromJson(json);
}
