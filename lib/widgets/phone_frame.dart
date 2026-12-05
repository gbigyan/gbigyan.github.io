import 'package:material_ui/material_ui.dart';

/// A simple phone body around [screen]. Swap [screen] for a screenshot,
/// a video, or a live Flutter web build of the app later.
class PhoneFrame extends StatelessWidget {
  const PhoneFrame({super.key, required this.screen, this.width = 260});

  final Widget screen;
  final double width;

  @override
  Widget build(BuildContext context) {
    final radius = width * 0.15;
    final bezel = width * 0.035;
    return SizedBox(
      width: width,
      child: AspectRatio(
        aspectRatio: 9 / 19.5,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: const Color(0xFF0A0B0E),
            borderRadius: BorderRadius.circular(radius),
            border: Border.all(color: const Color(0xFF2A2E37), width: 1.5),
            boxShadow: const [
              BoxShadow(
                color: Color(0x66000000),
                blurRadius: 40,
                offset: Offset(0, 24),
              ),
            ],
          ),
          child: Padding(
            padding: EdgeInsets.all(bezel),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(radius - bezel),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  screen,
                  // Camera cut-out.
                  Align(
                    alignment: const Alignment(0, -0.965),
                    child: Container(
                      width: width * 0.28,
                      height: width * 0.085,
                      decoration: BoxDecoration(
                        color: Colors.black,
                        borderRadius: BorderRadius.circular(999),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Placeholder app screen: gradient header and a few content blocks.
class PlaceholderAppScreen extends StatelessWidget {
  const PlaceholderAppScreen({
    super.key,
    required this.name,
    required this.colors,
  });

  final String name;
  final List<Color> colors;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    Widget block(double height, {double opacity = 0.08}) => Container(
      height: height,
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: opacity),
        borderRadius: BorderRadius.circular(12),
      ),
    );
    return ColoredBox(
      color: const Color(0xFF111318),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.fromLTRB(18, 48, 18, 22),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: colors,
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  name,
                  style: theme.textTheme.titleLarge?.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 4),
                Container(
                  width: 90,
                  height: 8,
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.5),
                    borderRadius: BorderRadius.circular(4),
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  block(84, opacity: 0.1),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(child: block(64)),
                      const SizedBox(width: 10),
                      Expanded(child: block(64)),
                    ],
                  ),
                  const SizedBox(height: 10),
                  block(40),
                  const SizedBox(height: 10),
                  block(40),
                  const Spacer(),
                  Container(
                    height: 44,
                    decoration: BoxDecoration(
                      gradient: LinearGradient(colors: colors),
                      borderRadius: BorderRadius.circular(22),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
