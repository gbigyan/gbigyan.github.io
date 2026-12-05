import 'dart:math' as math;
import 'dart:ui' show lerpDouble;

import 'story_layout.dart';

/// Everything the 3D scene needs for one frame, as plain numbers.
///
/// [StoryFrame.at] maps scroll progress (0..1) to the story, so scrolling back
/// plays it in reverse. [time] only drives the waving loop; the scene runs its
/// own clock for idle, typing and the cursor.
class StoryFrame {
  const StoryFrame({
    required this.avatarX,
    required this.walkProgress,
    required this.deskTurn,
    required this.walked,
    required this.walkAmount,
    required this.facing,
    required this.wave,
    required this.sit,
    required this.type,
    required this.deskOpacity,
    required this.screenOn,
    required this.codeReveal,
    required this.sideTextOpacity,
  });

  // Story beats, as fractions of the story's scroll length.
  static const _waveFade = (0.04, 0.09);
  static const _turnToWalk = (0.09, 0.13);
  static const _walk = (0.13, 0.58);
  static const _turnToDesk = (0.58, 0.62);
  static const _deskFade = (0.12, 0.32);
  static const _sit = (0.62, 0.70);
  static const _type = (0.69, 0.77);
  static const _screen = (0.72, 0.76);
  static const _code = (0.76, 0.97);
  static const _sideText = (0.80, 0.90);

  factory StoryFrame.at({
    required double progress,
    required double time,
    required StoryLayout layout,
  }) {
    final p = progress.clamp(0.0, 1.0);
    double seg((double, double) range) =>
        ((p - range.$1) / (range.$2 - range.$1)).clamp(0.0, 1.0);

    final walkT = seg(_walk);
    final avatarX = lerpDouble(layout.heroX, layout.chairX, _smooth(walkT))!;
    final walkDirection = layout.chairX < layout.heroX ? -1.0 : 1.0;

    // Turn side-on to walk, then (if needed) around to face the desk, which
    // is always to the left of the chair.
    final turnBack = seg(_turnToDesk);
    final facing = turnBack > 0
        ? lerpDouble(walkDirection, -1, _smooth(turnBack))!
        : walkDirection * _smooth(seg(_turnToWalk));

    // Wave for about two seconds of every 3.2, only near the top of the page.
    final loop = (time % 3.2) / 3.2;
    final waving = loop < 0.6
        ? _smooth((loop / 0.08).clamp(0.0, 1.0)) *
              _smooth(((0.6 - loop) / 0.08).clamp(0.0, 1.0))
        : 0.0;

    return StoryFrame(
      avatarX: avatarX,
      walkProgress: _smooth(walkT),
      deskTurn: _smooth(turnBack),
      walked: (avatarX - layout.heroX).abs() / layout.unit,
      walkAmount: math.min(1.0, math.min(walkT, 1 - walkT) * 10),
      facing: facing,
      wave: waving * (1 - seg(_waveFade)),
      sit: _smooth(seg(_sit)),
      type: _smooth(seg(_type)),
      deskOpacity: _smooth(seg(_deskFade)),
      screenOn: _smooth(seg(_screen)),
      codeReveal: seg(_code),
      sideTextOpacity: _smooth(seg(_sideText)),
    );
  }

  /// Avatar center, in screen pixels.
  final double avatarX;

  /// 0 at the hero spot, 1 at the chair. The scene walks this along a path
  /// that goes around the furniture.
  final double walkProgress;

  /// 0..1 turn from the end of the walk to facing the desk.
  final double deskTurn;

  /// Distance walked so far, in avatar units; drives the walk cycle.
  final double walked;

  /// 0 standing still, 1 full stride.
  final double walkAmount;

  /// 0 faces the viewer, -1 faces left, 1 faces right.
  final double facing;

  /// 0..1 weight of the wave animation.
  final double wave;

  /// 0 standing, 1 seated.
  final double sit;

  /// 0..1 weight of the typing animation.
  final double type;

  final double deskOpacity;
  final double screenOn;
  final double codeReveal;
  final double sideTextOpacity;
}

double _smooth(double x) => x * x * (3 - 2 * x);
