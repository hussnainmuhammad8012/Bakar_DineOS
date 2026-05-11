/// AuthProvider — Riverpod async notifier for login state, token refresh,
/// biometric elevation, and role-based user session.
library;
import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../models/user_model.dart';
import '../services/api_service.dart';

final authProvider = AsyncNotifierProvider<AuthNotifier, UserModel?>(AuthNotifier.new);

const _storage = FlutterSecureStorage();

class AuthNotifier extends AsyncNotifier<UserModel?> {
  ApiService? _api;

  @override
  Future<UserModel?> build() async {
    final token = await _storage.read(key: 'access_token');
    if (token == null || token.isEmpty) return null;
    _api = ApiService(token: token);
    try {
      final user = await _api!.getUser();
      await _storage.write(key: 'access_token', value: token);
      return user;
    } catch (_) {
      await _storage.delete(key: 'access_token');
      return null;
    }
  }

  Future<void> login(String email, String password) async {
    state = const AsyncValue.loading();
    try {
      final res = await ApiService().login(email, password);
      final token = res['token'] as String;
      await _storage.write(key: 'access_token', value: token);
      _api = ApiService(token: token);
      final user = UserModel.fromJson(res['user'] as Map<String, dynamic>);
      state = AsyncValue.data(user);
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  Future<void> logout() async {
    await _storage.delete(key: 'access_token');
    _api = null;
    state = const AsyncValue.data(null);
  }

  Future<bool> refreshToken() async {
    try {
      final res = await _api?.refresh();
      if (res != null && res['token'] != null) {
        await _storage.write(key: 'access_token', value: res['token'] as String);
        return true;
      }
    } catch (_) {}
    return false;
  }

  String? get token => _api?.token;
  ApiService? get api => _api;
}
