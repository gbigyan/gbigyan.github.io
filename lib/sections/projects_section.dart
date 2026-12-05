import 'package:material_ui/material_ui.dart';

import '../content.dart';
import '../theme.dart';
import '../widgets/links.dart';
import '../widgets/phone_frame.dart';
import '../widgets/scroll_effects.dart';
import '../widgets/section.dart';

/// "Selected work": one row per project, phone mock-up beside the details,
/// alternating sides on wide screens.
class ProjectsSection extends StatelessWidget {
  const ProjectsSection({super.key});

  @override
  Widget build(BuildContext context) {
    final wide = Section.isWide(context);
    return Section(
      eyebrow: Work.eyebrow,
      title: Work.title,
      subtitle: Work.subtitle,
      child: Column(
        children: [
          for (final (i, project) in Work.projects.indexed)
            Padding(
              padding: EdgeInsets.only(bottom: wide ? 96 : 64),
              child: _ProjectRow(project: project, flipped: i.isOdd),
            ),
        ],
      ),
    );
  }
}

class _ProjectRow extends StatelessWidget {
  const _ProjectRow({required this.project, required this.flipped});

  final Project project;
  final bool flipped;

  @override
  Widget build(BuildContext context) {
    final wide = Section.isWide(context);
    final phone = Reveal(
      offset: const Offset(0, 0.06),
      child: _Phone(project: project, width: wide ? 260 : 220),
    );
    final details = Reveal(
      delay: const Duration(milliseconds: 120),
      child: _Details(project: project, centered: !wide),
    );

    if (!wide) {
      return Column(children: [phone, const SizedBox(height: 32), details]);
    }
    final children = [
      Expanded(flex: 5, child: Center(child: phone)),
      const SizedBox(width: 64),
      Expanded(flex: 6, child: details),
    ];
    return Row(children: flipped ? children.reversed.toList() : children);
  }
}

class _Phone extends StatelessWidget {
  const _Phone({required this.project, required this.width});

  final Project project;
  final double width;

  @override
  Widget build(BuildContext context) {
    return Stack(
      alignment: Alignment.center,
      children: [
        // Soft colored glow behind the phone.
        Container(
          width: width * 1.3,
          height: width * 1.3,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: RadialGradient(
              colors: [
                project.colors.first.withValues(alpha: 0.35),
                project.colors.first.withValues(alpha: 0),
              ],
            ),
          ),
        ),
        PhoneFrame(
          width: width,
          screen: PlaceholderAppScreen(
            name: project.name,
            colors: project.colors,
          ),
        ),
      ],
    );
  }
}

class _Details extends StatelessWidget {
  const _Details({required this.project, required this.centered});

  final Project project;
  final bool centered;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final align = centered
        ? CrossAxisAlignment.center
        : CrossAxisAlignment.start;
    final textAlign = centered ? TextAlign.center : TextAlign.start;
    final wrapAlign = centered ? WrapAlignment.center : WrapAlignment.start;

    final links = [
      if (project.webUrl case final url?)
        (
          icon: Icons.play_circle_outline_rounded,
          label: 'Play in browser',
          url: url,
        ),
      if (project.appStoreUrl case final url?)
        (icon: Icons.apple, label: 'App Store', url: url),
      if (project.playStoreUrl case final url?)
        (icon: Icons.shop_outlined, label: 'Google Play', url: url),
      if (project.sourceUrl case final url?)
        (icon: Icons.code_rounded, label: 'Source', url: url),
    ];

    return Column(
      crossAxisAlignment: align,
      children: [
        if (project.status case final status?) ...[
          _StatusBadge(status),
          const SizedBox(height: 12),
        ],
        Text(
          project.name,
          textAlign: textAlign,
          style: theme.textTheme.headlineMedium?.copyWith(
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          project.tagline,
          textAlign: textAlign,
          style: theme.textTheme.titleMedium?.copyWith(color: scheme.primary),
        ),
        const SizedBox(height: 16),
        Text(
          project.description,
          textAlign: textAlign,
          style: theme.textTheme.bodyLarge?.copyWith(
            color: scheme.onSurface.withValues(alpha: 0.72),
            height: 1.6,
          ),
        ),
        if (project.highlights.isNotEmpty) ...[
          const SizedBox(height: 16),
          for (final point in project.highlights)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Row(
                mainAxisSize: centered ? MainAxisSize.min : MainAxisSize.max,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Icon(
                      Icons.check_circle_rounded,
                      size: 18,
                      color: scheme.primary,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Flexible(
                    child: Text(
                      point,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: scheme.onSurface.withValues(alpha: 0.85),
                        height: 1.5,
                      ),
                    ),
                  ),
                ],
              ),
            ),
        ],
        const SizedBox(height: 20),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          alignment: wrapAlign,
          children: [for (final tag in project.tags) TagChip(tag)],
        ),
        if (links.isNotEmpty) ...[
          const SizedBox(height: 24),
          Wrap(
            spacing: 12,
            runSpacing: 12,
            alignment: wrapAlign,
            children: [
              for (final link in links)
                OutlinedButton.icon(
                  onPressed: () => openLink(link.url),
                  icon: Icon(link.icon, size: 18),
                  label: Text(link.label),
                ),
            ],
          ),
        ],
      ],
    );
  }
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge(this.label);

  final String label;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final color = theme.colorScheme.tertiary;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        child: Text(
          label,
          style: AppTheme.mono(
            theme.textTheme.labelSmall?.copyWith(color: color),
          ),
        ),
      ),
    );
  }
}
