import 'package:material_ui/material_ui.dart';

import 'story_layout.dart';
import 'story_timeline.dart';

/// Stand-in for platforms without the three.js scene. Draws nothing.
class StorySceneView extends StatelessWidget {
  const StorySceneView({
    super.key,
    required this.frame,
    required this.layout,
    required this.shiftY,
    required this.accent,
    required this.reducedMotion,
  });

  final StoryFrame frame;
  final StoryLayout layout;
  final double shiftY;
  final Color accent;
  final bool reducedMotion;

  @override
  Widget build(BuildContext context) => const SizedBox.expand();
}
