/**
 * OrderModel + OrderItem — shared across all role apps.
 */
import 'package:freezed_annotation/freezed_annotation.dart';

part 'order_model.freezed.dart';
part 'order_model.g.dart';

@freezed
class OrderModel with _$OrderModel {
  const factory OrderModel({
    required String id,
    required String orderNumber,
    required String orderType,
    String? tableId,
    String? tableName,
    String? customerName,
    String? customerPhone,
    required String status,
    required List<OrderItem> items,
    required double subtotal,
    double? discountAmount,
    double? taxAmount,
    required double total,
    double? tendered,
    double? changeDue,
    List<OrderTender>? tenders,
    required String outletId,
    String? assignedRiderId,
    String? deliveryAddress,
    String? deliveryNotes,
    bool? isCod,
    DateTime? createdAt,
    DateTime? updatedAt,
    int? version,
    String? editLockHolder,
    DateTime? editLockExpires,
  }) = _OrderModel;

  factory OrderModel.fromJson(Map<String, dynamic> json) => _$OrderModelFromJson(json);
}

@freezed
class OrderItem with _$OrderItem {
  const factory OrderItem({
    required String id,
    required String name,
    String? variant,
    required int qty,
    required double unitPrice,
    required double lineTotal,
    List<String>? modifiers,
    String? kitchenStatus,
    String? stationId,
    String? notes,
  }) = _OrderItem;

  factory OrderItem.fromJson(Map<String, dynamic> json) => _$OrderItemFromJson(json);
}

@freezed
class OrderTender with _$OrderTender {
  const factory OrderTender({
    required String method,
    required double amount,
  }) = _OrderTender;

  factory OrderTender.fromJson(Map<String, dynamic> json) => _$OrderTenderFromJson(json);
}
