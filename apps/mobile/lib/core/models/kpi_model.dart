/// KpiModel + AlertModel — shared for Manager and Owner dashboards.
/// Plain Dart (no code generation required).
library;

class KpiModel {
  final double todayRevenue;
  final double yesterdayRevenue;
  final int orderCount;
  final double avgTicket;
  final int voidCount;
  final double voidAmount;
  final double cashVariance;
  final int fbrPending;
  final int lowStockCount;
  final int activeOrders;
  final int staffOnShift;

  KpiModel({
    required this.todayRevenue,
    required this.yesterdayRevenue,
    required this.orderCount,
    required this.avgTicket,
    required this.voidCount,
    required this.voidAmount,
    required this.cashVariance,
    required this.fbrPending,
    required this.lowStockCount,
    required this.activeOrders,
    required this.staffOnShift,
  });

  factory KpiModel.fromJson(Map<String, dynamic> json) {
    return KpiModel(
      todayRevenue: (json['today_revenue'] as num? ?? 0).toDouble(),
      yesterdayRevenue: (json['yesterday_revenue'] as num? ?? 0).toDouble(),
      orderCount: (json['order_count'] as num? ?? 0).toInt(),
      avgTicket: (json['avg_ticket'] as num? ?? 0).toDouble(),
      voidCount: (json['void_count'] as num? ?? 0).toInt(),
      voidAmount: (json['void_amount'] as num? ?? 0).toDouble(),
      cashVariance: (json['cash_variance'] as num? ?? 0).toDouble(),
      fbrPending: (json['fbr_pending'] as num? ?? 0).toInt(),
      lowStockCount: (json['low_stock_count'] as num? ?? 0).toInt(),
      activeOrders: (json['active_orders'] as num? ?? 0).toInt(),
      staffOnShift: (json['staff_on_shift'] as num? ?? 0).toInt(),
    );
  }
}

class AlertModel {
  final String id;
  final String category;
  final String title;
  final String description;
  final String severity; // high, medium, low
  final String? outletId;
  final String? outletName;
  final DateTime createdAt;
  final bool? isRead;

  AlertModel({
    required this.id,
    required this.category,
    required this.title,
    required this.description,
    required this.severity,
    this.outletId,
    this.outletName,
    required this.createdAt,
    this.isRead,
  });

  factory AlertModel.fromJson(Map<String, dynamic> json) {
    return AlertModel(
      id: json['id'] as String? ?? '',
      category: json['category'] as String? ?? '',
      title: json['title'] as String? ?? '',
      description: json['description'] as String? ?? '',
      severity: json['severity'] as String? ?? 'low',
      outletId: json['outlet_id'] as String?,
      outletName: json['outlet_name'] as String?,
      createdAt: DateTime.tryParse(json['created_at'] as String) ?? DateTime.now(),
      isRead: json['is_read'] as bool?,
    );
  }
}
