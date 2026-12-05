import 'package:google_fonts/google_fonts.dart';
import 'package:material_ui/material_ui.dart';

/// Space Grotesk for headings, Inter for body text and buttons,
/// JetBrains Mono for small accent labels.
class AppTheme {
  static ThemeData dark() {
    final scheme = ColorScheme.fromSeed(
      seedColor: const Color(0xFF4F8CFF),
      brightness: Brightness.dark,
      surface: const Color(0xFF0E1117),
    );
    final base = ThemeData(colorScheme: scheme, useMaterial3: true);
    return base.copyWith(
      scaffoldBackgroundColor: scheme.surface,
      textTheme: _textTheme(base.textTheme),
    );
  }

  static TextTheme _textTheme(TextTheme base) {
    final body = GoogleFonts.interTextTheme(base);
    TextStyle heading(TextStyle? style) =>
        GoogleFonts.spaceGrotesk(textStyle: style, letterSpacing: -0.5);
    return body.copyWith(
      displayLarge: heading(body.displayLarge),
      displayMedium: heading(body.displayMedium),
      displaySmall: heading(body.displaySmall),
      headlineLarge: heading(body.headlineLarge),
      headlineMedium: heading(body.headlineMedium),
      headlineSmall: heading(body.headlineSmall),
    );
  }

  /// Monospace accent for small labels like "Hi, I'm" and "Next up".
  static TextStyle mono(TextStyle? style) =>
      GoogleFonts.jetBrainsMono(textStyle: style);
}
