# Models

## avatar.glb

My avatar, made with [Avaturn](https://avaturn.me). No animations of its own.

## animations.glb

Built by `tool/animations` (`npm install && npm run build`) from Mixamo clips
(Breathing Idle, Waving, Walking, Stand To Sit, Typing). It holds a bare
skeleton and five clips named idle, wave, walk, sit and type, retargeted to
the avatar's bones by name. The build also prints the chair and desk
measurements used in `scene/scene.js`.

## RobotExpressive.glb

The placeholder, kept as a fallback (`MODELS.robot` in `scene/scene.js`).


Model by [Tomás Laulhé](https://www.patreon.com/quaternius). Before using this
model on a project, consider supporting the creator's Patreon. CC0 1.0.

Modifications by [Don McCurdy](https://donmccurdy.com/):

- Added three facial expression morph targets
- Converted with FBX2GLTF
- Removed duplicate materials and reduced material metalness
