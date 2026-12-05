// 3D layer for the portfolio's scroll story.
//
// Flutter owns the page, scrolling and the story timeline
// (lib/story/story_timeline.dart). Every frame it calls
// `window.portfolioScene.update(state)` with plain numbers; this module turns
// them into a walk path, animation clip weights and camera moves.
//
// Coordinates: one world unit is one CSS pixel at depth z = 0, x to the right
// and y up (so a screen y of 100 px is world y = -100), z toward the viewer.
// The desk setup is modelled in "avatar units" (a standing avatar is 272
// units tall, matching the Dart layout) and scaled by `state.unit` pixels per
// unit. Its origin is the spot where the avatar stands before sitting down.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---------------------------------------------------------------------------
// Avatar configuration
//
// Sizes are fractions of standing height. tool/animations measures them from
// the clips (npm run build prints them):
//   seatHeight     top of the seat, under the seated pelvis
//   backrest       how far back the lower back reaches when seated
//   backrestTop    the same at shoulder-blade height
//   deskHeight     desk top, just under the typing hands
//   keyboardReach  how far in front of the feet the typing hands are
//   strideLength   distance covered by one full walk cycle
// Not measured:
//   deskFront      gap from the standing spot to the desk edge. The avatar
//                  walks in between desk and chair, so this keeps the arms
//                  clear of the desk; once seated, avatar and chair roll in
//                  to the keyboard.
// ---------------------------------------------------------------------------
const MODELS = {
  // Avaturn avatar with Mixamo clips (see web/scene/models/README.md).
  avatar: {
    url: 'scene/models/avatar.glb',
    animationsUrl: 'scene/models/animations.glb',
    clips: { idle: 'idle', walk: 'walk', wave: 'wave', sit: 'sit', type: 'type' },
    seatHeight: 0.215,
    backrest: 0.309,
    backrestTop: 0.322,
    deskHeight: 0.429,
    keyboardReach: 0.035,
    strideLength: 0.892,
    deskFront: 0.155,
  },
  // Placeholder robot (CC0), kept as a fallback.
  robot: {
    url: 'scene/models/RobotExpressive.glb',
    clips: { idle: 'Idle', walk: 'Walking', wave: 'Wave', sit: 'Sitting', type: null },
    seatHeight: 0.17,
    backrest: 0.236,
    backrestTop: 0.236,
    deskHeight: 0.338,
    keyboardReach: 0.316,
    strideLength: 0.8,
    deskFront: 0.155,
  },
};
const AVATAR = MODELS.avatar;

const AVATAR_UNITS_TALL = 272;
const FOV = 30;

// Desk and chair footprint, in avatar units.
const DESK = { depth: 105, width: 190, top: 4 };
const CHAIR = { seatDepth: 44, seatWidth: 48, reach: 31 }; // reach: base radius
// Clearance between the avatar's centre and furniture when walking past.
const BODY_CLEARANCE = 36; // half shoulder width plus a margin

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
    key.shadow.normalBias = 0.02;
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

  /**
   * Desk setup. The avatar sits facing -x, so the desk is at negative x with
   * its width running along z (toward the viewer), and the chair is at
   * positive x. x = 0 is where the avatar stands before sitting.
   */
  _buildFurniture() {
    const group = new THREE.Group();
    const materials = [];
    const mat = (color, opts = {}) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...opts });
      materials.push(m);
      return m;
    };
    const basic = (opts) => {
      const m = new THREE.MeshBasicMaterial({ toneMapped: false, ...opts });
      materials.push(m);
      return m;
    };
    const add = (parent, geometry, material, x, y, z, { shadow = true } = {}) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const rbox = (w, h, d, r = 1) =>
      new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01));
    const cyl = (rTop, rBottom, h, segments = 32) =>
      new THREE.CylinderGeometry(rTop, rBottom, h, segments);
    /** A rod from a to b (Vector3s). */
    const rod = (parent, a, b, radius, material) => {
      const mesh = add(parent, cyl(radius, radius, a.distanceTo(b), 16), material, 0, 0, 0);
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        b.clone().sub(a).normalize(),
      );
      return mesh;
    };

    const H = AVATAR_UNITS_TALL;
    const seatTop = AVATAR.seatHeight * H;
    const deskTop = AVATAR.deskHeight * H;
    const deskFront = -AVATAR.deskFront * H;
    const deskX = deskFront - DESK.depth / 2;

    const oak = mat(0xc29a6b, { roughness: 0.5 });
    const steel = mat(0x23262d, { metalness: 0.6, roughness: 0.35 });
    const chrome = mat(0xc8ccd2, { metalness: 1, roughness: 0.18 });
    const graphite = mat(0x16181d, { roughness: 0.45 });
    const aluminium = mat(0xa7adb6, { metalness: 0.8, roughness: 0.3 });

    // Rug, to ground the setup.
    add(group, cyl(128, 128, 0.4, 64), mat(0x1c212b, { roughness: 1 }), (deskX + 62) / 2, 0.2, 0, { shadow: false });

    // --- Desk: oak top on a black sit-stand frame --------------------------
    const desk = new THREE.Group();
    group.add(desk);
    add(desk, rbox(DESK.depth, DESK.top, DESK.width, 1.6), oak, deskX, deskTop - DESK.top / 2, 0);
    const under = deskTop - DESK.top;
    for (const side of [-1, 1]) {
      const z = side * (DESK.width / 2 - 14);
      add(desk, rbox(80, 3.5, 7, 1.2), steel, deskX, 2.6, z); // foot
      for (const x of [deskX - 36, deskX + 36]) add(desk, cyl(1.6, 1.8, 1), graphite, x, 0.5, z);
      add(desk, rbox(10, 50, 8, 1.2), steel, deskX, 4.3 + 25, z); // lower column
      const upper = under - 3 - 52;
      add(desk, rbox(8, upper, 6.5, 1), steel, deskX, 52 + upper / 2, z); // upper column
      add(desk, rbox(DESK.depth - 16, 3, 6, 1), steel, deskX, under - 1.5, z); // top rail
    }
    // Cross beam, set back so knees fit under the desk.
    add(desk, rbox(6, 5, DESK.width - 28, 1.2), steel, deskX - 22, under - 3.5, 0);

    // --- On the desk -------------------------------------------------------
    // Desk mat with keyboard and mouse, centred on the typing hands.
    const keyboardX = deskFront - 11;
    add(desk, rbox(34, 0.8, 84, 0.4), mat(0x2b2f37, { roughness: 1 }), deskFront - 19, deskTop + 0.4, -8, { shadow: false });
    const kbTop = deskTop + 0.8;
    add(desk, rbox(14, 1.4, 40, 0.6), aluminium, keyboardX, kbTop + 0.7, 0);
    const keyGeometry = rbox(2.3, 1, 2.3, 0.4);
    const keyMaterial = mat(0x2a2d34, { roughness: 0.55 });
    const keys = [];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 14; col++) keys.push([keyboardX - 4.5 + row * 3, -18.2 + col * 2.8, 1]);
    }
    for (const col of [0, 1, 2, 3, 10, 11, 12, 13]) keys.push([keyboardX + 4.5, -18.2 + col * 2.8, 1]);
    const keyMesh = new THREE.InstancedMesh(keyGeometry, keyMaterial, keys.length);
    const m4 = new THREE.Matrix4();
    keys.forEach(([x, z], i) => keyMesh.setMatrixAt(i, m4.makeTranslation(x, kbTop + 1.9, z)));
    desk.add(keyMesh);
    add(desk, rbox(2.3, 1, 16.3, 0.4), keyMaterial, keyboardX + 4.5, kbTop + 1.9, 0, { shadow: false }); // space bar
    add(desk, rbox(9, 3, 5.5, 1.4), graphite, keyboardX + 1, kbTop + 1.5, -32); // mouse

    // Monitor on a slim stand, turned to the chair and partly to the viewer.
    const monitor = new THREE.Group();
    monitor.position.set(deskFront - 68, deskTop, 0);
    monitor.rotation.y = 0.95;
    desk.add(monitor);
    add(monitor, rbox(22, 1.2, 14, 0.5), aluminium, 0, 0.6, -5);
    add(monitor, rbox(4, 34, 2.5, 1), aluminium, 0, 18, -9);
    add(monitor, rbox(90, 52, 2.2, 1), graphite, 0, 46, -6);
    add(monitor, rbox(30, 22, 3, 1.5), graphite, 0, 42, -8);
    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 512;
    screenCanvas.height = 288;
    const screenTexture = new THREE.CanvasTexture(screenCanvas);
    screenTexture.colorSpace = THREE.SRGBColorSpace;
    screenTexture.anisotropy = 4;
    const screen = add(monitor, new THREE.PlaneGeometry(88, 49.5), basic({ map: screenTexture }), 0, 46.5, -4.7, { shadow: false });

    // Phone on a stand, showing an app: this is a mobile developer's desk.
    const phoneStand = new THREE.Group();
    phoneStand.position.set(deskFront - 24, deskTop, 50);
    phoneStand.rotation.y = 1.15;
    desk.add(phoneStand);
    add(phoneStand, rbox(8, 1, 8, 0.4), aluminium, 0, 0.5, -1);
    const cradle = add(phoneStand, rbox(7, 9, 0.8, 0.4), aluminium, 0, 5, -3);
    cradle.rotation.x = -0.32;
    const phone = new THREE.Group();
    phone.position.set(0, 9.5, -1.6);
    phone.rotation.x = -0.32;
    phoneStand.add(phone);
    add(phone, rbox(7.4, 15.4, 0.8, 1.1), graphite, 0, 0, 0);
    const phoneScreen = add(phone, new THREE.PlaneGeometry(6.8, 14.6), basic({ map: this._phoneTexture() }), 0, 0, 0.42, { shadow: false });
    phoneScreen.renderOrder = 1;

    // Mug, plant and lamp.
    const ceramic = mat(0xf1eee9, { roughness: 0.3 });
    add(desk, cyl(4.2, 3.8, 10), ceramic, deskFront - 34, deskTop + 5, 34);
    add(desk, cyl(3.8, 3.8, 0.3), mat(0x3b2416, { roughness: 0.2 }), deskFront - 34, deskTop + 9.4, 34, { shadow: false });
    const handle = add(desk, new THREE.TorusGeometry(2.4, 0.7, 10, 24), ceramic, deskFront - 34, deskTop + 5.5, 39.2);
    handle.rotation.y = Math.PI / 2;

    const plant = new THREE.Group();
    plant.position.set(deskFront - 86, deskTop, 72);
    desk.add(plant);
    add(plant, cyl(8.5, 6.5, 15), mat(0xe9e5de, { roughness: 0.7 }), 0, 7.5, 0);
    add(plant, cyl(7.8, 7.8, 0.6), mat(0x3a2a1e, { roughness: 1 }), 0, 14.6, 0, { shadow: false });
    const leaf = mat(0x3e8b57, { roughness: 0.65 });
    const leafGeometry = new THREE.SphereGeometry(1, 12, 10);
    [[0, 0, 0, 22], [1.3, 0.25, 2, 18], [2.6, -0.22, -2, 20], [3.9, 0.3, 1, 15], [5.0, -0.28, -1, 17], [5.9, 0.12, 3, 13]].forEach(
      ([angle, tilt, offset, height]) => {
        const l = add(plant, leafGeometry, leaf, Math.cos(angle) * 2.5, 14 + height * 0.85, Math.sin(angle) * 2.5 + offset * 0.3);
        l.scale.set(2.6, height, 0.7);
        l.rotation.set(0, angle, tilt);
      },
    );

    const lamp = new THREE.Group();
    lamp.position.set(deskFront - 92, deskTop, -70);
    lamp.rotation.y = -0.55;
    desk.add(lamp);
    add(lamp, cyl(7, 8, 2), graphite, 0, 1, 0);
    const joint1 = new THREE.Vector3(0, 2, 0);
    const joint2 = new THREE.Vector3(12, 40, 0);
    const headPos = new THREE.Vector3(38, 34, 0);
    rod(lamp, joint1, joint2, 0.9, graphite);
    rod(lamp, joint2, headPos, 0.9, graphite);
    add(lamp, new THREE.SphereGeometry(1.6, 12, 10), graphite, joint2.x, joint2.y, joint2.z);
    const shade = add(lamp, cyl(2.4, 6.5, 7, 24), graphite, headPos.x, headPos.y - 3, 0);
    shade.rotation.z = -0.35;
    const bulb = add(lamp, new THREE.CircleGeometry(5.5, 24), basic({ color: 0xffe2b0 }), headPos.x + 1.3, headPos.y - 6.4, 0, { shadow: false });
    bulb.rotation.set(Math.PI / 2, 0, -0.35);

    // --- Chair: mesh-back office chair, in its own group so it can roll -----
    const chair = new THREE.Group();
    group.add(chair);
    const backX = AVATAR.backrest * H + 2.5; // front of the backrest, past its bevel
    const seatX = backX - 1 - CHAIR.seatDepth / 2;
    const fabric = mat(0x2f343e, { roughness: 0.9 });
    add(chair, rbox(CHAIR.seatDepth, 7, CHAIR.seatWidth, 3), fabric, seatX, seatTop - 3.5, 0);
    add(chair, rbox(CHAIR.seatDepth - 2, 2.5, CHAIR.seatWidth - 2, 1), graphite, seatX, seatTop - 8.2, 0);
    add(chair, rbox(16, 5, 16, 1.2), steel, seatX + 2, seatTop - 12, 0);
    const pistonTop = seatTop - 14.5;
    add(chair, cyl(3.3, 3.3, 16), graphite, seatX, 18, 0);
    if (pistonTop > 26) add(chair, cyl(2.2, 2.2, pistonTop - 26), chrome, seatX, (26 + pistonTop) / 2, 0);
    add(chair, cyl(5, 6, 4), graphite, seatX, 9, 0);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 + Math.PI / 10;
      const dir = new THREE.Vector2(Math.cos(angle), Math.sin(angle));
      const arm = add(chair, rbox(28, 3, 4.5, 1.2), graphite, seatX + dir.x * 14, 7.5, dir.y * 14);
      arm.rotation.y = -angle;
      const wheel = add(chair, cyl(3, 3, 2.6, 16), graphite, seatX + dir.x * 28, 3, dir.y * 28);
      wheel.rotation.x = Math.PI / 2;
      add(chair, rbox(3, 3.5, 3, 0.8), graphite, seatX + dir.x * 28, 6.5, dir.y * 28);
    }

    // Curved backrest, reclined just enough to stay behind the seated back.
    const recline = Math.atan2((AVATAR.backrestTop - AVATAR.backrest) * H, 40) + THREE.MathUtils.degToRad(3);
    const back = new THREE.Group();
    back.position.set(backX, seatTop + 9, 0);
    back.rotation.z = -Math.max(recline, THREE.MathUtils.degToRad(5));
    chair.add(back);
    const backHeight = 72;
    add(back, this._backrestGeometry(46, 3, backHeight), mat(0x262a32, { roughness: 0.85 }), 0, 0, 0);
    add(back, rbox(3.5, 40, 5, 1.5), steel, 5.5, 8, 0); // spine
    add(chair, rbox(14, 3, 5, 1.2), steel, backX - 2, seatTop - 11.5, 0); // spine to seat
    add(back, rbox(3, 18, 30, 1.4), mat(0x353b46, { roughness: 0.9 }), 0.2, 16, 0); // lumbar pad

    // Keyboard sits a little in from the desk edge; once seated, avatar and
    // chair roll in so the hands land on the home row.
    const scoot = Math.max(0, -AVATAR.keyboardReach * H - (keyboardX + 2));

    for (const m of materials) m.userData.baseOpacity = m.opacity;
    return {
      group,
      chair,
      scoot,
      materials,
      fading: null,
      screen: { canvas: screenCanvas, texture: screenTexture, key: '' },
      screenWorld: new THREE.Vector3(),
      screenMesh: screen,
      // Walking past: the desk's half width and the chair's reach, toward the viewer.
      deskHalfWidth: DESK.width / 2,
      chairReach: CHAIR.reach,
    };
  }

  /** A backrest panel curving gently around the sitter; front face at x = 0. */
  _backrestGeometry(width, thickness, height) {
    const radius = 110;
    const shape = new THREE.Shape();
    const steps = 16;
    const front = [];
    for (let i = 0; i <= steps; i++) {
      const u = -width / 2 + (width * i) / steps;
      front.push(new THREE.Vector2(u, radius - Math.sqrt(radius * radius - u * u)));
    }
    // Shape x is across the chair, y is depth (positive toward the back).
    shape.moveTo(front[0].x, -front[0].y);
    for (const p of front) shape.lineTo(p.x, -p.y);
    for (const p of [...front].reverse()) shape.lineTo(p.x, -p.y + thickness);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: true,
      bevelThickness: 1.2,
      bevelSize: 1.2,
      bevelSegments: 3,
      curveSegments: 8,
    });
    // Shape x → world z, shape y → world x, extrusion → world y.
    geometry.applyMatrix4(
      new THREE.Matrix4().makeBasis(
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(0, 1, 0),
      ),
    );
    geometry.computeVertexNormals();
    return geometry;
  }

  /** A static app screen for the phone on the desk. */
  _phoneTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 136;
    canvas.height = 292;
    const ctx = canvas.getContext('2d');
    const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bg.addColorStop(0, '#ff8a4c');
    bg.addColorStop(1, '#e5487d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.roundRect(14, 34, 70, 12, 6);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.roundRect(12, 64 + i * 52, 112, 42, 10);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(32, 85 + i * 52, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(50, 78 + i * 52, 60 - i * 6, 7, 3.5);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.roundRect(24, 270, 88, 6, 3);
    ctx.fill();
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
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
  // Walk path
  // -------------------------------------------------------------------------

  /**
   * Where the avatar is (avatar units, desk origin) and which way it faces.
   *
   * The avatar never crosses the furniture's footprint: it stands and walks
   * in a lane in front of the desk and chair (toward the viewer), then curves
   * in and walks straight back into the gap between desk and chair, and
   * turns to face the desk.
   */
  _pathPose(s) {
    const f = this.furniture;
    const startX = (s.heroX - s.chairX) / s.unit;
    const side = startX < 0 ? -1 : 1; // which side of the desk spot the walk starts
    // Coming from the desk side passes the desk; from the other, the chair.
    const lane = (side < 0 ? f.deskHalfWidth : f.chairReach) + BODY_CLEARANCE;
    const radius = Math.min(45, lane - 15);
    const straight = Math.max(0, Math.abs(startX) - radius);
    const arc = (Math.PI / 2) * radius;
    const final = lane - radius;
    const length = straight + arc + final;

    let x;
    let z;
    let yaw;
    let u = s.walkProgress * length;
    if (u <= straight) {
      x = startX - side * u;
      z = lane;
      yaw = -side * (Math.PI / 2);
    } else if (u <= straight + arc) {
      const phi = (u - straight) / radius;
      x = side * (radius - radius * Math.sin(phi));
      z = lane - radius + radius * Math.cos(phi);
      yaw = -side * (Math.PI / 2 + phi);
    } else {
      x = 0;
      z = Math.max(0, final - (u - straight - arc));
      yaw = -side * Math.PI;
    }
    if (s.walkProgress <= 0) {
      // Standing at the start: turning from the viewer to the walk direction.
      yaw = s.facing * (Math.PI / 2);
    } else if (s.deskTurn > 0) {
      // Quarter turn from facing away from the viewer to facing the desk.
      yaw = -side * Math.PI + s.deskTurn * (Math.PI / 2);
    }
    if (s.walkProgress <= 0) u = 0;
    return { x, z, yaw, walked: u };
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

    const pose = this._pathPose(s);
    const avatarX = s.chairX + pose.x * s.unit;
    this.rim.target.position.set(avatarX, floorY, 0);
    this.rim.position.set(avatarX + h * 0.8, floorY + h * 0.8, -h);

    this._updateFurniture(s, floorY, time);
    this._updateAvatar(s, floorY, time, pose);

    this.renderer.render(this.scene, this.camera);
  }

  _updateFurniture(s, floorY, time) {
    const f = this.furniture;
    f.group.visible = s.deskOpacity > 0.001;
    f.group.position.set(s.chairX, floorY, 0);
    f.group.scale.setScalar(s.unit);
    f.chair.position.x = -f.scoot * this._typing(s);

    // Transparent only while fading in: sorting a solid setup is cleaner.
    const fading = s.deskOpacity < 0.999;
    if (fading !== f.fading) {
      f.fading = fading;
      for (const m of f.materials) {
        m.transparent = fading;
        m.depthWrite = true;
        m.needsUpdate = true;
      }
    }
    for (const m of f.materials) m.opacity = m.userData.baseOpacity * s.deskOpacity;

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
      const scale = height / 84;
      ctx.globalAlpha = s.screenOn;
      // Editor chrome: title bar and a file tree.
      ctx.fillStyle = '#0d1220';
      ctx.fillRect(0, 0, width, 6 * scale);
      ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc((4 + i * 4) * scale, 3 * scale, 1.2 * scale, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = '#10172a';
      ctx.fillRect(0, 6 * scale, 26 * scale, height);
      ctx.fillStyle = '#3a4560';
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.roundRect((4 + (i % 3) * 2) * scale, (11 + i * 6) * scale, (14 - (i % 3) * 2) * scale, 2.5 * scale, 1.2 * scale);
        ctx.fill();
      }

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
      const total = lines.reduce((sum, [, segs]) => sum + segs.reduce((a, [w]) => a + w, 0), 0);
      let budget = total * s.codeReveal;
      let cursor = [32, 12];
      lines.forEach(([indent, segs], i) => {
        if (budget <= 0) return;
        const y = 12 + i * 8.5;
        let x = 32 + indent * 0.8;
        for (const [segWidth, color] of segs) {
          if (budget <= 0) break;
          const drawn = Math.min(segWidth, budget);
          budget -= drawn;
          ctx.fillStyle = colors[color];
          ctx.beginPath();
          ctx.roundRect(x * scale, y * scale, drawn * 0.8 * scale, 4 * scale, 2 * scale);
          ctx.fill();
          x += drawn * 0.8 + 2.5;
          cursor = [x - 1, y];
        }
      });
      if (cursorOn) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cursor[0] * scale, (cursor[1] - 1) * scale, 1.5 * scale, 6 * scale);
      }
      ctx.globalAlpha = 1;
    }
    screen.texture.needsUpdate = true;
  }

  /** Typing amount, 0 when the model has no typing clip. */
  _typing(s) {
    return this.avatar?.actions.type ? s.type : 0;
  }

  _updateAvatar(s, floorY, time, pose) {
    const a = this.avatar;
    if (!a) return;

    const scale = (s.unit * AVATAR_UNITS_TALL) / a.height;
    a.root.scale.setScalar(scale);
    // Rolls in toward the keyboard with the chair once typing starts.
    const scoot = this.furniture.scoot * this._typing(s);
    a.root.position.set(s.chairX + (pose.x - scoot) * s.unit, floorY, pose.z * s.unit);
    a.root.rotation.y = pose.yaw;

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
    // driven for loops. The walk cycle follows the distance along the path,
    // so the feet don't slide.
    const loop = (action, t) => action.getClip().duration > 0 ? t % action.getClip().duration : 0;
    const times = {
      idle: (action) => loop(action, time),
      wave: (action) => loop(action, time),
      type: (action) => loop(action, time),
      walk: (action) => {
        const cycles = pose.walked / (AVATAR.strideLength * AVATAR_UNITS_TALL);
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
