import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../content.dart';
import '../sections/contact_section.dart';
import '../sections/expertise_section.dart';
import '../sections/pipeline_section.dart';
import '../sections/projects_section.dart';
import '../story/scene_view.dart';
import '../story/story_layout.dart';
import '../story/story_timeline.dart';
import 'hero_section.dart';
import 'top_bar.dart';

/// One long scrolling page.
///
/// The scene (avatar, desk) is a fixed layer behind the scrolling content.
/// For the first [StoryLayout.storyLength] pixels of scroll it stays pinned
/// and plays the walk-to-desk story; after that it scrolls away with the page
/// and the regular sections follow: expertise, process, work, contact.
class HomePage extends StatefulWidget {
  const HomePage({super.key});

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage>
    with SingleTickerProviderStateMixin {
  final _scroll = ScrollController();
  final _expertiseKey = GlobalKey();
  final _processKey = GlobalKey();
  final _workKey = GlobalKey();
  final _contactKey = GlobalKey();
  final _time = ValueNotifier<double>(0);
  late final _ticker = createTicker(
    (elapsed) => _time.value = elapsed.inMicroseconds / 1e6,
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Reduced motion: no idle loops. Scrolling still moves the story.
    if (MediaQuery.disableAnimationsOf(context)) {
      _ticker.stop();
    } else if (!_ticker.isActive) {
      _ticker.start();
    }
  }

  @override
  void dispose() {
    _ticker.dispose();
    _scroll.dispose();
    _time.dispose();
    super.dispose();
  }

  /// Scrolls to a section. Jumps from the top take longer so the story
  /// still plays on the way down.
  void _scrollTo(GlobalKey key) {
    final target = key.currentContext;
    if (target == null) return;
    final fromTop = _scroll.offset < MediaQuery.sizeOf(context).height;
    Scrollable.ensureVisible(
      target,
      duration: Duration(milliseconds: fromTop ? 4000 : 900),
      curve: Curves.easeInOutCubic,
    );
  }

  void _scrollToTop() => _scroll.animateTo(
    0,
    duration: const Duration(milliseconds: 1200),
    curve: Curves.easeInOutCubic,
  );

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      body: DecoratedBox(
        decoration: BoxDecoration(
          gradient: RadialGradient(
            center: const Alignment(0.5, -0.2),
            radius: 1.2,
            colors: [scheme.primary.withValues(alpha: 0.18), scheme.surface],
          ),
        ),
        child: LayoutBuilder(
          builder: (context, constraints) {
            final layout = StoryLayout.of(constraints.biggest);
            return Stack(
              children: [
                Positioned.fill(
                  child: IgnorePointer(
                    child: AnimatedBuilder(
                      animation: Listenable.merge([_scroll, _time]),
                      builder: (context, _) => _buildScene(context, layout),
                    ),
                  ),
                ),
                Positioned.fill(
                  child: SingleChildScrollView(
                    controller: _scroll,
                    child: Column(
                      children: [
                        // Fade the landing text before the avatar moves, so
                        // the two never overlap. Faster on phones, where the
                        // text scrolls up across the avatar.
                        AnimatedBuilder(
                          animation: _scroll,
                          builder: (context, child) {
                            final offset = _scroll.hasClients
                                ? _scroll.offset
                                : 0.0;
                            final fadeOver =
                                layout.size.height *
                                (layout.wide ? 0.25 : 0.12);
                            return Opacity(
                              opacity: 1 - (offset / fadeOver).clamp(0.0, 1.0),
                              child: child,
                            );
                          },
                          child: HeroSection(
                            layout: layout,
                            onSeeWork: () => _scrollTo(_workKey),
                            onContact: () => _scrollTo(_contactKey),
                          ),
                        ),
                        SizedBox(height: layout.storyLength),
                        ExpertiseSection(key: _expertiseKey),
                        PipelineSection(key: _processKey),
                        ProjectsSection(key: _workKey),
                        ContactSection(key: _contactKey),
                      ],
                    ),
                  ),
                ),
                // Navigation shows up once the story is done.
                Positioned(
                  left: 0,
                  right: 0,
                  top: 0,
                  child: AnimatedBuilder(
                    animation: _scroll,
                    builder: (context, _) {
                      final offset = _scroll.hasClients ? _scroll.offset : 0.0;
                      final start = layout.storyLength * 0.9;
                      return TopBar(
                        visibility:
                            ((offset - start) / (layout.size.height * 0.1))
                                .clamp(0.0, 1.0),
                        onHome: _scrollToTop,
                        onExpertise: () => _scrollTo(_expertiseKey),
                        onProcess: () => _scrollTo(_processKey),
                        onWork: () => _scrollTo(_workKey),
                        onContact: () => _scrollTo(_contactKey),
                      );
                    },
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _buildScene(BuildContext context, StoryLayout layout) {
    final offset = _scroll.hasClients ? _scroll.offset : 0.0;
    final frame = StoryFrame.at(
      progress: offset / layout.storyLength,
      time: _time.value,
      layout: layout,
    );
    final scrolledPastStory = math.max(0.0, offset - layout.storyLength);
    final about = Opacity(
      opacity: frame.sideTextOpacity,
      child: _AboutBlurb(centered: !layout.wide),
    );

    return Stack(
      children: [
        // The 3D view stays put and moves its camera instead, so the
        // browser doesn't have to transform the WebGL canvas.
        Positioned.fill(
          child: StorySceneView(
            frame: frame,
            layout: layout,
            shiftY: scrolledPastStory,
            accent: Theme.of(context).colorScheme.primary,
            reducedMotion: MediaQuery.disableAnimationsOf(context),
          ),
        ),
        Positioned.fill(
          child: Transform.translate(
            offset: Offset(0, -scrolledPastStory),
            child: Stack(
              children: [
                if (layout.wide)
                  // Center the blurb in the free space right of the chair
                  // instead of hugging the seated avatar.
                  Positioned(
                    left: layout.sideTextLeft,
                    right: 64,
                    top: 0,
                    bottom: 0,
                    child: Center(
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 520),
                        child: about,
                      ),
                    ),
                  )
                else
                  Positioned(
                    left: 24,
                    right: 24,
                    top: layout.floorY + 32,
                    child: about,
                  ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _AboutBlurb extends StatelessWidget {
  const _AboutBlurb({required this.centered});

  final bool centered;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final textAlign = centered ? TextAlign.center : TextAlign.start;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: centered
          ? CrossAxisAlignment.center
          : CrossAxisAlignment.start,
      children: [
        Text(
          Profile.aboutTitle,
          textAlign: textAlign,
          style: theme.textTheme.headlineMedium?.copyWith(
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 12),
        Text(
          Profile.aboutBody,
          textAlign: textAlign,
          style: theme.textTheme.bodyLarge?.copyWith(
            color: theme.colorScheme.onSurface.withValues(alpha: 0.75),
            height: 1.6,
          ),
        ),
      ],
    );
  }
}
