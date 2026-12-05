import 'package:material_ui/material_ui.dart';

import '../content.dart';
import '../widgets/scroll_effects.dart';
import '../widgets/section.dart';

/// "Expertise": a featured security card, then a grid of capability cards.
class ExpertiseSection extends StatelessWidget {
  const ExpertiseSection({super.key});

  @override
  Widget build(BuildContext context) {
    final wide = Section.isWide(context);
    const items = Expertise.capabilities;
    return Section(
      eyebrow: Expertise.eyebrow,
      title: Expertise.title,
      subtitle: Expertise.subtitle,
      child: Column(
        children: [
          const Reveal(child: _FeaturedCard(Expertise.featured)),
          const SizedBox(height: 20),
          if (wide)
            for (var i = 0; i < items.length; i += 2)
              Padding(
                padding: const EdgeInsets.only(bottom: 20),
                // IntrinsicHeight + stretch: both cards in a row take the
                // taller card's height.
                child: IntrinsicHeight(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Expanded(child: Reveal(child: _Card(items[i]))),
                      const SizedBox(width: 20),
                      Expanded(
                        child: i + 1 < items.length
                            ? Reveal(
                                delay: const Duration(milliseconds: 120),
                                child: _Card(items[i + 1]),
                              )
                            : const SizedBox(),
                      ),
                    ],
                  ),
                ),
              )
          else
            for (final item in items)
              Padding(
                padding: const EdgeInsets.only(bottom: 16),
                child: Reveal(child: _Card(item)),
              ),
        ],
      ),
    );
  }
}

class _Card extends StatelessWidget {
  const _Card(this.item);

  final Capability item;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: scheme.surfaceContainerLow.withValues(alpha: 0.7),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: scheme.onSurface.withValues(alpha: 0.08)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _IconBadge(item.icon),
          const SizedBox(height: 16),
          Text(
            item.title,
            style: theme.textTheme.headlineSmall?.copyWith(
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 10),
          Text(
            item.body,
            style: theme.textTheme.bodyMedium?.copyWith(
              color: scheme.onSurface.withValues(alpha: 0.72),
              height: 1.6,
            ),
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [for (final tool in item.tools) TagChip(tool)],
          ),
        ],
      ),
    );
  }
}

/// Larger card with a two-column checklist on wide screens.
class _FeaturedCard extends StatelessWidget {
  const _FeaturedCard(this.item);

  final Capability item;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final wide = Section.isWide(context);

    final checklist = Wrap(
      spacing: 24,
      runSpacing: 12,
      children: [
        for (final point in item.points)
          LayoutBuilder(
            builder: (context, constraints) => SizedBox(
              width: wide ? 440 : constraints.maxWidth,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Icon(
                      Icons.lock_rounded,
                      size: 16,
                      color: scheme.primary,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      point,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: scheme.onSurface.withValues(alpha: 0.88),
                        height: 1.5,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    );

    return Container(
      width: double.infinity,
      padding: EdgeInsets.all(wide ? 36 : 24),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(24),
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            scheme.primary.withValues(alpha: 0.18),
            scheme.surfaceContainerLow.withValues(alpha: 0.7),
          ],
        ),
        border: Border.all(color: scheme.primary.withValues(alpha: 0.3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _IconBadge(item.icon, size: 52),
              const SizedBox(width: 16),
              Expanded(
                child: Text(
                  item.title,
                  style:
                      (wide
                              ? theme.textTheme.headlineMedium
                              : theme.textTheme.headlineSmall)
                          ?.copyWith(fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 680),
            child: Text(
              item.body,
              style: theme.textTheme.bodyLarge?.copyWith(
                color: scheme.onSurface.withValues(alpha: 0.75),
                height: 1.6,
              ),
            ),
          ),
          const SizedBox(height: 24),
          checklist,
          const SizedBox(height: 24),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [for (final tool in item.tools) TagChip(tool)],
          ),
        ],
      ),
    );
  }
}

class _IconBadge extends StatelessWidget {
  const _IconBadge(this.icon, {this.size = 44});

  final IconData icon;
  final double size;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: scheme.primary.withValues(alpha: 0.15),
        borderRadius: BorderRadius.circular(size * 0.3),
      ),
      child: Icon(icon, color: scheme.primary, size: size * 0.5),
    );
  }
}
