/// SoundAlerts — Lightweight KDS alert player using low-latency AssetSource.
library;
import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/foundation.dart' show Platform;

class SoundAlerts {
  static final AudioPlayer _player = AudioPlayer();
  static bool _initialized = false;

  static Future<void> init() async {
    if (_initialized) return;
    await _player.setReleaseMode(ReleaseMode.stop);
    _initialized = true;
  }

  static Future<void> playNewTicket() async {
    await init();
    if (Platform.isAndroid || Platform.isIOS) {
      try {
        await _player.play(AssetSource('sounds/new_ticket.mp3'));
      } catch (_) {
        // Asset not found; silently ignore
      }
    }
  }

  static Future<void> playBump() async {
    await init();
    if (Platform.isAndroid || Platform.isIOS) {
      try {
        await _player.play(AssetSource('sounds/bump.mp3'));
      } catch (_) {
        // Asset not found; silently ignore
      }
    }
  }

  static void dispose() {
    _player.dispose();
    _initialized = false;
  }
}
