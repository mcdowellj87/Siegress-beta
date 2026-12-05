import * as THREE from 'three';
import { createBlackPrism } from './prism.js';

// Set true to use the rectangular prism even when player.glb exists.
export const HIDE_PLAYER_GLB = true;

export const PLAYER_MODEL_URL = './assets/player/player.glb';

export function createPlayerAvatarSystem({ scene, loader, playerCapsuleH, playerRadius,
  defaultCharacterRadius, getObscurePlayerModel = () => false,
  hidePlayerGlb = HIDE_PLAYER_GLB }) {
  const height = (playerCapsuleH + 2 * playerRadius) * 0.03 * (2 / 3);
  const root = new THREE.Group();
  root.name = 'Player';
  scene.add(root);
  const fallback = createBlackPrism(height, playerRadius * 2 * 1.05 * 0.02,
    playerRadius * 2 * 0.85 * 0.02);
  root.add(fallback);
  let visible = true, model, mixer, hips, hipsOrigin, pendingLoad;
  let state = 'idle', actions = {}, radius = defaultCharacterRadius;
  const hipsUp = new THREE.Vector3(0, 1, 0);
  const hipsDelta = new THREE.Vector3();
  const orbitOffset = new THREE.Vector3(0, height / 2, 0);

  function ensureReady() { root.visible = visible && !getObscurePlayerModel(); }

  function play(next) {
    if (next === state && actions[next]?.isRunning()) return;
    const previous = actions[state];
    state = next;
    const action = actions[next];
    if (!action) return;
    action.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (previous && previous !== action) action.crossFadeFrom(previous, 0.16, false);
  }

  async function loadModel() {
    ensureReady();
    if (hidePlayerGlb || model) return root;
    if (pendingLoad) return pendingLoad;
    pendingLoad = (async () => {
      const asset = await loader.loadAsync(PLAYER_MODEL_URL);
      const nextModel = asset.scene;
      const nextMixer = new THREE.AnimationMixer(nextModel);
      const nextActions = {};
      for (const name of ['idle', 'walk', 'run']) {
        const clip = asset.animations.find(c => c.name.toLowerCase() === name);
        if (!clip) throw new Error(`Player is missing her ${name} animation`);
        nextActions[name] = nextMixer.clipAction(clip);
      }
      nextModel.traverse(o => {
        if (o.isBone && /hips/i.test(o.name)) hips = o;
        if (!o.isMesh) return;
        o.castShadow = false;
        o.receiveShadow = false;
        o.frustumCulled = false;
        for (const material of [].concat(o.material)) {
          if (material.map) {
            material.map.anisotropy = 4;
            // Keep her painted colors readable in the world's deep night shadows.
            material.emissiveMap = material.map;
            material.emissive.set(0xffffff);
            material.emissiveIntensity = 0.65;
          }
          // Keep the imported color, metallic, and roughness maps.
          material.transparent = false;
          material.opacity = 1;
        }
      });
      if (hips) {
        hipsOrigin = hips.position.clone();
        // FBX rigs can rotate the bone's parent: its local Y may be forward.
        const parentRotation = hips.parent.getWorldQuaternion(new THREE.Quaternion());
        hipsUp.set(0, 1, 0).applyQuaternion(parentRotation.invert()).normalize();
      }
      nextModel.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(nextModel);
      const size = box.getSize(new THREE.Vector3());
      if (!Number.isFinite(size.y) || size.y <= 0) throw new Error('Invalid Player model size');
      const scale = height / size.y;
      const center = box.getCenter(new THREE.Vector3());
      nextModel.scale.setScalar(scale);
      nextModel.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      model = nextModel;
      mixer = nextMixer;
      actions = nextActions;
      root.add(model);
      root.remove(fallback);
      fallback.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
      radius = Math.max(defaultCharacterRadius, Math.max(size.x, size.z) * scale * 0.5);
      const desired = state;
      state = '';
      play(desired);
      ensureReady();
      return root;
    })().catch(error => {
      pendingLoad = null;
      console.warn('[player] Player could not load; keeping placeholder.', error);
      return root;
    });
    return pendingLoad;
  }

  ensureReady();
  return {
    root, ensureReady, loadModel,
    whenViewsReady: () => pendingLoad || Promise.resolve(),
    setCelShading() {},
    requestWalkCycle() { if (state === 'idle') play('walk'); },
    setMode(running, moving) { play(moving ? (running ? 'run' : 'walk') : 'idle'); },
    setVisible(value) { visible = !!value; ensureReady(); },
    updateMixers(dt) {
      mixer?.update(dt);
      // Gameplay moves the capsule; retain vertical gait motion without root-motion drift.
      if (hips && hipsOrigin) {
        hipsDelta.copy(hips.position).sub(hipsOrigin);
        const verticalMotion = hipsDelta.dot(hipsUp);
        hips.position.copy(hipsOrigin).addScaledVector(hipsUp, verticalMotion);
      }
      ensureReady();
    },
    getOrbitCenter(target) { return root.localToWorld(target.copy(orbitOffset)); },
    get characterRadius() { return radius; },
    get view() { return { character: 'Player', state, ready: !!model }; }
  };
}
