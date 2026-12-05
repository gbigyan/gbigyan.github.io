import 'dart:async';
import 'dart:js_interop';
import 'dart:ui_web' as ui_web;

import 'package:material_ui/material_ui.dart';
import 'package:web/web.dart' as web;

import 'story_layout.dart';
import 'story_timeline.dart';

/// Hosts the three.js scene from `web/scene/scene.js` and feeds it the
/// current [StoryFrame] on every rebuild.
class StorySceneView extends StatefulWidget {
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

  /// How far the page has scrolled past the story, so the scene moves up
  /// with the content.
  final double shiftY;
  final Color accent;
  final bool reducedMotion;

  @override
  State<StorySceneView> createState() => _StorySceneViewState();
}

class _StorySceneViewState extends State<StorySceneView> {
  web.HTMLElement? _host;
  Timer? _retry;

  @override
  void initState() {
    super.initState();
    _registerViewFactory();
  }

  @override
  void didUpdateWidget(StorySceneView oldWidget) {
    super.didUpdateWidget(oldWidget);
    _push();
  }

  @override
  void dispose() {
    _retry?.cancel();
    super.dispose();
  }

  /// Sends the current state to the scene. The scene's script loads
  /// separately, so if it isn't ready yet, try again shortly.
  void _push() {
    final scene = _portfolioScene;
    final host = _host;
    if (host == null) return;
    if (scene == null) {
      _retry ??= Timer(const Duration(milliseconds: 200), () {
        _retry = null;
        if (mounted) _push();
      });
      return;
    }
    final f = widget.frame;
    final l = widget.layout;
    scene.mount(host);
    scene.update(
      _SceneState(
        unit: l.unit,
        floorY: l.floorY,
        chairX: l.chairX,
        heroX: l.heroX,
        shiftY: widget.shiftY,
        avatarX: f.avatarX,
        walkProgress: f.walkProgress,
        deskTurn: f.deskTurn,
        walked: f.walked,
        walkAmount: f.walkAmount,
        facing: f.facing,
        wave: f.wave,
        sit: f.sit,
        type: f.type,
        deskOpacity: f.deskOpacity,
        screenOn: f.screenOn,
        codeReveal: f.codeReveal,
        accent: widget.accent.toARGB32() & 0xFFFFFF,
        reducedMotion: widget.reducedMotion,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return HtmlElementView(
      viewType: _viewType,
      onPlatformViewCreated: (id) {
        _host = _hosts.remove(id);
        _push();
      },
    );
  }
}

const _viewType = 'portfolio-scene';
final _hosts = <int, web.HTMLElement>{};
var _factoryRegistered = false;

void _registerViewFactory() {
  if (_factoryRegistered) return;
  _factoryRegistered = true;
  ui_web.platformViewRegistry.registerViewFactory(_viewType, (int viewId) {
    final host = web.HTMLDivElement();
    host.style
      ..width = '100%'
      ..height = '100%'
      ..pointerEvents = 'none';
    _hosts[viewId] = host;
    return host;
  });
}

@JS('portfolioScene')
external _PortfolioScene? get _portfolioScene;

extension type _PortfolioScene._(JSObject _) implements JSObject {
  external void mount(web.HTMLElement host);
  external void update(_SceneState state);
}

extension type _SceneState._(JSObject _) implements JSObject {
  external factory _SceneState({
    double unit,
    double floorY,
    double chairX,
    double heroX,
    double shiftY,
    double avatarX,
    double walkProgress,
    double deskTurn,
    double walked,
    double walkAmount,
    double facing,
    double wave,
    double sit,
    double type,
    double deskOpacity,
    double screenOn,
    double codeReveal,
    int accent,
    bool reducedMotion,
  });
}
