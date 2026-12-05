import 'package:material_ui/material_ui.dart';

/// Site copy in one place, so you can change the text without touching
/// layout code. Everything below is draft text: edit freely.
class Profile {
  static const name = 'Bigyan Ghimire';
  static const initials = 'BG';
  static const role = 'Flutter Developer';
  static const greeting = "Hi, I'm";
  static const tagline =
      'I deliver mobile apps end to end with Flutter: native platform code, '
      'offline-first data, secure networking and payments, all the way to '
      'the App Store and Google Play.';
  static const scrollHint = 'Scroll to see me get to work';

  // Shown beside the desk once the avatar starts typing.
  static const aboutTitle = 'About me';
  static const aboutBody =
      'I build production Flutter apps and own the whole journey: '
      'architecture, native integrations, security, testing and automated '
      'releases. Keep scrolling to see what that looks like.';
}

// ---------------------------------------------------------------------------
// Expertise
// ---------------------------------------------------------------------------

class Capability {
  const Capability({
    required this.icon,
    required this.title,
    required this.body,
    this.points = const [],
    this.tools = const [],
  });

  final IconData icon;
  final String title;
  final String body;

  /// Checklist items, shown on the featured card.
  final List<String> points;
  final List<String> tools;
}

class Expertise {
  static const eyebrow = '01 · Expertise';
  static const title = 'Built for the real world';
  static const subtitle =
      'Apps that work on a train with no signal, keep the UI smooth under '
      'heavy work, talk to native code, and protect user data and payments.';

  /// Shown first and full width.
  static const featured = Capability(
    icon: Icons.shield_outlined,
    title: 'Security first',
    body:
        'Security is designed in from the first commit, not bolted on '
        'before launch. Every release goes through the same checklist.',
    points: [
      'SSL / certificate pinning against man-in-the-middle attacks',
      'Tokens and keys in Keychain and Android Keystore, never plain storage',
      'Short-lived access tokens with secure refresh',
      'Obfuscated release builds, no secrets shipped in the app',
      'Root, jailbreak and tamper checks where the risk calls for it',
      'Card data handled only by the payment provider, never our servers',
    ],
    tools: ['Certificate pinning', 'Keychain', 'Keystore', 'OWASP MASVS'],
  );

  static const capabilities = [
    Capability(
      icon: Icons.cloud_off_outlined,
      title: 'Offline-first architecture',
      body:
          'The local database is the source of truth. The UI reads from it, '
          'changes queue up while offline and sync in the background with '
          'retries and conflict handling.',
      tools: ['SQLite / Drift', 'Sync queue', 'Conflict resolution'],
    ),
    Capability(
      icon: Icons.memory_rounded,
      title: 'Background processing with isolates',
      body:
          'Heavy work stays off the UI thread: parsing, image processing, '
          'encryption and sync batches run in isolates, and native background '
          'tasks carry on when the app is closed.',
      tools: [
        'Isolate.run',
        'Long-lived isolates',
        'WorkManager',
        'BGTaskScheduler',
      ],
    ),
    Capability(
      icon: Icons.integration_instructions_outlined,
      title: 'Native platform code',
      body:
          'When Flutter alone is not enough I write the native side in '
          'Kotlin and Swift: SDK integrations, device features and OS '
          'services behind type-safe platform channels.',
      tools: ['Kotlin', 'Swift', 'Pigeon', 'Method channels'],
    ),
    Capability(
      icon: Icons.credit_card_rounded,
      title: 'Payment processing',
      body:
          'Payment flows people can trust: provider SDKs with tokenized '
          'cards, 3-D Secure, idempotent requests and server-confirmed '
          'status, so no charge is lost or doubled.',
      tools: ['Payment SDKs', '3-D Secure', 'Webhooks', 'Idempotency'],
    ),
  ];
}

// ---------------------------------------------------------------------------
// How I ship
// ---------------------------------------------------------------------------

class Stage {
  const Stage({
    required this.icon,
    required this.name,
    required this.headline,
    required this.body,
    required this.tools,
  });

  final IconData icon;
  final String name;
  final String headline;
  final String body;
  final List<String> tools;
}

class Pipeline {
  static const eyebrow = '02 · How I ship';
  static const title = 'End to end, idea to store';
  static const subtitle =
      'One owner for the whole pipeline. Each stage feeds the next, and '
      'most of it runs on its own.';

  static const stages = [
    Stage(
      icon: Icons.draw_outlined,
      name: 'Design',
      headline: 'From idea to clickable prototype',
      body:
          'Requirements become user flows and Figma designs. Scope is agreed '
          'early, and design tokens map straight into the theme.',
      tools: ['Figma', 'User flows', 'Design tokens'],
    ),
    Stage(
      icon: Icons.code_rounded,
      name: 'Build',
      headline: 'Flutter, plus native where it counts',
      body:
          'Feature-first architecture with an offline-first data layer, '
          'heavy work in isolates, and Kotlin and Swift for native SDKs and '
          'background services. Flavors for dev, staging and production.',
      tools: ['Flutter', 'Dart', 'Kotlin', 'Swift', 'Riverpod / Bloc'],
    ),
    Stage(
      icon: Icons.verified_outlined,
      name: 'Test',
      headline: 'Confidence before every release',
      body:
          'Unit, widget, golden and integration tests run on every pull '
          'request, including offline sync and payment flows.',
      tools: ['flutter_test', 'integration_test', 'Golden tests', 'Mocktail'],
    ),
    Stage(
      icon: Icons.shield_outlined,
      name: 'Secure',
      headline: 'Hardened before it ships',
      body:
          'Certificate pinning, encrypted storage, obfuscated builds and '
          'dependency checks are part of every release, not an afterthought.',
      tools: ['SSL pinning', 'Secure storage', 'Obfuscation', 'OWASP MASVS'],
    ),
    Stage(
      icon: Icons.rocket_launch_outlined,
      name: 'Release',
      headline: 'Automated delivery to the stores',
      body:
          'CI builds, signs and ships to TestFlight and Play testing tracks, '
          'then promotes to production with release notes.',
      tools: [
        'GitHub Actions',
        'Codemagic',
        'Fastlane',
        'App Store Connect',
        'Play Console',
      ],
    ),
    Stage(
      icon: Icons.insights_rounded,
      name: 'Monitor',
      headline: 'Measure, learn, improve',
      body:
          'Crash reporting, analytics and staged rollouts close the loop and '
          'feed the next iteration.',
      tools: ['Crashlytics', 'Analytics', 'Remote Config'],
    ),
  ];
}

// ---------------------------------------------------------------------------
// Selected work
// ---------------------------------------------------------------------------

class Project {
  const Project({
    required this.name,
    required this.tagline,
    required this.description,
    required this.tags,
    required this.colors,
    this.status,
    this.highlights = const [],
    this.webUrl,
    this.appStoreUrl,
    this.playStoreUrl,
    this.sourceUrl,
  });

  final String name;
  final String tagline;
  final String description;
  final List<String> tags;

  /// Gradient for the phone mock-up until real screenshots or demos go in.
  final List<Color> colors;

  /// Optional badge, such as "In development" or "Live".
  final String? status;

  /// Short engineering points, shown as a checklist.
  final List<String> highlights;

  /// A playable web version.
  final String? webUrl;
  final String? appStoreUrl;
  final String? playStoreUrl;
  final String? sourceUrl;
}

class Work {
  static const eyebrow = '03 · Selected work';
  static const title = "Apps I've built";
  static const subtitle =
      'From first sketch to store listing. Links appear where the app is '
      'public.';

  // Links are optional; buttons only show for the ones you fill in.
  static const projects = [
    Project(
      name: 'Tavs',
      tagline: 'Party games for friends in the same room, no internet needed',
      description:
          'Eight multiplayer party games, from Sketch It and Odd One '
          'Out to the Nepali hunt game Bagh-Chal. One device hosts and '
          'everyone else joins with a 4-letter room code, over Wi-Fi, a '
          'phone hotspot or the internet.',
      tags: ['Flutter', 'Dart', 'WebSockets', 'Offline-first', 'Fly.io'],
      colors: [Color(0xFFFF8A4C), Color(0xFFE5487D)],
      status: 'Live on the web',
      highlights: [
        'Any phone can host: the WebSocket room server runs inside the app, '
            'so games work offline over a hotspot',
        'Game rules and wire protocol in a pure Dart package shared by the '
            'app, the server and the web build',
        'Host-authoritative state, hidden per-player views, and reconnecting '
            'into the same seat after a drop',
        'Live drawing streamed stroke by stroke; one Fly.io machine serves '
            'the web app and the WebSocket',
      ],
      webUrl: 'https://tavs.fly.dev',
    ),
    Project(
      name: 'OTD · Our Travel Diary',
      tagline: 'Group trips, from "should we go?" to the recap',
      description:
          'Plan trips, dates and days out with friends. Propose '
          'dates and vote, build the plan, share packing checklists and '
          'costs, follow the day live, then look back with a recap.',
      tags: ['Flutter', 'Material 3', 'REST', 'flutter_animate'],
      colors: [Color(0xFF13B38B), Color(0xFF0E7C9E)],
      status: 'In development',
      highlights: [
        'Five-stage trip flow: propose, plan, prep, live, recap',
        'Date voting and shared costs across the group',
        'Place ideas ranked by Wikipedia readership',
      ],
    ),
  ];
}

// ---------------------------------------------------------------------------
// Contact
// ---------------------------------------------------------------------------

class Contact {
  static const eyebrow = '04 · Contact';
  static const title = "Let's build something";
  static const body =
      'Have an app idea, a product that needs shipping, or a team looking '
      'for a Flutter developer? I would love to hear about it.';

  // Placeholders: put your real address and profile links here.
  static const email = 'you@example.com';
  static const links = [
    (label: 'GitHub', url: 'https://github.com/gbigyan'),
    (label: 'LinkedIn', url: 'https://www.linkedin.com/'),
  ];

  static const footer = 'Built with Flutter and three.js';
}
