# 3D scroll-story portfolio (Flutter + three.js)

A one-page portfolio where a 3D avatar of you waves hello, walks to a desk as
the visitor scrolls, sits down and starts typing. Below the story come
Expertise, How I ship, Work and Contact sections.

Live: **https://gbigyan.github.io**

- **Flutter web** (WebAssembly build) owns the page, the scrolling and the
  story timeline.
- **three.js** renders the avatar, desk and chair behind the Flutter layer.
- **No backend.** It's static files, hosted free on GitHub Pages.

Use it as a template: change the text, drop in your own avatar, push.

## Run it locally

Requirements: [Flutter](https://docs.flutter.dev/get-started/install) 3.50 or
newer. Node.js is only needed when you rebuild animations.

```bash
flutter pub get
flutter run -d chrome
```

To try the release build:

```bash
flutter build web --wasm
python3 -m http.server 8765 --directory build/web
```

Then open http://localhost:8765.

## Make it yours

### 1. Text

All of the site's copy is in [`lib/content.dart`](lib/content.dart):

| Class        | What it holds                                             |
| ------------ | --------------------------------------------------------- |
| `Profile`    | Name, initials, role, tagline, the "About me" blurb       |
| `Expertise`  | The featured card and the capability cards                |
| `Pipeline`   | The "How I ship" stages                                   |
| `Work`       | Your projects: highlights, tags, colors, store/web links  |
| `Contact`    | Email, profile links, footer text                         |

Project link buttons (web, App Store, Google Play, source) only appear for the
links you fill in.

Also update:

- [`web/index.html`](web/index.html): the `<title>` and the meta description
  (what search engines and link previews show).
- [`web/manifest.json`](web/manifest.json): `name` and `short_name`.
- [`lib/theme.dart`](lib/theme.dart): the accent color (`seedColor`) and fonts.
- `web/favicon.png` and `web/icons/`: your own icons.

### 2. Avatar

The avatar is two files in `web/scene/models/`:

- `avatar.glb`: the character (mesh, textures, skeleton).
- `animations.glb`: the five motions, built from Mixamo clips.

**Make the character.** Create a full-body avatar from a selfie at
[Avaturn](https://avaturn.me) and export it as GLB. Any GLB works if its
skeleton uses Mixamo bone names without a prefix (`Hips`, `Spine`, `LeftArm`,
...), as Avaturn and Ready Player Me avatars do. Save it as
`web/scene/models/avatar.glb`.

**Download the motions.** At [Mixamo](https://www.mixamo.com) (free Adobe
account), download these clips. Settings: **FBX Binary, Without Skin, 30 fps**;
for Walking, tick **In Place**. Bones are matched by name, so the character
shown on Mixamo doesn't matter.

| Clip           | Save as                                       |
| -------------- | --------------------------------------------- |
| Breathing Idle | `tool/animations/clips/Breathing Idle.fbx`    |
| Waving         | `tool/animations/clips/Waving.fbx`            |
| Walking        | `tool/animations/clips/Walking.fbx`           |
| Stand To Sit   | `tool/animations/clips/Stand To Sit.fbx`      |
| Typing         | `tool/animations/clips/Typing.fbx`            |

You can pick different clips; change the file names in `CLIPS` at the top of
[`tool/animations/build.mjs`](tool/animations/build.mjs).

**Build.**

```bash
cd tool/animations
npm install
npm run build
```

This writes `web/scene/models/animations.glb`, then measures your avatar
(seat height, how far the hips move back when sitting, where the hands land
when typing, stride length) and prints a block of numbers. Paste them into
`MODELS.avatar` in [`web/scene/scene.js`](web/scene/scene.js), so the chair
and desk fit your avatar.

No avatar yet? Set `const AVATAR = MODELS.robot` in `scene.js` to use the
placeholder robot.

### 3. Story timing

[`lib/story/story_timeline.dart`](lib/story/story_timeline.dart) sets when each
beat happens (wave, turn, walk, sit, type) as a fraction of the story's scroll
length. [`lib/story/story_layout.dart`](lib/story/story_layout.dart) sets the
avatar size and the positions of the chair and hero text.

## Deploy to GitHub Pages

The workflow in [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)
builds the site and publishes it on every push to `main`.

1. Click **Use this template** (or fork), and name the repository
   `<your-username>.github.io` for the site to live at
   `https://<your-username>.github.io`. Any other name works too; the site
   will be at `https://<your-username>.github.io/<repo>/`, and the workflow
   sets the base path for you.
2. In the repository, open **Settings → Pages** and set **Source** to
   **GitHub Actions**.
3. Push to `main`. The **Actions** tab shows the deploy, and links the site
   when it's done.

## How it fits together

```
lib/
  content.dart        all site text
  theme.dart          colors and fonts
  home/               landing page, top bar, scroll handling
  story/              story timeline and layout, bridge to three.js
  sections/           Expertise, How I ship, Work, Contact
  widgets/            shared pieces (reveal-on-scroll, phone frame, ...)
web/
  index.html          loads three.js (import map) and scene/scene.js
  scene/scene.js      the 3D scene: avatar, desk, chair, lights, camera
  scene/models/       avatar.glb, animations.glb, fallback robot
  three/              three.js, vendored
tool/animations/      Mixamo FBX → animations.glb converter
```

Each frame, Flutter computes the story state from the scroll position
(`StoryFrame` in `story_timeline.dart`) and passes it to
`window.portfolioScene.update()`. `scene.js` turns it into animation weights,
positions and camera moves. Flutter has no 3D code, and the scene has no
scroll code.

## License

The code is under the [MIT License](LICENSE). The avatar model (my likeness)
and the Mixamo-derived animations are not covered by it. Replace them with
your own; see [LICENSE](LICENSE) for details.
