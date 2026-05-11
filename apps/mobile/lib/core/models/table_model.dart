/// TableModel — floor layout element for Waiter App.
/// Plain Dart (no code generation required).
library;

class TableModel {
  final String id;
  final String name;
  final String status; // available, occupied, reserved, cleaning, waiting_payment
  final int capacity;
  final int floor;
  final String hall;
  final int? currentCovers;
  final String? currentOrderId;
  final String? currentOrderNumber;
  final DateTime? occupiedAt;
  final String? assignedWaiterId;

  TableModel({
    required this.id,
    required this.name,
    required this.status,
    required this.capacity,
    required this.floor,
    required this.hall,
    this.currentCovers,
    this.currentOrderId,
    this.currentOrderNumber,
    this.occupiedAt,
    this.assignedWaiterId,
  });

  factory TableModel.fromJson(Map<String, dynamic> json) {
    return TableModel(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      status: json['status'] as String? ?? 'available',
      capacity: (json['capacity'] as num? ?? 4).toInt(),
      floor: (json['floor'] as num? ?? 1).toInt(),
      hall: json['hall'] as String? ?? '',
      currentCovers: (json['current_covers'] as num?)?.toInt(),
      currentOrderId: json['current_order_id'] as String?,
      currentOrderNumber: json['current_order_number'] as String?,
      occupiedAt: json['occupied_at'] != null ? DateTime.tryParse(json['occupied_at'] as String) : null,
      assignedWaiterId: json['assigned_waiter_id'] as String?,
    );
  }
}
