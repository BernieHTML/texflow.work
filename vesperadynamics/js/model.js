// Loads the Shapr3D export and pulls out the inlet and the handle, each with a
// finished material. The CAD shapes are not altered. The CAD's block rover is
// left out: js/rover.js draws the rover instead.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { box, standard } from './kit.js';

export const MODEL_URL = 'assets/models/scirv.glb';

// Where the open mouth of each connector half sits in the CAD file (metres).
const HANDLE_MOUTH = new THREE.Vector3(-0.1019, 0.0602, -0.5703);
const INLET_MOUTH = new THREE.Vector3(-0.0204, 0.0652, -0.3799);
export const INSERTION = 0.062; // how far the handle slides over the inlet

// The framing the scroll scene ends on and the interactive viewer starts from.
// Positions are relative to the inlet's mouth, so the two pictures line up.
export function connectorView(aspect) {
  const target = new THREE.Vector3(-0.13, 0, 0);
  const distance = 1.02 * Math.max(1, 1.45 / aspect);
  const position = new THREE.Vector3(-0.42, 0.42, 1).setLength(distance).add(target);
  return { target, position, distance, fov: 32 };
}

// Index = mesh index in the export, so CAD colours map to finished materials.
function materials() {
  const key = standard(0xd8362a, 0.45, 0.1);
  return {
    0: standard(0x8d9590, 0.38, 0.8),   // connector shells
    2: key,
    3: standard(0x1d4fd0, 0.5, 0.1),    // insulating liner
    4: standard(0xd3d9d3, 0.48, 0.05),  // handle body
    5: standard(0xd0703a, 0.28, 0.95),  // inlet pins
    7: standard(0xe2b53c, 0.28, 0.95),  // handle sockets
    8: key, 9: key, 10: key,
  };
}

function partOf(x, z) {
  if (z > 0.5) return null; // loose pin cluster left behind in the CAD file
  if (x < -0.021 && z < -0.5) return 'handle';
  return x < 0.1155 ? 'inlet' : null;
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
      const z = tri.reduce((sum, v) => sum + pos.getZ(v), 0) / 3;
      const part = partOf(x, z);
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
  parts.handle.children.forEach((m) => m.geometry.rotateY(Math.PI / 2));

  // One cosmetic touch: a sage band in the logo colour behind the handle's mouth.
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0688, 0.0688, 0.012, 64, 1, true), standard(0x6f7e72, 0.5, 0.2));
  band.geometry.rotateZ(Math.PI / 2).translate(-0.055, 0, 0);
  parts.handle.add(band);

  // Mounting plate behind the inlet, shown in the scene and in the viewer.
  const plate = box(0.012, 0.24, 0.24, standard(0xc3c9c4, 0.55, 0.35));
  plate.position.x = 0.142;
  parts.inlet.add(plate);
  return parts;
}
