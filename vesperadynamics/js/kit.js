// Small building blocks shared by the 3D files. Units are metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const standard = (color, roughness, metalness = 0, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide, ...extra });

// Light wear for painted and fabric surfaces: soft stains, dust and, if asked
// for, quilted seams. Stops large white areas looking like plastic.
function wear(stain, seams = 0) {
  const size = 512, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, size, size);
  let seed = 11;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 260; i += 1) {
    const x = random() * size, y = random() * size, r = 12 + random() * 70;
    const blot = ctx.createRadialGradient(x, y, 0, x, y, r);
    blot.addColorStop(0, `rgba(70,68,62,${stain * random()})`);
    blot.addColorStop(1, 'rgba(70,68,62,0)');
    ctx.fillStyle = blot;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 2600; i += 1) {
    ctx.fillStyle = `rgba(50,50,48,${random() * stain * 1.6})`;
    ctx.fillRect(random() * size, random() * size, 1 + random() * 2, 1 + random() * 2);
  }
  ctx.strokeStyle = 'rgba(60,56,48,.5)';
  ctx.lineWidth = 3;
  for (let i = 0; i < seams; i += 1) {
    const at = ((i + 0.5) / seams) * size;
    ctx.strokeRect(at, -5, 0.1, size + 10);
    ctx.strokeRect(-5, at, size + 10, 0.1);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

export const paint = {
  white: standard(0xc4c6c4, 0.5, 0.05, { map: wear(0.035) }),
  fabric: standard(0xbdbcb7, 0.95, 0, { map: wear(0.08) }),
  cream: standard(0xaaa596, 0.92, 0, { map: wear(0.12, 14) }),
  grey: standard(0x7d837f, 0.5, 0.6),
  dark: standard(0x1c1f1d, 0.6, 0.3),
  rubber: standard(0x232524, 0.85, 0.1),
  steel: standard(0xb9bdbb, 0.3, 0.85),
  glass: standard(0x0b0f12, 0.08, 0.9),
  gold: standard(0xd9a441, 0.18, 0.95),
  foil: standard(0xd9a94e, 0.34, 0.6),
  blue: standard(0x26358f, 0.45, 0.25),
  sage: standard(0x6f8f7b, 0.6, 0.05),
  cable: standard(0xd4d6d2, 0.6),
};

export function solid(geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
export const box = (w, h, d, material, x, y, z) => solid(new THREE.BoxGeometry(w, h, d), material, x, y, z);
export const soft = (w, h, d, r, material, x, y, z) => solid(new RoundedBoxGeometry(w, h, d, 4, r), material, x, y, z);
export const cylinder = (r, length, material, x, y, z, segments = 24) =>
  solid(new THREE.CylinderGeometry(r, r, length, segments), material, x, y, z);
export const turned = (mesh, x = 0, y = 0, z = 0) => { mesh.rotation.set(x, y, z); return mesh; };

export function tube(points, radius, material, segments = 60) {
  return solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 10), material);
}

const UP = V(0, 1, 0);
export function between(mesh, a, b, length = 1) {
  const along = b.clone().sub(a);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.y = along.length() / length;
  mesh.quaternion.setFromUnitVectors(UP, along.normalize());
  return mesh;
}
export const rod = (a, b, r, material) => between(cylinder(r, 1, material, 0, 0, 0, 12), a, b);

// Merges a finished group into one mesh per material, so it draws quickly.
export function bake(group) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert();
  const byMaterial = new Map();
  group.traverse((node) => {
    if (!node.isMesh) return;
    const source = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone();
    const geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) geometry.setAttribute(name, source.getAttribute(name));
    geometry.applyMatrix4(inverse.clone().multiply(node.matrixWorld));
    if (!byMaterial.has(node.material)) byMaterial.set(node.material, []);
    byMaterial.get(node.material).push(geometry);
  });
  const out = new THREE.Group();
  for (const [material, list] of byMaterial) out.add(solid(mergeGeometries(list), material));
  return out;
}
