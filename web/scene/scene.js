// 3D layer for the portfolio's scroll story.
//
// Flutter owns the page, scrolling and the story timeline
// (lib/story/story_timeline.dart). Every frame it calls
// `window.portfolioScene.update(state)` with plain numbers; this module turns
// them into animation clip weights, positions and camera moves.
//
// Coordinates: one world unit is one CSS pixel at depth z = 0, x to the right
// and y up (so a screen y of 100 px is world y = -100). Furniture is modelled
// in "avatar units" (a standing avatar is about 272 units tall, matching the
// Dart layout) and scaled by `state.unit` pixels per unit.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ---------------------------------------------------------------------------
// Avatar configuration
//
// Sizes are fractions of standing height, measured from the clips:
//   seatHeight     top of the seat, under the seated pelvis
//   seatBack       how far the hips move back when sitting
//   backrest       front of the backrest, behind the seated back
//   deskHeight     desk top, just under the typing hands
//   keyboardReach  how far in front of the feet the typing hands are
//   strideLength   distance covered by one full walk cycle
//   deskFront      desk edge; keeps the standing avatar clear of the desk.
//                  If the keyboard ends up out of reach, avatar and chair
//                  roll in while typing starts.
// ---------------------------------------------------------------------------
const MODELS = {
  // Avaturn avatar with Mixamo clips. tool/animations builds animations.glb
  // and prints the measurements below.
  avatar: {
    url: 'scene/models/avatar.glb',
    animationsUrl: 'scene/models/animations.glb',
    clips: { idle: 'idle', walk: 'walk', wave: 'wave', sit: 'sit', type: 'type' },
    seatHeight: 0.211,
    seatBack: 0.228,
    backrest: 0.334,
    deskHeight: 0.442,
    keyboardReach: 0.053,
    strideLength: 0.879,
    deskFront: 0.08,
  },
  // Placeholder robot (CC0), kept as a fallback.
  robot: {
    url: 'scene/models/RobotExpressive.glb',
    clips: { idle: 'Idle', walk: 'Walking', wave: 'Wave', sit: 'Sitting', type: null },
    seatHeight: 0.17,
    seatBack: 0.15,
    backrest: 0.236,
    deskHeight: 0.338,
    keyboardReach: 0.316,
    strideLength: 0.8,
    deskFront: 0.257,
  },
};
const AVATAR = MODELS.avatar;

const AVATAR_UNITS_TALL = 272;
const FOV = 30;

class PortfolioScene {
  constructor() {
    this.state = null;
    this.host = null;
    this.size = { w: 1, h: 1 };
    this.pointer = new THREE.Vector2();
    this.pointerTarget = new THREE.Vector2();
    this.timer = new THREE.Timer();

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.6;

    this.camera = new THREE.PerspectiveCamera(FOV, 1, 1, 10000);

    this._buildLights();
    this._buildFloor();
    this.furniture = this._buildFurniture();
    this.scene.add(this.furniture.group);

    this.avatar = null;
    this._loadAvatar();

    this.resizeObserver = new ResizeObserver(() => this._resize());
    window.addEventListener('pointermove', (e) => {
      this.pointerTarget.set(
        (e.clientX / window.innerWidth) * 2 - 1,
        (e.clientY / window.innerHeight) * 2 - 1,
      );
    });
    renderer.setAnimationLoop(() => this._render());
  }

  /** Called by Flutter once its host element exists (again if it's recreated). */
  mount(host) {
    if (this.host === host) return;
    if (this.host) this.resizeObserver.unobserve(this.host);
    this.host = host;
    host.appendChild(this.renderer.domElement);
    this.resizeObserver.observe(host);
    this._resize();
  }

  /** Called by Flutter every frame with the current story state. */
  update(state) {
    this.state = state;
  }

  // -------------------------------------------------------------------------
  // Setup
  // -------------------------------------------------------------------------

  _buildLights() {
    this.scene.add(new THREE.HemisphereLight(0xc9d8ff, 0x1a1d24, 1.1));

    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0005;
    this.key = key;
    this.scene.add(key, key.target);

    // Cool rim light from behind for a bit of separation from the background.
    const rim = new THREE.DirectionalLight(0x7fa8ff, 1.6);
    this.rim = rim;
    this.scene.add(rim, rim.target);

    // Glow from the monitor once it's on.
    this.screenLight = new THREE.PointLight(0x4f8cff, 0, 0, 2);
    this.scene.add(this.screenLight);
  }

  _buildFloor() {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShadowMaterial({ opacity: 0.28 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.floor = floor;
    this.scene.add(floor);
  }

  _buildFurniture() {
    const group = new THREE.Group();
    const materials = [];
    const mat = (color, opts = {}) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...opts });
      materials.push(m);
      return m;
    };
    const box = (w, h, d, material, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };
    const cylinder = (rTop, rBottom, h, material, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, 24), material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      group.add(mesh);
      return mesh;
    };

    // The avatar faces -x when sitting, so the desk is at negative x and the
    // chair at positive x. x = 0 is where the avatar stands before sitting.
    const H = AVATAR_UNITS_TALL;
    const seatTop = AVATAR.seatHeight * H;
    const backX = AVATAR.backrest * H;
    const seatX = backX - 24; // seat (48 deep) runs up to the backrest
    const deskTop = AVATAR.deskHeight * H;
    const deskFront = -AVATAR.deskFront * H;
    const keyboardX = -Math.max(AVATAR.keyboardReach, AVATAR.deskFront + 0.05) * H;
    const scoot = -keyboardX - AVATAR.keyboardReach * H;

    // Desk, left of the chair.
    const wood = mat(0x8b5e3c, { roughness: 0.55 });
    const woodDark = mat(0x5f3f27);
    box(180, 6, 90, wood, deskFront - 90, deskTop - 3, 0);
    for (const x of [deskFront - 175, deskFront - 5]) {
      for (const z of [-38, 38]) box(6, deskTop - 6, 6, woodDark, x, (deskTop - 6) / 2, z);
    }

    // Monitor, angled toward the chair and partly toward the viewer.
    const monitor = new THREE.Group();
    monitor.position.set(deskFront - 105, deskTop, -10);
    monitor.rotation.y = Math.PI / 2 * 0.55;
    group.add(monitor);
    const metal = mat(0x1b1f27, { metalness: 0.4, roughness: 0.35 });
    const stand = new THREE.Mesh(new THREE.BoxGeometry(5, 22, 4), metal);
    stand.position.set(0, 11, -2);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(14, 16, 2, 32), metal);
    base.position.set(0, 1, -2);
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(84, 52, 3), metal);
    bezel.position.set(0, 22 + 24, 0);
    for (const m of [stand, base, bezel]) { m.castShadow = true; monitor.add(m); }

    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 512;
    screenCanvas.height = 312;
    const screenTexture = new THREE.CanvasTexture(screenCanvas);
    screenTexture.colorSpace = THREE.SRGBColorSpace;
    const screenMaterial = new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false });
    materials.push(screenMaterial);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(80, 48), screenMaterial);
    screen.position.set(0, 46, 1.6);
    monitor.add(screen);

    // Keyboard under the typing hands, mug and plant at the far end.
    box(26, 2, 22, mat(0xcdd1d9, { roughness: 0.4 }), keyboardX, deskTop + 1, 6);
    cylinder(5, 5, 12, mat(0xe8e4de, { roughness: 0.3 }), deskFront - 145, deskTop + 6, -20);
    cylinder(7, 5.5, 14, mat(0xc8664b), deskFront - 165, deskTop + 7, 20);
    const leaf = mat(0x4caf6a, { roughness: 0.8 });
    for (const [x, y, z] of [[-168, 22, 18], [-161, 24, 23], [-165, 30, 20]]) {
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(8, 1), leaf);
      ball.position.set(deskFront + x, deskTop + y, z);
      ball.castShadow = true;
      group.add(ball);
    }

    // Office chair, in its own group so it can roll in with the avatar.
    const chairGroup = new THREE.Group();
    group.add(chairGroup);
    const add = (mesh) => chairGroup.add(mesh); // re-parents from group
    const chair = mat(0x2c313c, { roughness: 0.7 });
    const chairDark = mat(0x1d2027, { metalness: 0.3, roughness: 0.4 });
    add(box(48, 6, 46, chair, seatX, seatTop - 3, 0));
    add(box(5, 64, 42, chair, backX + 2.5, seatTop + 38, 0));
    add(box(4, 14, 6, chairDark, backX - 1, seatTop + 4, 0));
    add(cylinder(2.5, 2.5, seatTop - 14, chairDark, seatX, (seatTop - 14) / 2 + 8, 0));
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(26, 2.5, 4), chairDark);
      leg.position.set(seatX + Math.cos(angle) * 13, 7, Math.sin(angle) * 13);
      leg.rotation.y = -angle;
      leg.castShadow = true;
      chairGroup.add(leg);
      const wheel = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 8), chairDark);
      wheel.position.set(seatX + Math.cos(angle) * 25, 3.2, Math.sin(angle) * 25);
      chairGroup.add(wheel);
    }

    for (const m of materials) m.transparent = true;
    return {
      group,
      chair: chairGroup,
      scoot,
      materials,
      screen: { canvas: screenCanvas, texture: screenTexture, key: '' },
      screenWorld: new THREE.Vector3(),
      screenMesh: screen,
    };
  }

  async _loadAvatar() {
    const loader = new GLTFLoader();
    const [gltf, clipsGltf] = await Promise.all([
      loader.loadAsync(AVATAR.url),
      AVATAR.animationsUrl ? loader.loadAsync(AVATAR.animationsUrl) : null,
    ]);
    // Clips target bones by name, so ones built for this skeleton bind to it.
    const animations = clipsGltf ? clipsGltf.animations : gltf.animations;

    const model = gltf.scene;
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        // Bounds come from the bind pose; animated limbs can leave them.
        o.frustumCulled = false;
      }
    });

    const mixer = new THREE.AnimationMixer(model);
    const actions = {};
    for (const [key, name] of Object.entries(AVATAR.clips)) {
      const clip = name && animations.find((c) => c.name === name);
      if (!clip) continue;
      const action = mixer.clipAction(clip);
      action.play();
      action.setEffectiveWeight(0);
      actions[key] = action;
    }

    // Measure standing height from the idle pose for scaling.
    if (actions.idle) {
      actions.idle.setEffectiveWeight(1);
      mixer.update(0);
    }
    model.updateMatrixWorld(true);
    const height = new THREE.Box3().setFromObject(model, true).getSize(new THREE.Vector3()).y;

    const root = new THREE.Group();
    root.add(model);
    this.scene.add(root);
    this.avatar = { root, mixer, actions, height };
  }

  _resize() {
    if (!this.host) return;
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.size = { w, h };
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Distance at which the visible height at z = 0 is exactly h pixels.
    this.cameraDistance = h / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    this.camera.near = this.cameraDistance * 0.1;
    this.camera.far = this.cameraDistance * 4;
    this.camera.updateProjectionMatrix();

    this.floor.scale.set(w * 4, this.cameraDistance * 2, 1);
    const shadow = this.key.shadow.camera;
    shadow.left = -w;
    shadow.right = w;
    shadow.top = h;
    shadow.bottom = -h;
    shadow.near = 1;
    shadow.far = this.cameraDistance * 4;
    shadow.updateProjectionMatrix();
  }

  // -------------------------------------------------------------------------
  // Per frame
  // -------------------------------------------------------------------------

  _render() {
    this.timer.update();
    const s = this.state;
    if (!s || !this.host) return;
    const { w, h } = this.size;
    const time = this.timer.getElapsed();

    // Camera: maps z = 0 onto the page's pixels, follows the page once the
    // story scrolls away, and drifts slightly with the pointer.
    this.pointer.lerp(s.reducedMotion ? new THREE.Vector2() : this.pointerTarget, 0.05);
    const center = new THREE.Vector3(w / 2, -(h / 2 + s.shiftY), 0);
    this.camera.position.set(
      center.x + this.pointer.x * w * 0.03,
      center.y - this.pointer.y * h * 0.02,
      this.cameraDistance,
    );
    this.camera.lookAt(center);

    const floorY = -s.floorY;
    this.floor.position.set(center.x, floorY, 0);
    this.key.target.position.set(s.chairX, floorY, 0);
    this.key.position.set(s.chairX - h * 0.6, floorY + h * 1.4, h * 1.2);
    this.rim.target.position.set(s.avatarX, floorY, 0);
    this.rim.position.set(s.avatarX + h * 0.8, floorY + h * 0.8, -h);

    this._updateFurniture(s, floorY, time);
    this._updateAvatar(s, floorY, time);

    this.renderer.render(this.scene, this.camera);
  }

  _updateFurniture(s, floorY, time) {
    const f = this.furniture;
    f.group.visible = s.deskOpacity > 0.001;
    f.group.position.set(s.chairX, floorY, 0);
    f.group.scale.setScalar(s.unit);
    f.chair.position.x = -f.scoot * this._typing(s);
    for (const m of f.materials) m.opacity = s.deskOpacity;

    const accent = new THREE.Color(s.accent);
    f.screenMesh.getWorldPosition(f.screenWorld);
    this.screenLight.position.copy(f.screenWorld).add(new THREE.Vector3(s.unit * 30, 0, s.unit * 30));
    this.screenLight.color.copy(accent);
    this.screenLight.intensity = s.screenOn * s.deskOpacity * 2.5;
    this.screenLight.distance = s.unit * 300;
    this.screenLight.decay = 0;

    this._drawScreen(s, accent, time);
  }

  _drawScreen(s, accent, time) {
    const cursorOn = s.reducedMotion || Math.floor(time * 2) % 2 === 0;
    const key = `${s.screenOn.toFixed(3)}|${s.codeReveal.toFixed(3)}|${cursorOn}|${s.accent}`;
    const screen = this.furniture.screen;
    if (screen.key === key) return;
    screen.key = key;

    const ctx = screen.canvas.getContext('2d');
    const { width, height } = screen.canvas;
    const off = new THREE.Color(0x0b0d12);
    const lit = new THREE.Color(0x141b2d);
    ctx.fillStyle = `#${off.lerp(lit, s.screenOn).getHexString()}`;
    ctx.fillRect(0, 0, width, height);

    if (s.screenOn > 0) {
      const colors = [`#${accent.getHexString()}`, '#ff7ab6', '#7ee787', '#ffd580', '#8b949e'];
      const lines = [
        [0, [[18, 0], [40, 4], [20, 1]]],
        [8, [[30, 2], [28, 4]]],
        [16, [[22, 1], [46, 3]]],
        [16, [[36, 0], [20, 4]]],
        [24, [[28, 2], [30, 1]]],
        [16, [[14, 4]]],
        [8, [[10, 4]]],
        [0, [[6, 4]]],
      ];
      const scale = width / 120;
      const total = lines.reduce((sum, [, segs]) => sum + segs.reduce((a, [w]) => a + w, 0), 0);
      let budget = total * s.codeReveal;
      let cursor = [8, 8];
      ctx.globalAlpha = s.screenOn;
      lines.forEach(([indent, segs], i) => {
        if (budget <= 0) return;
        const y = 8 + i * 9;
        let x = 8 + indent;
        for (const [segWidth, color] of segs) {
          if (budget <= 0) break;
          const drawn = Math.min(segWidth, budget);
          budget -= drawn;
          ctx.fillStyle = colors[color];
          ctx.beginPath();
          ctx.roundRect(x * scale, y * scale, drawn * scale, 4.5 * scale, 2 * scale);
          ctx.fill();
          x += drawn + 3;
          cursor = [x - 1, y];
        }
      });
      if (cursorOn) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cursor[0] * scale, (cursor[1] - 1) * scale, 2 * scale, 6.5 * scale);
      }
      ctx.globalAlpha = 1;
    }
    screen.texture.needsUpdate = true;
  }

  /** Typing amount, 0 when the model has no typing clip. */
  _typing(s) {
    return this.avatar?.actions.type ? s.type : 0;
  }

  _updateAvatar(s, floorY, time) {
    const a = this.avatar;
    if (!a) return;

    const scale = (s.unit * AVATAR_UNITS_TALL) / a.height;
    a.root.scale.setScalar(scale);
    // Rolls in toward the keyboard with the chair once typing starts.
    const scoot = this.furniture.scoot * s.unit * this._typing(s);
    a.root.position.set(s.avatarX - scoot, floorY, 0);
    a.root.rotation.y = s.facing * (Math.PI / 2);

    // Clip weights; whatever is left over goes to idle.
    const { actions } = a;
    const type = this._typing(s);
    const weights = {
      walk: s.walkAmount * (1 - s.sit),
      wave: s.wave,
      sit: s.sit * (1 - type),
      type,
    };
    weights.idle = Math.max(0, 1 - weights.walk - weights.wave - weights.sit - weights.type);

    // Clip times: scroll-driven where the motion is tied to the story, clock
    // driven for loops.
    const loop = (action, t) => action.getClip().duration > 0 ? t % action.getClip().duration : 0;
    const times = {
      idle: (action) => loop(action, time),
      wave: (action) => loop(action, time),
      type: (action) => loop(action, time),
      walk: (action) => {
        const cycles = s.walked / (AVATAR.strideLength * AVATAR_UNITS_TALL);
        return (cycles % 1) * action.getClip().duration;
      },
      sit: (action) => s.sit * action.getClip().duration * 0.999,
    };

    for (const [key, action] of Object.entries(actions)) {
      action.setEffectiveWeight(weights[key] ?? 0);
      action.time = times[key](action);
    }
    a.mixer.update(0);
  }
}

window.portfolioScene = new PortfolioScene();
