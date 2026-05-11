/**
 * KpiModel + AlertModel — shared for Manager and Owner dashboards.
 */
import 'package:freezed_annotation/freezed_annotation.dart';

part 'kpi_model.freezed.dart';
part 'kpi_model.g.dart';

@freezed
class KpiModel with _$KpiModel {
  const factory KpiModel({
    required double todayRevenue,
    required double yesterdayRevenue,
    required int orderCount,
    required double avgTicket,
    required int voidCount,
    required double voidAmount,
    required double cashVariance,
    required int fbrPending,
    required int lowStockCount,
    required int activeOrders,
    required int staffOnShift,
  }) = _KpiModel;

  factory KpiModel.fromJson(Map<String, dynamic> json) => _$KpiModelFromJson(json);
}

@freezed
class AlertModel with _$AlertModel {
  const factory AlertModel({
    required String id,
    required String category,
    required String title,
    required String description,
    required String severity, // high, medium, low
    String? outletId,
    String? outletName,
    required DateTime createdAt,
    bool? isRead,
  }) = _AlertModel;

  factory AlertModel.fromJson(Map<String, dynamic> json) => _$AlertModelFromJson(json);
}
