import 'package:material_ui/material_ui.dart';

import '../content.dart';
import '../theme.dart';

/// Navigation bar that fades in once the visitor starts scrolling.
class TopBar extends StatelessWidget {
  const TopBar({
    super.key,
    required this.visibility,
    required this.onHome,
    required this.onExpertise,
    required this.onProcess,
    required this.onWork,
    required this.onContact,
  });

  /// 0 hidden, 1 fully shown.
  final double visibility;
  final VoidCallback onHome;
  final VoidCallback onExpertise;
  final VoidCallback onProcess;
  final VoidCallback onWork;
  final VoidCallback onContact;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final wide = MediaQuery.sizeOf(context).width >= 900;
    final linkStyle = AppTheme.mono(theme.textTheme.labelLarge);

    Widget link(String label, VoidCallback onTap) => TextButton(
      onPressed: onTap,
      style: TextButton.styleFrom(
        foregroundColor: scheme.onSurface.withValues(alpha: 0.85),
        padding: EdgeInsets.symmetric(horizontal: wide ? 16 : 10),
        textStyle: linkStyle,
      ),
      child: Text(label),
    );

    return IgnorePointer(
      ignoring: visibility < 0.5,
      child: Opacity(
        opacity: visibility,
        child: Container(
          height: 64,
          padding: EdgeInsets.symmetric(horizontal: wide ? 40 : 12),
          decoration: BoxDecoration(
            color: scheme.surface.withValues(alpha: 0.85),
            border: Border(
              bottom: BorderSide(
                color: scheme.onSurface.withValues(alpha: 0.06),
              ),
            ),
          ),
          child: Row(
            children: [
              TextButton(
                onPressed: onHome,
                style: TextButton.styleFrom(
                  foregroundColor: scheme.onSurface,
                  textStyle: theme.textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                child: Text(wide ? Profile.name : Profile.initials),
              ),
              const Spacer(),
              link('Expertise', onExpertise),
              // Not enough room on phones; Process is right after Expertise.
              if (wide) link('Process', onProcess),
              link('Work', onWork),
              link('Contact', onContact),
            ],
          ),
        ),
      ),
    );
  }
}
