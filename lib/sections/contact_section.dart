import 'package:material_ui/material_ui.dart';

import '../content.dart';
import '../theme.dart';
import '../widgets/links.dart';
import '../widgets/scroll_effects.dart';
import '../widgets/section.dart';

/// Closing call to action plus the footer.
class ContactSection extends StatelessWidget {
  const ContactSection({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final wide = Section.isWide(context);
    return Column(
      children: [
        Section(
          eyebrow: Contact.eyebrow,
          title: Contact.title,
          child: Reveal(
            child: Container(
              width: double.infinity,
              padding: EdgeInsets.all(wide ? 48 : 28),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(28),
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    scheme.primary.withValues(alpha: 0.22),
                    scheme.tertiary.withValues(alpha: 0.10),
                  ],
                ),
                border: Border.all(
                  color: scheme.primary.withValues(alpha: 0.25),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 620),
                    child: Text(
                      Contact.body,
                      style: theme.textTheme.titleLarge?.copyWith(
                        height: 1.5,
                        color: scheme.onSurface.withValues(alpha: 0.9),
                      ),
                    ),
                  ),
                  const SizedBox(height: 32),
                  Wrap(
                    spacing: 12,
                    runSpacing: 12,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      FilledButton.icon(
                        onPressed: () => openLink('mailto:${Contact.email}'),
                        icon: const Icon(Icons.mail_outline_rounded),
                        label: const Text(Contact.email),
                        style: FilledButton.styleFrom(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 24,
                            vertical: 18,
                          ),
                        ),
                      ),
                      for (final link in Contact.links)
                        OutlinedButton(
                          onPressed: () => openLink(link.url),
                          style: OutlinedButton.styleFrom(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 22,
                              vertical: 18,
                            ),
                          ),
                          child: Text(link.label),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
        const _Footer(),
      ],
    );
  }
}

class _Footer extends StatelessWidget {
  const _Footer();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final muted = theme.colorScheme.onSurface.withValues(alpha: 0.5);
    final style = AppTheme.mono(
      theme.textTheme.labelMedium?.copyWith(color: muted),
    );
    return DecoratedBox(
      decoration: BoxDecoration(
        border: Border(
          top: BorderSide(
            color: theme.colorScheme.onSurface.withValues(alpha: 0.08),
          ),
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 28),
        child: Center(
          child: Wrap(
            spacing: 24,
            runSpacing: 8,
            alignment: WrapAlignment.center,
            children: [
              Text('© ${DateTime.now().year} ${Profile.name}', style: style),
              Text(Contact.footer, style: style),
            ],
          ),
        ),
      ),
    );
  }
}
