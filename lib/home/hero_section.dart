import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../content.dart';
import '../theme.dart';
import '../story/story_layout.dart';

/// The landing view's text. The avatar is drawn by the scene behind it, so
/// this only leaves room where the avatar stands.
class HeroSection extends StatelessWidget {
  const HeroSection({
    super.key,
    required this.layout,
    required this.onSeeWork,
    required this.onContact,
  });

  final StoryLayout layout;
  final VoidCallback onSeeWork;
  final VoidCallback onContact;

  @override
  Widget build(BuildContext context) {
    final size = layout.size;
    if (layout.wide) {
      return SizedBox(
        height: size.height,
        child: Stack(
          children: [
            Positioned(
              left: 64,
              width: math.min(size.width * 0.55, 640),
              top: 0,
              bottom: 0,
              child: Align(
                alignment: Alignment.centerLeft,
                child: _Intro(
                  wide: true,
                  onSeeWork: onSeeWork,
                  onContact: onContact,
                ),
              ),
            ),
            const Align(
              alignment: Alignment.bottomCenter,
              child: Padding(
                padding: EdgeInsets.only(bottom: 24),
                child: _ScrollHint(),
              ),
            ),
          ],
        ),
      );
    }

    // Narrow: avatar on top, text below. At least one screen tall; grows past
    // it if the text needs more room. Bottom padding keeps clear of the hint.
    return ConstrainedBox(
      constraints: BoxConstraints(minHeight: size.height),
      child: Stack(
        children: [
          SizedBox(
            width: size.width,
            child: Padding(
              padding: EdgeInsets.fromLTRB(24, layout.floorY + 24, 24, 96),
              child: _Intro(
                wide: false,
                onSeeWork: onSeeWork,
                onContact: onContact,
              ),
            ),
          ),
          const Positioned(
            left: 0,
            right: 0,
            bottom: 24,
            child: Center(child: _ScrollHint()),
          ),
        ],
      ),
    );
  }
}

class _Intro extends StatelessWidget {
  const _Intro({
    required this.wide,
    required this.onSeeWork,
    required this.onContact,
  });

  final bool wide;
  final VoidCallback onSeeWork;
  final VoidCallback onContact;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final align = wide ? CrossAxisAlignment.start : CrossAxisAlignment.center;
    final textAlign = wide ? TextAlign.start : TextAlign.center;

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: align,
      children: [
        Text(
          Profile.greeting,
          textAlign: textAlign,
          style: AppTheme.mono(
            theme.textTheme.titleMedium?.copyWith(color: scheme.primary),
          ),
        ),
        const SizedBox(height: 8),
        Text(
          Profile.name,
          textAlign: textAlign,
          style:
              (wide
                      ? theme.textTheme.displayLarge
                      : theme.textTheme.displaySmall)
                  ?.copyWith(fontWeight: FontWeight.w800, height: 1.05),
        ),
        const SizedBox(height: 12),
        Text(
          Profile.role,
          textAlign: textAlign,
          style: theme.textTheme.headlineSmall?.copyWith(
            color: scheme.onSurface.withValues(alpha: 0.85),
          ),
        ),
        const SizedBox(height: 20),
        ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 520),
          child: Text(
            Profile.tagline,
            textAlign: textAlign,
            style: theme.textTheme.bodyLarge?.copyWith(
              color: scheme.onSurface.withValues(alpha: 0.7),
              height: 1.5,
            ),
          ),
        ),
        const SizedBox(height: 32),
        Wrap(
          spacing: 12,
          runSpacing: 12,
          alignment: wide ? WrapAlignment.start : WrapAlignment.center,
          children: [
            FilledButton(
              onPressed: onSeeWork,
              child: const Text('See my work'),
            ),
            OutlinedButton(
              onPressed: onContact,
              child: const Text('Get in touch'),
            ),
          ],
        ),
      ],
    );
  }
}

class _ScrollHint extends StatefulWidget {
  const _ScrollHint();

  @override
  State<_ScrollHint> createState() => _ScrollHintState();
}

class _ScrollHintState extends State<_ScrollHint>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1200),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _controller.stop();
    } else if (!_controller.isAnimating) {
      _controller.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final color = Theme.of(context).colorScheme.onSurface
        .withValues(alpha: 0.6);
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          Profile.scrollHint,
          style: AppTheme.mono(
            Theme.of(context).textTheme.labelMedium?.copyWith(color: color),
          ),
        ),
        AnimatedBuilder(
          animation: _controller,
          builder: (context, child) => Transform.translate(
            offset: Offset(
              0,
              6 * Curves.easeInOut.transform(_controller.value),
            ),
            child: child,
          ),
          child: Icon(
            Icons.keyboard_arrow_down_rounded,
            color: color,
            size: 32,
          ),
        ),
      ],
    );
  }
}
