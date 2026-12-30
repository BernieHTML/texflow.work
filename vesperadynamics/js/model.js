// Loads the two halves of the connector, taken from the team's Shapr3D export by
// _src/connector-model/extract.py, and gives them finished materials. The CAD
// shapes are not altered. Each half's origin is its open mouth: the handle points
// along +x and the inlet opens toward -x.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { box, cylinder, turned, standard } from './kit.js';

const MODEL_URL = new URL('../assets/models/scirv-connector-striped.glb', import.meta.url).href;
export const INSERTION = 0.075; // the nose slides in until it meets the inlet's keys

// The framing the scroll scene ends on and the interactive viewer starts from.
// Positions are relative to the inlet's mouth, so the two pictures line up.
export function connectorView(aspect) {
  const target = new THREE.Vector3(-0.09, 0, 0);
  const distance = 1.02 * Math.max(1, 1.45 / aspect);
  const position = new THREE.Vector3(-0.42, 0.42, 1).setLength(distance).add(target);
  return { target, position, distance, fov: 32 };
}

// The CAD colours, by material name in the model file.
const materials = () => ({
  steel: standard(0xd2d5d5, 0.3, 0.85),
  lining: standard(0xb4b8b8, 0.4, 0.7),
  body: standard(0x74787a, 0.5, 0.25),
  collar: standard(0x9a9448, 0.55, 0.15),
  yellow: standard(0xf5c518, 0.5),
  black: standard(0x15171a, 0.55),
  white: standard(0xe8eae8, 0.5),
  key: standard(0xd8362a, 0.45, 0.1),
  pin: standard(0xe07a34, 0.28, 0.9),
  socket: standard(0xe2b53c, 0.28, 0.95),
});

// Shortens the handle's two loose cords to a sleeve, where a scene's own cable
// takes over. The cable starts at CORD_END.
export const CORD_END = new THREE.Vector3(-0.44, 0.0123, -0.0033);
export function sleeveCords(handle) {
  for (const mesh of handle.children) {
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i += 1) if (position.getX(i) < CORD_END.x) position.setX(i, CORD_END.x);
  }
  handle.add(turned(cylinder(0.025, 0.045, standard(0x1c1f1d, 0.6, 0.3), CORD_END.x + 0.012, CORD_END.y, CORD_END.z), 0, 0, Math.PI / 2));
}

export async function loadModel() {
  const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
  const finish = materials();
  const parts = {};
  for (const name of ['handle', 'inlet']) {
    parts[name] = new THREE.Group();
    const meshes = [];
    gltf.scene.getObjectByName(name).traverse((node) => { if (node.isMesh) meshes.push(node); });
    for (const mesh of meshes) {
      mesh.material = finish[mesh.material.name];
      mesh.castShadow = mesh.receiveShadow = true;
      parts[name].add(mesh);
    }
  }

  // Mounting plate behind the inlet, shown in the scene and in the viewer.
  const plate = box(0.012, 0.24, 0.24, standard(0xc3c9c4, 0.55, 0.35));
  plate.position.x = 0.142;
  parts.inlet.add(plate);
  return parts;
}
