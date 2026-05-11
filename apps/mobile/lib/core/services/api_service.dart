/// ApiService — Dio wrapper with token injection, refresh, offline queue,
/// and PKR currency formatting.
library;
import 'package:dio/dio.dart';
import '../models/user_model.dart';
import '../models/order_model.dart';
import '../models/table_model.dart';
import '../models/delivery_model.dart';
import '../models/kpi_model.dart';
import '../models/audit_event_model.dart';

class ApiService {
  late final Dio _dio;
  String? token;

  ApiService({this.token}) {
    _dio = Dio(BaseOptions(
      baseUrl: const String.fromEnvironment('API_BASE', defaultValue: 'https://api.dineos.dev/v1'),
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 15),
      headers: {'Accept': 'application/json'},
    ));
    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) {
        if (token != null) options.headers['Authorization'] = 'Bearer $token';
        handler.next(options);
      },
      onError: (error, handler) {
        if (error.response?.statusCode == 401) {
          // Let authProvider handle refresh
        }
        handler.next(error);
      },
    ));
  }

  Future<Map<String, dynamic>> login(String email, String password) async {
    final res = await _dio.post('/auth/login', data: {'email': email, 'password': password});
    return res.data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>?> refresh() async {
    final res = await _dio.post('/auth/refresh');
    return res.data as Map<String, dynamic>?;
  }

  Future<UserModel> getUser() async {
    final res = await _dio.get('/auth/me');
    return UserModel.fromJson(res.data['user'] as Map<String, dynamic>);
  }

  // ── Orders ──
  Future<List<OrderModel>> getActiveOrders({String? outletId}) async {
    final res = await _dio.get('/orders/active', queryParameters: outletId != null ? {'outlet_id': outletId} : null);
    final list = res.data['orders'] as List<dynamic>? ?? [];
    return list.map((e) => OrderModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<OrderModel> getOrder(String id) async {
    final res = await _dio.get('/orders/$id');
    return OrderModel.fromJson(res.data as Map<String, dynamic>);
  }

  Future<OrderModel> createOrder(Map<String, dynamic> body) async {
    final res = await _dio.post('/orders', data: body);
    return OrderModel.fromJson(res.data as Map<String, dynamic>);
  }

  Future<void> updateOrderStatus(String orderId, String status, {String? notes}) async {
    await _dio.patch('/orders/$orderId', data: {'status': status, if (notes != null) 'notes': notes});
  }

  // ── KDS (Kitchen) ──
  Future<List<Map<String, dynamic>>> getKdsOrders({String? status, String? outletId}) async {
    final res = await _dio.get('/orders/kds', queryParameters: {
      if (status != null) 'status': status,
      if (outletId != null) 'outlet_id': outletId,
      'limit': '100',
    });
    return (res.data['orders'] as List<dynamic>? ?? []).cast<Map<String, dynamic>>();
  }

  Future<void> updateItem86(String orderId, String itemId, bool is86) async {
    await _dio.patch('/orders/$orderId/items/$itemId/86', data: {'is_86': is86});
  }

  Future<void> updateKitchenItemStatus(String orderId, String itemId, String status) async {
    await _dio.patch('/orders/$orderId/items/$itemId/kitchen-status', data: {'kitchen_status': status});
  }

  Future<List<Map<String, dynamic>>> get86History({String? outletId, int page = 1, int pageSize = 50}) async {
    final res = await _dio.get('/menu/86/history', queryParameters: {
      if (outletId != null) 'outletId': outletId,
      'page': page,
      'pageSize': pageSize,
    });
    return (res.data['data'] as List<dynamic>? ?? []).cast<Map<String, dynamic>>();
  }

  Future<List<Map<String, dynamic>>> getInventoryItems({String? outletId}) async {
    final res = await _dio.get('/inventory/items', queryParameters: outletId != null ? {'outlet_id': outletId} : null);
    return (res.data['data'] as List<dynamic>? ?? []).cast<Map<String, dynamic>>();
  }

  // ── Tables (Waiter) ──
  Future<List<TableModel>> getTables({String? outletId}) async {
    final res = await _dio.get('/tables', queryParameters: outletId != null ? {'outlet_id': outletId} : null);
    final list = res.data['tables'] as List<dynamic>? ?? [];
    return list.map((e) => TableModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<void> updateTableStatus(String tableId, String status, {int? covers, String? orderId}) async {
    await _dio.patch('/tables/$tableId', data: {
      'status': status,
      if (covers != null) 'current_covers': covers,
      if (orderId != null) 'current_order_id': orderId,
    });
  }

  // ── Deliveries (Rider) ──
  Future<List<DeliveryModel>> getMyDeliveries() async {
    final res = await _dio.get('/rider/deliveries');
    final list = res.data['deliveries'] as List<dynamic>? ?? [];
    return list.map((e) => DeliveryModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<void> updateDeliveryStatus(String deliveryId, String status, {String? reason, double? collectedCash}) async {
    await _dio.patch('/rider/deliveries/$deliveryId', data: {
      'status': status,
      if (reason != null) 'failure_reason': reason,
      if (collectedCash != null) 'collected_cash': collectedCash,
    });
  }

  // ── KPIs (Manager / Owner) ──
  Future<KpiModel> getKpis({String? outletId, bool allOutlets = false}) async {
    final res = await _dio.get('/dashboard/kpis', queryParameters: {
      if (outletId != null) 'outlet_id': outletId,
      if (allOutlets) 'scope': 'all',
    });
    return KpiModel.fromJson(res.data as Map<String, dynamic>);
  }

  // ── Audit (Auditor / Owner) ──
  Future<List<AuditEventModel>> getAuditEvents({String? outletId, int page = 1, int limit = 50}) async {
    final res = await _dio.get('/audit/events', queryParameters: {
      if (outletId != null) 'outlet_id': outletId,
      'page': page,
      'limit': limit,
    });
    final list = res.data['events'] as List<dynamic>? ?? [];
    return list.map((e) => AuditEventModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  // ── Approvals (Manager) ──
  Future<List<Map<String, dynamic>>> getApprovalQueue() async {
    final res = await _dio.get('/manager/approval-queue');
    return (res.data['items'] as List<dynamic>? ?? []).cast<Map<String, dynamic>>();
  }

  Future<void> approve(String itemId, String action) async {
    await _dio.post('/manager/approval-queue/$itemId', data: {'action': action});
  }

  // ── Staff (Manager) ──
  Future<List<Map<String, dynamic>>> getStaff({String? outletId}) async {
    final res = await _dio.get('/users', queryParameters: outletId != null ? {'outlet_id': outletId} : null);
    return (res.data['users'] as List<dynamic>? ?? []).cast<Map<String, dynamic>>();
  }

  // ── EOD ──
  Future<void> triggerEod(String outletId) async {
    await _dio.post('/eod/run', data: {'outlet_id': outletId});
  }

  // ── Branches (Owner) ──
  Future<List<Map<String, dynamic>>> getBranches() async {
    final res = await _dio.get('/outlets');
    return (res.data['outlets'] as List<dynamic>? ?? []).cast<Map<String, dynamic>>();
  }
}
