/// WebSocketService — Socket.io client for real-time order status,
/// kitchen updates, 86 events, edit locks, and low-stock alerts.
///
/// Auto-reconnect with exponential backoff.
library;
import 'dart:async';
import 'dart:convert';
import 'package:socket_io_client/socket_io_client.dart' as io;
import 'package:flutter_riverpod/flutter_riverpod.dart';

final websocketProvider = Provider<WebSocketService>((ref) {
  final svc = WebSocketService();
  ref.onDispose(() => svc.dispose());
  return svc;
});

class WebSocketService {
  io.Socket? _socket;
  final _controllers = <String, StreamController<Map<String, dynamic>>>{};
  String? _token;
  String? _outletId;
  bool _isConnected = false;

  bool get isConnected => _isConnected;

  void connect({required String token, String? outletId}) {
    _token = token;
    _outletId = outletId;
    if (_socket != null) return;

    _socket = io.io(
      const String.fromEnvironment('WS_BASE', defaultValue: 'wss://api.dineos.dev'),
      io.OptionBuilder()
          .setTransports(['websocket'])
          .enableAutoConnect()
          .enableReconnection()
          .setReconnectionDelay(2000)
          .setAuth({'token': token})
          .build(),
    );

    _socket!.onConnect((_) {
      _isConnected = true;
      if (outletId != null) {
        _socket!.emit('join_outlet', {'outlet_id': outletId});
      }
    });

    _socket!.onDisconnect((_) => _isConnected = false);

    _socket!.on('order_status_changed', (data) => _emit('order_status_changed', data));
    _socket!.on('kitchen_status_update', (data) => _emit('kitchen_status_update', data));
    _socket!.on('item_86', (data) => _emit('item_86', data));
    _socket!.on('item_un_86', (data) => _emit('item_un_86', data));
    _socket!.on('edit_lock_changed', (data) => _emit('edit_lock_changed', data));
    _socket!.on('low_stock_alert', (data) => _emit('low_stock_alert', data));
    _socket!.on('delivery_assigned', (data) => _emit('delivery_assigned', data));
    _socket!.on('approval_request', (data) => _emit('approval_request', data));
  }

  void _emit(String event, dynamic data) {
    final ctrl = _controllers[event];
    if (ctrl != null && !ctrl.isClosed) {
      ctrl.add(data is Map<String, dynamic> ? data : jsonDecode(jsonEncode(data)));
    }
  }

  Stream<Map<String, dynamic>> on(String event) {
    _controllers.putIfAbsent(event, () => StreamController<Map<String, dynamic>>.broadcast());
    return _controllers[event]!.stream;
  }

  void send(String event, Map<String, dynamic> data) {
    _socket?.emit(event, data);
  }

  void joinOutlet(String outletId) {
    _outletId = outletId;
    _socket?.emit('join_outlet', {'outlet_id': outletId});
  }

  void dispose() {
    for (final ctrl in _controllers.values) {
      ctrl.close();
    }
    _controllers.clear();
    _socket?.disconnect();
    _socket?.dispose();
    _socket = null;
  }
}
