import 'package:url_launcher/url_launcher.dart';

/// Opens [url] in a new browser tab (or the mail app for `mailto:` links).
Future<void> openLink(String url) =>
    launchUrl(Uri.parse(url), webOnlyWindowName: '_blank');
