import 'package:material_ui/material_ui.dart';

/// Tracks where this widget sits in the viewport of the nearest [Scrollable]
/// and reports it through [onViewportChanged].
mixin _ViewportTracking<T extends StatefulWidget> on State<T> {
  ScrollPosition? _position;

  /// Called with this widget's top edge and height, in screen pixels,
  /// and the viewport height.
  void onViewportChanged(double top, double height, double viewport);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final position = Scrollable.maybeOf(context)?.position;
    if (position != _position) {
      _position?.removeListener(_measure);
      _position = position?..addListener(_measure);
    }
    WidgetsBinding.instance.addPostFrameCallback((_) => _measure());
  }

  void stopTracking() {
    _position?.removeListener(_measure);
    _position = null;
  }

  void _measure() {
    if (!mounted) return;
    final box = context.findRenderObject() as RenderBox?;
    if (box == null || !box.attached || !box.hasSize) return;
    final top = box.localToGlobal(Offset.zero).dy;
    onViewportChanged(top, box.size.height, MediaQuery.sizeOf(context).height);
  }

  @override
  void dispose() {
    stopTracking();
    super.dispose();
  }
}

/// Fades and slides [child] in the first time it scrolls into view.
class Reveal extends StatefulWidget {
  const Reveal({
    super.key,
    required this.child,
    this.delay = Duration.zero,
    this.offset = const Offset(0, 0.08),
  });

  final Widget child;
  final Duration delay;

  /// Starting offset as a fraction of the child's size.
  final Offset offset;

  @override
  State<Reveal> createState() => _RevealState();
}

class _RevealState extends State<Reveal> with _ViewportTracking<Reveal> {
  bool _shown = false;

  @override
  void onViewportChanged(double top, double height, double viewport) {
    if (_shown || top > viewport * 0.9) return;
    stopTracking();
    Future.delayed(widget.delay, () {
      if (mounted) setState(() => _shown = true);
    });
  }

  @override
  Widget build(BuildContext context) {
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    final shown = _shown || reduceMotion;
    const duration = Duration(milliseconds: 700);
    return AnimatedOpacity(
      opacity: shown ? 1 : 0,
      duration: reduceMotion ? Duration.zero : duration,
      curve: Curves.easeOut,
      child: AnimatedSlide(
        offset: shown ? Offset.zero : widget.offset,
        duration: reduceMotion ? Duration.zero : duration,
        curve: Curves.easeOutCubic,
        child: widget.child,
      ),
    );
  }
}

/// Builds with how far this widget has passed a line across the viewport:
/// 0 while its top is below the line, 1 once its bottom has crossed it.
class ScrollProgressBuilder extends StatefulWidget {
  const ScrollProgressBuilder({
    super.key,
    required this.builder,
    this.line = 0.6,
  });

  final Widget Function(BuildContext context, double progress) builder;

  /// Position of the line, as a fraction of the viewport height from the top.
  final double line;

  @override
  State<ScrollProgressBuilder> createState() => _ScrollProgressBuilderState();
}

class _ScrollProgressBuilderState extends State<ScrollProgressBuilder>
    with _ViewportTracking<ScrollProgressBuilder> {
  double _progress = 0;

  @override
  void onViewportChanged(double top, double height, double viewport) {
    final line = viewport * widget.line;
    final progress = ((line - top) / height).clamp(0.0, 1.0);
    if ((progress - _progress).abs() > 0.001) {
      setState(() => _progress = progress);
    }
  }

  @override
  Widget build(BuildContext context) => widget.builder(context, _progress);
}
