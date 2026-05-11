/**
 * DeliveryModel — scoped delivery order for Rider App.
 */
import 'package:freezed_annotation/freezed_annotation.dart';

part 'delivery_model.freezed.dart';
part 'delivery_model.g.dart';

@freezed
class DeliveryModel with _$DeliveryModel {
  const factory DeliveryModel({
    required String id,
    required String orderId,
    required String orderNumber,
    required String customerName,
    required String customerPhone,
    required String deliveryAddress,
    String? deliveryNotes,
    required double total,
    required double codAmount,
    required bool isCod,
    required String status, // assigned, accepted, picked_up, on_route, delivered, failed, returned
    String? failureReason,
    double? collectedCash,
    DateTime? assignedAt,
    DateTime? acceptedAt,
    DateTime? pickedUpAt,
    DateTime? deliveredAt,
    required String outletId,
    required String outletName,
    List<DeliveryItem>? items,
  }) = _DeliveryModel;

  factory DeliveryModel.fromJson(Map<String, dynamic> json) => _$DeliveryModelFromJson(json);
}

@freezed
class DeliveryItem with _$DeliveryItem {
  const factory DeliveryItem({
    required String name,
    required int qty,
    String? variant,
    List<String>? modifiers,
  }) = _DeliveryItem;

  factory DeliveryItem.fromJson(Map<String, dynamic> json) => _$DeliveryItemFromJson(json);
}
