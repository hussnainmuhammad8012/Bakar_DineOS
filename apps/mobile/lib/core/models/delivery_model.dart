/// DeliveryModel — scoped delivery order for Rider App.
/// Plain Dart (no code generation required).
library;

class DeliveryModel {
  final String id;
  final String orderId;
  final String orderNumber;
  final String customerName;
  final String customerPhone;
  final String deliveryAddress;
  final String? deliveryNotes;
  final double total;
  final double codAmount;
  final bool isCod;
  final String status; // assigned, accepted, picked_up, on_route, delivered, failed, returned
  final String? failureReason;
  final double? collectedCash;
  final DateTime? assignedAt;
  final DateTime? acceptedAt;
  final DateTime? pickedUpAt;
  final DateTime? deliveredAt;
  final String outletId;
  final String outletName;
  final List<DeliveryItem>? items;

  DeliveryModel({
    required this.id,
    required this.orderId,
    required this.orderNumber,
    required this.customerName,
    required this.customerPhone,
    required this.deliveryAddress,
    this.deliveryNotes,
    required this.total,
    required this.codAmount,
    required this.isCod,
    required this.status,
    this.failureReason,
    this.collectedCash,
    this.assignedAt,
    this.acceptedAt,
    this.pickedUpAt,
    this.deliveredAt,
    required this.outletId,
    required this.outletName,
    this.items,
  });

  factory DeliveryModel.fromJson(Map<String, dynamic> json) {
    return DeliveryModel(
      id: json['id'] as String? ?? '',
      orderId: json['order_id'] as String? ?? '',
      orderNumber: json['order_number'] as String? ?? '',
      customerName: json['customer_name'] as String? ?? '',
      customerPhone: json['customer_phone'] as String? ?? '',
      deliveryAddress: json['delivery_address'] as String? ?? '',
      deliveryNotes: json['delivery_notes'] as String?,
      total: (json['total'] as num? ?? 0).toDouble(),
      codAmount: (json['cod_amount'] as num? ?? 0).toDouble(),
      isCod: json['is_cod'] as bool? ?? false,
      status: json['status'] as String? ?? 'assigned',
      failureReason: json['failure_reason'] as String?,
      collectedCash: (json['collected_cash'] as num?)?.toDouble(),
      assignedAt: json['assigned_at'] != null ? DateTime.tryParse(json['assigned_at'] as String) : null,
      acceptedAt: json['accepted_at'] != null ? DateTime.tryParse(json['accepted_at'] as String) : null,
      pickedUpAt: json['picked_up_at'] != null ? DateTime.tryParse(json['picked_up_at'] as String) : null,
      deliveredAt: json['delivered_at'] != null ? DateTime.tryParse(json['delivered_at'] as String) : null,
      outletId: json['outlet_id'] as String? ?? '',
      outletName: json['outlet_name'] as String? ?? '',
      items: (json['items'] as List<dynamic>? ?? [])
          .map((e) => DeliveryItem.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

class DeliveryItem {
  final String name;
  final int qty;
  final String? variant;
  final List<String>? modifiers;

  DeliveryItem({required this.name, required this.qty, this.variant, this.modifiers});

  factory DeliveryItem.fromJson(Map<String, dynamic> json) {
    return DeliveryItem(
      name: json['name'] as String? ?? '',
      qty: (json['qty'] as num? ?? 1).toInt(),
      variant: json['variant'] as String?,
      modifiers: (json['modifiers'] as List<dynamic>? ?? []).map((e) => e.toString()).toList(),
    );
  }
}
