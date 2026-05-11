/**
 * TableModel — floor layout element for Waiter App.
 */
import 'package:freezed_annotation/freezed_annotation.dart';

part 'table_model.freezed.dart';
part 'table_model.g.dart';

@freezed
class TableModel with _$TableModel {
  const factory TableModel({
    required String id,
    required String name,
    required String status, // available, occupied, reserved, cleaning, waiting_payment
    required int capacity,
    required int floor,
    required String hall,
    int? currentCovers,
    String? currentOrderId,
    String? currentOrderNumber,
    DateTime? occupiedAt,
    String? assignedWaiterId,
  }) = _TableModel;

  factory TableModel.fromJson(Map<String, dynamic> json) => _$TableModelFromJson(json);
}
