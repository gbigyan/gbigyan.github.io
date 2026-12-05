import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

/// Where things sit on screen for a given viewport size.
///
/// The 3D scene uses avatar units (see `web/scene/scene.js`); [unit] is the
/// number of pixels per unit.
class StoryLayout {
  const StoryLayout._({
    required this.size,
    required this.wide,
    required this.unit,
    required this.floorY,
    required this.heroX,
    required this.chairX,
  });

  factory StoryLayout.of(Size size) {
    final wide = size.width >= 900;
    final avatarHeight = wide
        ? (size.height * 0.55).clamp(240.0, 440.0)
        : (size.height * 0.32).clamp(160.0, 280.0);
    final unit = avatarHeight / 300;
    return StoryLayout._(
      size: size,
      wide: wide,
      unit: unit,
      floorY: wide
          ? size.height / 2 + avatarHeight / 2
          : size.height * 0.08 + avatarHeight,
      heroX: wide ? size.width * 0.75 : size.width * 0.5,
      // The desk reaches 235 units left of the chair and the chair back 35
      // right; keep both on screen. On phones the chair sits near the right
      // edge so the walk is long enough to read.
      chairX: wide
          ? math.max(size.width * 0.32, 235 * unit + 24)
          : math.max(size.width - 40 * unit - 16, 235 * unit + 8),
    );
  }

  final Size size;
  final bool wide;
  final double unit;

  /// Screen y of the floor the avatar stands on.
  final double floorY;

  /// Avatar center x in the landing view.
  final double heroX;

  /// Center x of the desk chair, where the avatar ends up.
  final double chairX;

  /// Scroll distance over which the walk-to-desk story plays.
  double get storyLength => size.height * 2;

  /// Left edge of the text shown beside the desk on wide screens.
  double get sideTextLeft => chairX + 40 * unit + 48;
}
