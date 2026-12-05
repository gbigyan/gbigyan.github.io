import 'package:flutter_test/flutter_test.dart';
import 'package:portfolio/content.dart';
import 'package:portfolio/main.dart';

void main() {
  testWidgets('Landing screen shows name, role and calls to action',
      (tester) async {
    await tester.pumpWidget(const PortfolioApp());

    expect(find.text(Profile.name), findsOneWidget);
    expect(find.text(Profile.role), findsOneWidget);
    expect(find.text('See my work'), findsOneWidget);
    expect(find.text('Get in touch'), findsOneWidget);
  });

  testWidgets('"See my work" plays the story down to the next section',
      (tester) async {
    await tester.pumpWidget(const PortfolioApp());

    await tester.tap(find.text('See my work'));
    await tester.pump();
    await tester.pump(const Duration(seconds: 5));

    expect(find.text(Profile.aboutTitle), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
