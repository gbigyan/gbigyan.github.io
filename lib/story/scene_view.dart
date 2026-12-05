// The 3D scene only exists on the web. Elsewhere (for example `flutter test`
// on the Dart VM) a stand-in that draws nothing is used.
export 'scene_view_stub.dart'
    if (dart.library.js_interop) 'scene_view_web.dart';
