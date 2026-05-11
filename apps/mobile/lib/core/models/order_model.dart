/// OrderModel + OrderItem — shared across all role apps.
/// Plain Dart models (no code generation required).
library;
import 'package:flutter/material.dart';

class OrderModel {
  final String id;
  final String orderNumber;
  final String orderType;
  final String? tableId;
  final String? tableName;
  final String? customerName;
  final String? customerPhone;
  final String status;
  final List<OrderItem> items;
  final double subtotal;
  final double? discountAmount;
  final double? taxAmount;
  final double total;
  final double? tendered;
  final double? changeDue;
  final List<OrderTender>? tenders;
  final String outletId;
  final String? assignedRiderId;
  final String? deliveryAddress;
  final String? deliveryNotes;
  final bool? isCod;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final int? version;
  final String? editLockHolder;
  final DateTime? editLockExpires;

  OrderModel({
    required this.id,
    required this.orderNumber,
    required this.orderType,
    this.tableId,
    this.tableName,
    this.customerName,
    this.customerPhone,
    required this.status,
    required this.items,
    required this.subtotal,
    this.discountAmount,
    this.taxAmount,
    required this.total,
    this.tendered,
    this.changeDue,
    this.tenders,
    required this.outletId,
    this.assignedRiderId,
    this.deliveryAddress,
    this.deliveryNotes,
    this.isCod,
    this.createdAt,
    this.updatedAt,
    this.version,
    this.editLockHolder,
    this.editLockExpires,
  });

  factory OrderModel.fromJson(Map<String, dynamic> json) {
    return OrderModel(
      id: json['id'] as String? ?? '',
      orderNumber: json['order_number'] as String? ?? json['id'] as String? ?? '',
      orderType: json['order_type'] as String? ?? 'dine_in',
      tableId: json['table_id'] as String?,
      tableName: json['table_name'] as String?,
      customerName: json['customer_name'] as String?,
      customerPhone: json['customer_phone'] as String?,
      status: json['status'] as String? ?? 'open',
      items: (json['items'] as List<dynamic>? ?? [])
          .map((e) => OrderItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      subtotal: (json['subtotal'] as num? ?? 0).toDouble(),
      discountAmount: (json['discount_amount'] as num?)?.toDouble(),
      taxAmount: (json['tax_amount'] as num?)?.toDouble(),
      total: (json['total'] as num? ?? 0).toDouble(),
      tendered: (json['tendered'] as num?)?.toDouble(),
      changeDue: (json['change_due'] as num?)?.toDouble(),
      tenders: (json['tenders'] as List<dynamic>? ?? [])
          .map((e) => OrderTender.fromJson(e as Map<String, dynamic>))
          .toList()
          .cast<OrderTender>(),
      outletId: json['outlet_id'] as String? ?? '',
      assignedRiderId: json['assigned_rider_id'] as String?,
      deliveryAddress: json['delivery_address'] as String?,
      deliveryNotes: json['delivery_notes'] as String?,
      isCod: json['is_cod'] as bool?,
      createdAt: json['created_at'] != null ? DateTime.tryParse(json['created_at'] as String) : null,
      updatedAt: json['updated_at'] != null ? DateTime.tryParse(json['updated_at'] as String) : null,
      version: json['version'] as int?,
      editLockHolder: json['edit_lock_holder'] as String?,
      editLockExpires: json['edit_lock_expires'] != null ? DateTime.tryParse(json['edit_lock_expires'] as String) : null,
    );
  }
}

class OrderItem {
  final String id;
  final String name;
  final String? variant;
  final int qty;
  final double unitPrice;
  final double lineTotal;
  final List<String>? modifiers;
  final String? kitchenStatus;
  final String? stationId;
  final String? notes;

  OrderItem({
    required this.id,
    required this.name,
    this.variant,
    required this.qty,
    required this.unitPrice,
    required this.lineTotal,
    this.modifiers,
    this.kitchenStatus,
    this.stationId,
    this.notes,
  });

  factory OrderItem.fromJson(Map<String, dynamic> json) {
    return OrderItem(
      id: json['id'] as String? ?? UniqueKey().toString(),
      name: json['name'] as String? ?? '',
      variant: json['variant'] as String?,
      qty: (json['qty'] as num? ?? 1).toInt(),
      unitPrice: (json['unit_price'] as num? ?? 0).toDouble(),
      lineTotal: (json['line_total'] as num? ?? 0).toDouble(),
      modifiers: (json['modifiers'] as List<dynamic>? ?? []).map((e) => e.toString()).toList(),
      kitchenStatus: json['kitchen_status'] as String?,
      stationId: json['station_id'] as String?,
      notes: json['notes'] as String?,
    );
  }
}

class OrderTender {
  final String method;
  final double amount;

  OrderTender({required this.method, required this.amount});

  factory OrderTender.fromJson(Map<String, dynamic> json) {
    return OrderTender(
      method: json['method'] as String? ?? '',
      amount: (json['amount'] as num? ?? 0).toDouble(),
    );
  }
}

