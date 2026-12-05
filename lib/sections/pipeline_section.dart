import 'package:material_ui/material_ui.dart';

import '../content.dart';
import '../theme.dart';
import '../widgets/scroll_effects.dart';
import '../widgets/section.dart';

/// "How I ship": a vertical timeline whose rail fills in as you scroll.
class PipelineSection extends StatelessWidget {
  const PipelineSection({super.key});

  @override
  Widget build(BuildContext context) {
    const stages = Pipeline.stages;
    return Section(
      eyebrow: Pipeline.eyebrow,
      title: Pipeline.title,
      subtitle: Pipeline.subtitle,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 820),
        child: Column(
          children: [
            for (final (i, stage) in stages.indexed)
              _StageRow(index: i, stage: stage, isLast: i == stages.length - 1),
          ],
        ),
      ),
    );
  }
}

class _StageRow extends StatelessWidget {
  const _StageRow({
    required this.index,
    required this.stage,
    required this.isLast,
  });

  final int index;
  final Stage stage;
  final bool isLast;

  static const _nodeSize = 44.0;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final wide = Section.isWide(context);
    return ScrollProgressBuilder(
      builder: (context, progress) {
        final active = progress > 0;
        return Stack(
          children: [
            // Rail down to the next stage, filling with scroll.
            if (!isLast)
              Positioned(
                left: _nodeSize / 2 - 1,
                top: _nodeSize,
                bottom: 0,
                width: 2,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: scheme.onSurface.withValues(alpha: 0.1),
                  ),
                  child: Align(
                    alignment: Alignment.topCenter,
                    child: FractionallySizedBox(
                      heightFactor: progress,
                      widthFactor: 1,
                      child: ColoredBox(color: scheme.primary),
                    ),
                  ),
                ),
              ),
            Padding(
              padding: EdgeInsets.only(bottom: isLast ? 0 : 32),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 300),
                    width: _nodeSize,
                    height: _nodeSize,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: active
                          ? scheme.primary
                          : scheme.surfaceContainerHighest,
                      boxShadow: [
                        if (active)
                          BoxShadow(
                            color: scheme.primary.withValues(alpha: 0.45),
                            blurRadius: 18,
                          ),
                      ],
                    ),
                    child: Icon(
                      stage.icon,
                      size: 22,
                      color: active
                          ? scheme.onPrimary
                          : scheme.onSurface.withValues(alpha: 0.6),
                    ),
                  ),
                  SizedBox(width: wide ? 28 : 16),
                  Expanded(
                    child: Reveal(
                      offset: const Offset(0.04, 0),
                      child: _StageCard(index: index, stage: stage),
                    ),
                  ),
                ],
              ),
            ),
          ],
        );
      },
    );
  }
}

class _StageCard extends StatelessWidget {
  const _StageCard({required this.index, required this.stage});

  final int index;
  final Stage stage;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: scheme.surfaceContainerLow.withValues(alpha: 0.7),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: scheme.onSurface.withValues(alpha: 0.08)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Step ${index + 1} · ${stage.name}',
              style: AppTheme.mono(
                theme.textTheme.labelMedium?.copyWith(color: scheme.primary),
              ),
            ),
            const SizedBox(height: 8),
            Text(
              stage.headline,
              style: theme.textTheme.headlineSmall?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 10),
            Text(
              stage.body,
              style: theme.textTheme.bodyMedium?.copyWith(
                color: scheme.onSurface.withValues(alpha: 0.72),
                height: 1.6,
              ),
            ),
            const SizedBox(height: 16),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [for (final tool in stage.tools) TagChip(tool)],
            ),
          ],
        ),
      ),
    );
  }
}
