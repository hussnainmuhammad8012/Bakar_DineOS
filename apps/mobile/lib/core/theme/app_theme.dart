/**
 * AppTheme — DineOS Flutter Design System
 * Maps DESIGN_GUIDE.md §3 semantic tokens to Flutter ColorScheme + extensions.
 *
 * Light / Dark themes with brand accent, high-contrast KDS variant.
 */
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

extension AppColorScheme on ColorScheme {
  Color get textSecondary => onSurfaceVariant;
  Color get brandAccent => secondary;
}

class AppTheme {
  AppTheme._();

  static final TextTheme _baseText = GoogleFonts.interTextTheme();

  static ThemeData get light => _build(
    brightness: Brightness.light,
    primary: const Color(0xFF1A73E8),
    onPrimary: Colors.white,
    success: const Color(0xFF28A745),
    warning: const Color(0xFFFFC107),
    danger: const Color(0xFFDC3545),
    background: const Color(0xFFF8F9FA),
    surface: Colors.white,
    surfaceMuted: const Color(0xFFF1F3F5),
    border: const Color(0xFFE9ECEF),
    textPrimary: const Color(0xFF212529),
    textSecondary: const Color(0xFF6C757D),
    brandAccent: const Color(0xFFFF6B35),
  );

  static ThemeData get dark => _build(
    brightness: Brightness.dark,
    primary: const Color(0xFF3B82F6),
    onPrimary: Colors.white,
    success: const Color(0xFF22C55E),
    warning: const Color(0xFFF59E0B),
    danger: const Color(0xFFEF4444),
    background: const Color(0xFF121826),
    surface: const Color(0xFF1A2234),
    surfaceMuted: const Color(0xFF243047),
    border: const Color(0xFF2D3B55),
    textPrimary: const Color(0xFFF8FAFC),
    textSecondary: const Color(0xFF94A3B8),
    brandAccent: const Color(0xFFFB923C),
  );

  /// High-contrast KDS theme for fluorescent-lit kitchen environments.
  static ThemeData get kds => ThemeData(
    brightness: Brightness.dark,
    useMaterial3: true,
    scaffoldBackgroundColor: Colors.black,
    colorScheme: const ColorScheme.dark(
      primary: Color(0xFF22C55E),
      onPrimary: Colors.black,
      secondary: Color(0xFFF59E0B),
      onSecondary: Colors.black,
      error: Color(0xFFEF4444),
      surface: Color(0xFF0A0A0A),
      onSurface: Colors.white,
      background: Colors.black,
    ),
    textTheme: GoogleFonts.interTextTheme(const TextTheme(
      displayLarge: TextStyle(fontSize: 48, fontWeight: FontWeight.w900, color: Colors.white),
      headlineLarge: TextStyle(fontSize: 32, fontWeight: FontWeight.w800, color: Colors.white),
      titleLarge: TextStyle(fontSize: 24, fontWeight: FontWeight.w700, color: Colors.white),
      bodyLarge: TextStyle(fontSize: 18, fontWeight: FontWeight.w600, color: Colors.white),
      bodyMedium: TextStyle(fontSize: 16, fontWeight: FontWeight.w500, color: Colors.white70),
      labelLarge: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: Colors.white),
    )),
    cardTheme: CardTheme(
      color: const Color(0xFF111111),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      elevation: 0,
    ),
  );

  static ThemeData _build({
    required Brightness brightness,
    required Color primary,
    required Color onPrimary,
    required Color success,
    required Color warning,
    required Color danger,
    required Color background,
    required Color surface,
    required Color surfaceMuted,
    required Color border,
    required Color textPrimary,
    required Color textSecondary,
    required Color brandAccent,
  }) {
    final isDark = brightness == Brightness.dark;
    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      scaffoldBackgroundColor: background,
      colorScheme: ColorScheme(
        brightness: brightness,
        primary: primary,
        onPrimary: onPrimary,
        secondary: brandAccent,
        onSecondary: Colors.black,
        error: danger,
        onError: Colors.white,
        surface: surface,
        onSurface: textPrimary,
        background: background,
        onBackground: textPrimary,
        surfaceVariant: surfaceMuted,
        outline: border,
      ),
      textTheme: _baseText.apply(
        bodyColor: textPrimary,
        displayColor: textPrimary,
      ),
      cardTheme: CardTheme(
        color: surface,
        elevation: 0,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: surface,
        foregroundColor: textPrimary,
        elevation: 0,
        centerTitle: true,
        titleTextStyle: GoogleFonts.inter(fontSize: 18, fontWeight: FontWeight.w700, color: textPrimary),
      ),
      bottomNavigationBarTheme: BottomNavigationBarThemeData(
        backgroundColor: surface,
        selectedItemColor: primary,
        unselectedItemColor: textSecondary,
        type: BottomNavigationBarType.fixed,
        elevation: 8,
      ),
      floatingActionButtonTheme: FloatingActionButtonThemeData(
        backgroundColor: primary,
        foregroundColor: onPrimary,
        elevation: 4,
      ),
      dividerTheme: DividerThemeData(color: border, thickness: 1),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: surfaceMuted,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: BorderSide(color: border)),
        enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: BorderSide(color: border)),
        focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: BorderSide(color: primary, width: 2)),
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: primary,
          foregroundColor: onPrimary,
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          textStyle: GoogleFonts.inter(fontSize: 14, fontWeight: FontWeight.w700),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: textPrimary,
          side: BorderSide(color: border),
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          textStyle: GoogleFonts.inter(fontSize: 14, fontWeight: FontWeight.w600),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: surfaceMuted,
        selectedColor: primary.withOpacity(0.15),
        labelStyle: GoogleFonts.inter(fontSize: 12, fontWeight: FontWeight.w600),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        side: BorderSide(color: border),
      ),
    );
  }
}
