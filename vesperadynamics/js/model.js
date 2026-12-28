// Loads the Shapr3D export and pulls out the inlet and the handle, each with a
// finished material. The CAD shapes are not altered. The CAD's block rover is
// left out: js/rover.js draws the rover instead.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { box, standard } from './kit.js';

export const MODEL_URL = 'assets/models/scirv-connector.glb';

// Where the open mouth of each connector half sits in the CAD file (metres).
// Both halves already face each other along x.
const HANDLE_MOUTH = new THREE.Vector3(-0.0042, -0.045, -0.3678);
const INLET_MOUTH = new THREE.Vector3(0.3696, -0.045, -0.4598);
export const INSERTION = 0.075; // the nose slides into the inlet up to its flange

// The framing the scroll scene ends on and the interactive viewer starts from.
// Positions are relative to the inlet's mouth, so the two pictures line up.
export function connectorView(aspect) {
  const target = new THREE.Vector3(-0.09, 0, 0);
  const distance = 1.02 * Math.max(1, 1.45 / aspect);
  const position = new THREE.Vector3(-0.42, 0.42, 1).setLength(distance).add(target);
  return { target, position, distance, fov: 32 };
}

// Index = mesh index in the export, so CAD colours map to finished materials.
function materials() {
  const shell = standard(0x4a9856, 0.45, 0.1);
  const key = standard(0xd8362a, 0.45, 0.1);
  return {
    0: shell, 2: shell, 6: shell,       // handle body and connector shells
    1: standard(0x1c1f1d, 0.6, 0.3),    // inside the sockets
    3: key, 4: key, 11: key, 12: key,
    5: standard(0x1d4fd0, 0.5, 0.1),    // insulating liner
    7: standard(0x66c956, 0.5, 0.05),   // grip
    8: standard(0xd0703a, 0.28, 0.95),  // handle pins
    10: standard(0xe2b53c, 0.28, 0.95), // inlet sockets
  };
}

// The file also holds a block rover (mesh 9 and its wheels) and loose pins.
function partOf(id, x, y, z) {
  if (id === 9) return null;
  if (x > -0.34 && x < 0 && z < -0.2) return 'handle';
  const fromAxis = Math.hypot(y - INLET_MOUTH.y, z - INLET_MOUTH.z);
  return x > 0.36 && x < 0.506 && fromAxis < 0.09 ? 'inlet' : null;
}

export async function loadModel() {
  const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
  const mats = materials();
  const parts = { inlet: new THREE.Group(), handle: new THREE.Group() };
  const meshes = [];
  gltf.scene.traverse((node) => { if (node.isMesh) meshes.push(node); });

  for (const mesh of meshes) {
    const id = gltf.parser.associations.get(mesh).meshes;
    const pos = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    const buckets = { inlet: [], handle: [] };
    for (let i = 0; i < index.count; i += 3) {
      const tri = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      const x = tri.reduce((sum, v) => sum + pos.getX(v), 0) / 3;
      const y = tri.reduce((sum, v) => sum + pos.getY(v), 0) / 3;
      const z = tri.reduce((sum, v) => sum + pos.getZ(v), 0) / 3;
      const part = partOf(id, x, y, z);
      if (part) buckets[part].push(...tri);
    }
    for (const [name, tris] of Object.entries(buckets)) {
      if (!tris.length) continue;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', pos);
      geometry.setAttribute('normal', mesh.geometry.attributes.normal);
      geometry.setIndex(tris);
      const out = new THREE.Mesh(geometry.toNonIndexed(), mats[id]);
      out.castShadow = out.receiveShadow = true;
      parts[name].add(out);
    }
  }

  // Put each connector half's origin at its mouth. The handle points along +x.
  const recentre = (group, origin) => group.children.forEach((m) => m.geometry.translate(-origin.x, -origin.y, -origin.z));
  recentre(parts.handle, HANDLE_MOUTH);
  recentre(parts.inlet, INLET_MOUTH);

  // Mounting plate behind the inlet, shown in the scene and in the viewer.
  const plate = box(0.012, 0.24, 0.24, standard(0xc3c9c4, 0.55, 0.35));
  plate.position.x = 0.142;
  parts.inlet.add(plate);
  return parts;
}
