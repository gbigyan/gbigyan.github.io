// Converts the Mixamo FBX clips in ./clips into web/scene/models/animations.glb
// for the avatar in web/scene/models/avatar.glb, and prints the measurements
// scene.js needs (chair, desk, stride) as a config block to paste in.
//
//   npm install
//   npm run build
//
// The GLB holds a bare skeleton (no meshes or textures) plus five clips named
// idle, wave, walk, sit and type. Tracks target bones by name, so the clips
// play on any avatar with Mixamo bone names (Hips, Spine, LeftArm, ...).

import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// GLTFExporter reads its output Blob with the browser's FileReader.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
};

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const AVATAR = here('../../web/scene/models/avatar.glb');
const OUTPUT = here('../../web/scene/models/animations.glb');
const CLIPS = {
  idle: 'Breathing Idle.fbx',
  wave: 'Waving.fbx',
  walk: 'Walking.fbx',
  sit: 'Stand To Sit.fbx', // played forward by scroll, ends seated
  type: 'Typing.fbx', // seated loop, picks up where sit ends
};

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

const arrayBuffer = (path) => {
  const b = readFileSync(path);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};

/** Avatar with textures stripped: Node has no image decoder, and we only need the rig and mesh. */
async function loadAvatar(path) {
  const glb = Buffer.from(readFileSync(path));
  const jsonLength = glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20, 20 + jsonLength).toString('utf8'));
  const bin = glb.subarray(20 + jsonLength);
  delete json.images;
  delete json.textures;
  delete json.samplers;
  for (const m of json.materials ?? []) {
    const pbr = m.pbrMetallicRoughness ?? {};
    delete pbr.baseColorTexture;
    delete pbr.metallicRoughnessTexture;
    delete m.normalTexture;
    delete m.occlusionTexture;
    delete m.emissiveTexture;
    delete m.extensions;
  }
  json.extensionsUsed = (json.extensionsUsed ?? []).filter((e) => !e.startsWith('KHR_texture'));
  json.extensionsRequired = (json.extensionsRequired ?? []).filter((e) => !e.startsWith('KHR_texture'));

  let text = Buffer.from(JSON.stringify(json), 'utf8');
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const header = Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67, 0); // 'glTF'
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(20 + text.length + bin.length, 8);
  header.writeUInt32LE(text.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16); // 'JSON'
  const out = Buffer.concat([header, text, bin]);
  const gltf = await new GLTFLoader().parseAsync(
    out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength),
    '',
  );
  return gltf.scene;
}

const loadFbxClip = (file) =>
  new FBXLoader().parse(arrayBuffer(here(`clips/${file}`)), '').animations[0];

// ---------------------------------------------------------------------------
// Retargeting
// ---------------------------------------------------------------------------

const hipsTrack = (clip) =>
  clip.tracks.find((t) => t.name.replace(/^mixamorig:?/, '') === 'Hips.position');

/**
 * Mixamo names bones "mixamorig:Hips" (FBXLoader drops the colon). Strip the
 * prefix, keep rotations plus the hips position (scaled from Mixamo's
 * centimetres to the avatar), and drop scale tracks.
 */
function retarget(name, clip, hipsScale) {
  const tracks = [];
  for (const source of clip.tracks) {
    const track = source.clone();
    track.name = track.name.replace(/^mixamorig:?/, '');
    if (track.name.endsWith('.quaternion')) {
      tracks.push(track);
    } else if (track.name === 'Hips.position') {
      track.values = track.values.map((v) => v * hipsScale);
      tracks.push(track);
    }
  }
  return new THREE.AnimationClip(name, clip.duration, tracks).optimize();
}

/** Mean hips position over a clip. */
function meanHips(clip) {
  const { values } = hipsTrack(clip);
  const n = values.length / 3;
  const mean = new THREE.Vector3();
  for (let i = 0; i < n; i++) mean.add(new THREE.Vector3().fromArray(values, i * 3));
  return mean.divideScalar(n);
}

function lastHips(clip) {
  const { values } = hipsTrack(clip);
  return new THREE.Vector3().fromArray(values, values.length - 3);
}

function shiftHips(clip, offset) {
  const { values } = hipsTrack(clip);
  for (let i = 0; i < values.length; i += 3) {
    values[i] += offset.x;
    values[i + 1] += offset.y;
    values[i + 2] += offset.z;
  }
}

/** Removes forward root motion from a walk, returning the distance per cycle (0 if in place). */
function makeInPlace(clip) {
  const track = hipsTrack(clip);
  const { times, values } = track;
  const dz = values[values.length - 1] - values[2];
  if (Math.abs(dz) < 0.05) return 0;
  for (let i = 0; i < times.length; i++) {
    values[i * 3 + 2] -= dz * (times[i] / clip.duration);
  }
  return dz;
}

// ---------------------------------------------------------------------------
// Measuring poses on the avatar (model space: feet at y = 0, facing +z)
// ---------------------------------------------------------------------------

function pose(model, clip, time) {
  const mixer = new THREE.AnimationMixer(model);
  const action = mixer.clipAction(clip);
  action.play();
  action.time = time;
  mixer.update(0);
  model.updateMatrixWorld(true);
  return () => mixer.stopAllAction();
}

const boneWorld = (model, name) => model.getObjectByName(name).getWorldPosition(new THREE.Vector3());

/** Calls fn(x, y, z) for every skinned vertex in the current pose. */
function eachVertex(model, fn) {
  const v = new THREE.Vector3();
  model.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const count = o.geometry.attributes.position.count;
    for (let i = 0; i < count; i++) {
      o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
      fn(v.x, v.y, v.z);
    }
  });
}

/** Seat, and how far back the body reaches at backrest heights, for the current seated pose. */
function measureSeated(model, seatY) {
  const hips = boneWorld(model, 'Hips');
  let seat = Infinity;
  eachVertex(model, (x, y, z) => {
    // Underside of the pelvis: what rests on the seat.
    if (Math.abs(x - hips.x) < 0.1 && Math.abs(z - hips.z) < 0.1 && y < hips.y) seat = Math.min(seat, y);
  });
  const base = seatY ?? seat;
  // Lower back (where the backrest starts) and shoulder blades (its top).
  let back = Infinity;
  let shoulders = Infinity;
  eachVertex(model, (x, y, z) => {
    if (Math.abs(x - hips.x) > 0.2) return;
    if (y > base + 0.08 && y < base + 0.35) back = Math.min(back, z);
    if (y >= base + 0.35 && y < base + 0.55) shoulders = Math.min(shoulders, z);
  });
  return { hips, seat, back, shoulders };
}

// ---------------------------------------------------------------------------
// Posture
// ---------------------------------------------------------------------------

/** How far the head is in front of the ankles (m); negative leans back. */
function headOverFeet(model) {
  const feet = boneWorld(model, 'LeftFoot').add(boneWorld(model, 'RightFoot')).multiplyScalar(0.5);
  return boneWorld(model, 'Head').z - feet.z;
}

function meanHeadOverFeet(model, clip, until = clip.duration) {
  let sum = 0;
  let n = 0;
  for (let t = 0; t <= until; t += 1 / 15) {
    const stop = pose(model, clip, t);
    sum += headOverFeet(model);
    n++;
    stop();
  }
  return sum / n;
}

const SPINE = ['Spine', 'Spine1', 'Spine2'];

/**
 * Pitches the upper body forward by `angle` (radians), spread over the three
 * spine bones, keeping the clip's own sway. With `fade` (seconds) the
 * correction eases out over the start of the clip.
 */
function pitchSpine(model, clip, angle, fade = 0) {
  const fps = 30;
  const times = [];
  for (let t = 0; t < clip.duration; t += 1 / fps) times.push(t);
  times.push(clip.duration);
  const values = Object.fromEntries(SPINE.map((b) => [b, []]));
  const parentWorld = new THREE.Quaternion();
  const correction = new THREE.Quaternion();
  const local = new THREE.Quaternion();
  for (const t of times) {
    const stop = pose(model, clip, Math.min(t, clip.duration - 1e-4));
    const k = fade ? 1 - THREE.MathUtils.smoothstep(t, 0, fade) : 1;
    correction.setFromAxisAngle(new THREE.Vector3(1, 0, 0), (angle * k) / SPINE.length);
    for (const name of SPINE) {
      const bone = model.getObjectByName(name);
      bone.parent.getWorldQuaternion(parentWorld);
      // local' = parent⁻¹ · R · parent · local: R applied in model space.
      local
        .copy(parentWorld)
        .invert()
        .multiply(correction)
        .multiply(parentWorld)
        .multiply(bone.quaternion);
      values[name].push(...local.toArray());
    }
    stop();
  }
  const tracks = clip.tracks.filter((t) => !SPINE.some((b) => t.name === `${b}.quaternion`));
  for (const name of SPINE) {
    tracks.push(new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, values[name]));
  }
  return new THREE.AnimationClip(clip.name, clip.duration, tracks).optimize();
}

/**
 * Mixamo's standing idles lean back, with the head 8 to 11 cm behind the
 * ankles; on a camera-facing avatar that reads as tilting backwards. Returns
 * the forward pitch that puts the head just in front of the ankles.
 */
function uprightAngle(model, clip, until) {
  const target = 0.02;
  const lever = (() => {
    const stop = pose(model, clip, 0);
    const d = boneWorld(model, 'Head').y - boneWorld(model, 'Spine').y;
    stop();
    return d;
  })();
  let angle = 0;
  for (let i = 0; i < 3; i++) {
    const corrected = angle ? pitchSpine(model, clip, angle) : clip;
    angle += Math.atan((target - meanHeadOverFeet(model, corrected, until)) / lever);
  }
  return angle;
}

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------

const avatar = await loadAvatar(AVATAR);
avatar.updateMatrixWorld(true);
const hipsRestY = boneWorld(avatar, 'Hips').y;

const sources = Object.fromEntries(
  Object.entries(CLIPS).map(([name, file]) => [name, loadFbxClip(file)]),
);
// Standing hips height in the clips vs the avatar's own.
const sourceHipsY = hipsTrack(sources.idle).values[1];
const hipsScale = hipsRestY / sourceHipsY;
const clips = Object.fromEntries(
  Object.entries(sources).map(([name, clip]) => [name, retarget(name, clip, hipsScale)]),
);

const walkRootMotion = makeInPlace(clips.walk);

// Stand up straight. Sitting starts from the idle stance, so it gets the
// idle's correction, eased out as the body lowers.
const leanBefore = {};
const leanAfter = {};
const idleAngle = uprightAngle(avatar, clips.idle);
for (const [name, angle, fade] of [
  ['idle', idleAngle, 0],
  ['wave', uprightAngle(avatar, clips.wave), 0],
  ['sit', idleAngle, clips.sit.duration * 0.25],
]) {
  leanBefore[name] = meanHeadOverFeet(avatar, clips[name], name === 'sit' ? 0 : undefined);
  clips[name] = pitchSpine(avatar, clips[name], angle, fade);
  leanAfter[name] = meanHeadOverFeet(avatar, clips[name], name === 'sit' ? 0 : undefined);
}

// Typing is recorded around its own origin; move it to where sitting ends so
// blending from sit to type doesn't slide the body.
const sitEnd = lastHips(clips.sit);
const typeMean = meanHips(clips.type);
shiftHips(clips.type, sitEnd.clone().sub(typeMean));

// Standing height, measured the way scene.js does.
let stop = pose(avatar, clips.idle, 0);
const height = new THREE.Box3().setFromObject(avatar, true).getSize(new THREE.Vector3()).y;
stop();

// Stride: with root motion it's known; in place, the planted foot slides back
// one step per half cycle.
let stride = walkRootMotion;
if (!stride) {
  let min = Infinity;
  let max = -Infinity;
  for (let t = 0; t < clips.walk.duration; t += 1 / 60) {
    stop = pose(avatar, clips.walk, t);
    const z = boneWorld(avatar, 'LeftFoot').z;
    min = Math.min(min, z);
    max = Math.max(max, z);
    stop();
  }
  stride = 2 * (max - min);
}

stop = pose(avatar, clips.sit, clips.sit.duration - 1e-4);
const sat = measureSeated(avatar);
stop();

// Over the typing loop: hands (the keyboard goes under them), how far back
// the body ever reaches (the backrest stays behind that), and whether the
// pelvis ever dips into the seat.
const hands = new THREE.Vector3();
let samples = 0;
let lowestSeat = sat.seat;
for (let t = 0; t < clips.type.duration; t += 0.5) {
  stop = pose(avatar, clips.type, t);
  hands.add(boneWorld(avatar, 'LeftHandMiddle1')).add(boneWorld(avatar, 'RightHandMiddle1'));
  samples += 2;
  const m = measureSeated(avatar, sat.seat);
  sat.back = Math.min(sat.back, m.back);
  sat.shoulders = Math.min(sat.shoulders, m.shoulders);
  lowestSeat = Math.min(lowestSeat, m.seat);
  stop();
}
hands.divideScalar(samples);

// Export: a bare copy of the skeleton plus the clips.
const skeleton = new THREE.Group();
skeleton.name = 'AnimationRig';
skeleton.add(avatar.getObjectByName('Hips').clone(true));
const glb = await new GLTFExporter().parseAsync(skeleton, {
  binary: true,
  animations: Object.values(clips),
});
writeFileSync(OUTPUT, Buffer.from(glb));

const f = (v) => +(v / height).toFixed(3);
console.log(`Wrote ${OUTPUT} (${(glb.byteLength / 1024).toFixed(0)} KB)`);
console.log(`Clips: ${Object.values(clips).map((c) => `${c.name} ${c.duration.toFixed(2)}s`).join(', ')}`);
console.log(`Avatar height ${height.toFixed(3)}, hips ${hipsRestY.toFixed(3)}, clip hips scale ${hipsScale.toFixed(5)}`);
console.log(`Walk root motion ${walkRootMotion ? 'removed' : 'none (in place)'}`);
for (const name of Object.keys(leanBefore)) {
  console.log(`Head over ankles, ${name}: ${(leanBefore[name] * 100).toFixed(1)} cm → ${(leanAfter[name] * 100).toFixed(1)} cm`);
}
console.log(`Pelvis while typing dips ${((sat.seat - lowestSeat) * 100).toFixed(1)} cm below the seat`);
console.log('\nPaste into AVATAR in web/scene/scene.js (fractions of standing height):\n');
console.log(JSON.stringify({
  seatHeight: f(sat.seat),
  backrest: f(-sat.back),
  backrestTop: f(-sat.shoulders),
  deskHeight: +(f(hands.y) - 0.02).toFixed(3), // desk top just under the hands

  keyboardReach: f(hands.z),
  strideLength: f(stride),
}, null, 2));
