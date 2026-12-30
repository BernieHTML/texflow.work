// The lunar surface: seeded, so it is the same on every visit. Units are metres.
import * as THREE from 'three';
import { V } from './kit.js';
import { light, pause } from './device.js';

let seed = 7;
export const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const step = THREE.MathUtils.smoothstep, mix = THREE.MathUtils.lerp;
const hash = (x, z) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const u = step(x - xi, 0, 1), v = step(z - zi, 0, 1);
  return mix(mix(hash(xi, zi), hash(xi + 1, zi), u), mix(hash(xi, zi + 1), hash(xi + 1, zi + 1), u), v) - 0.5;
}

const craters = Array.from({ length: 130 }, () => {
  const angle = random() * Math.PI * 2, distance = 7 + random() * 100;
  return { x: Math.cos(angle) * distance, z: Math.sin(angle) * distance, r: 0.7 + random() ** 3 * 9 };
});

// Places that need level ground: [x, z, radius].
const LEVEL = [[-15, -26, 9], [17, -30, 11], [-7.5, -7, 2.5], [4, -44, 5], [24, -15, 4]];

export function height(x, z) {
  let y = noise(x * 0.06, z * 0.06) * 2.6 + noise(x * 0.24, z * 0.24) * 0.6 + noise(x * 1.1, z * 1.1) * 0.08;
  for (const c of craters) {
    const dx = x - c.x, dz = z - c.z, reach = c.r * 1.7;
    if (dx > reach || dx < -reach || dz > reach || dz < -reach) continue; // most craters are nowhere near
    const d = Math.hypot(dx, dz) / c.r;
    if (d < 1) y += (d * d - 1) * c.r * 0.2 + c.r * 0.06;
    else if (d < 1.7) y += c.r * 0.06 * (1 - (d - 1) / 0.7);
  }
  for (const [lx, lz, r] of LEVEL) y *= step(Math.hypot(x - lx, z - lz), r * 0.7, r * 1.6);
  // Hills on the horizon, higher to the left.
  const far = Math.hypot(x, z);
  if (far > 60) y += step(far, 60, 135) * (5 + noise(x * 0.022 + 3, z * 0.022) * 22 + step(-x, 10, 90) * 11);
  // Level ground around the unit and along the rover's path.
  return y * step(Math.hypot(Math.max(0, x - 15, -4 - x), z), 2.2, 8);
}

function grainTexture() {
  const size = 1024, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 42000; i += 1) {
    const r = random() ** 6 * 5 + 0.5;
    const light = random() > 0.5;
    ctx.fillStyle = light ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.15)';
    ctx.beginPath();
    ctx.arc(random() * size, random() * size, r, 0, 7);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

export async function createTerrain() {
  const SIZE = 320, HALF = SIZE / 2, CELLS = 300;
  const geometry = new THREE.PlaneGeometry(SIZE, SIZE, CELLS, CELLS).rotateX(-Math.PI / 2);
  const pos = geometry.attributes.position;
  // Pull vertices toward the middle so detail is densest near the unit.
  const pull = (v) => Math.sign(v) * (Math.abs(v) / HALF) ** 2 * HALF;
  for (let i = 0; i < pos.count; i += 1) {
    if (i % 15000 === 14999) await pause();
    const x = pull(pos.getX(i)), z = pull(pos.getZ(i));
    pos.setXYZ(i, x, height(x, z), z);
    geometry.attributes.uv.setXY(i, x / 3.2, z / 3.2);
  }
  geometry.computeVertexNormals();
  await pause();
  const grain = grainTexture();
  await pause();
  const ground = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x77777a, roughness: 1, map: grain, bumpMap: grain, bumpScale: 2.2 }));
  ground.receiveShadow = true;

  // Lumpy boulder: nudge every vertex by a value that depends on its position.
  const boulder = new THREE.IcosahedronGeometry(1, light ? 1 : 2);
  const bp = boulder.attributes.position;
  for (let i = 0; i < bp.count; i += 1) {
    const v = V(0, 0, 0).fromBufferAttribute(bp, i);
    v.multiplyScalar(0.92 + noise(v.x * 1.4 + 5, v.y * 1.4 + v.z * 1.9 + 9) * 0.75);
    bp.setXYZ(i, v.x, v.y, v.z);
  }
  boulder.computeVertexNormals();
  // Rocks beyond the sun's shadow area are drawn separately, without shadows.
  const ROCKS = 700, near = [], far = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < ROCKS; i += 1) {
    const angle = random() * Math.PI * 2, distance = 2 + random() ** 1.7 * 60;
    const x = Math.cos(angle) * distance, z = Math.sin(angle) * distance;
    const busy = (Math.abs(z) < 2 && x > -4.5 && x < 16) || LEVEL.some(([lx, lz, r]) => Math.hypot(x - lx, z - lz) < r);
    const nearCamera = z > 1 && distance < 14; // keep big rocks out of the lens
    const s = busy ? 0.004 + random() * 0.012 : 0.012 + random() ** 9 * (nearCamera ? 0.07 : 0.5);
    dummy.position.set(x, height(x, z) + s * 0.25, z);
    dummy.rotation.set(random() * 6, random() * 6, random() * 6);
    dummy.scale.set(s, s * 0.7, s * 1.1);
    dummy.updateMatrix();
    (distance < 28 ? near : far).push(dummy.matrix.clone());
  }
  const stone = new THREE.MeshStandardMaterial({ color: 0x66666a, roughness: 1 });
  const group = new THREE.Group();
  group.add(ground);
  for (const places of [near, far]) {
    const rocks = new THREE.InstancedMesh(boulder, stone, places.length);
    places.forEach((matrix, i) => rocks.setMatrixAt(i, matrix));
    rocks.castShadow = places === near;
    rocks.receiveShadow = true;
    group.add(rocks);
  }
  return group;
}

// A pair of wheel tracks pressed along a path of [x, z] points.
export function createTracks(paths, gauge = 1.92, width = 0.42) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const edge = ctx.createLinearGradient(0, 0, 64, 0);
  edge.addColorStop(0, 'rgba(190,190,190,0)');
  edge.addColorStop(0.16, 'rgba(190,190,190,.5)');
  edge.addColorStop(0.3, 'rgba(30,30,32,.5)');
  edge.addColorStop(0.7, 'rgba(30,30,32,.5)');
  edge.addColorStop(0.84, 'rgba(190,190,190,.5)');
  edge.addColorStop(1, 'rgba(190,190,190,0)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, 64, 32);
  ctx.strokeStyle = 'rgba(175,175,175,.5)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(16, 26); ctx.lineTo(32, 8); ctx.lineTo(48, 26);
  ctx.stroke();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const points = [], uvs = [], index = [];
  for (const path of paths) {
    const curve = new THREE.CatmullRomCurve3(path.map(([x, z]) => V(x, 0, z)));
    const length = curve.getLength(), steps = Math.ceil(length / 0.35);
    for (const side of [-1, 1]) {
      for (let i = 0; i <= steps; i += 1) {
        const p = curve.getPointAt(i / steps), t = curve.getTangentAt(i / steps);
        for (const edgeSide of [-1, 1]) {
          const offset = (side * gauge + edgeSide * width) / 2;
          const x = p.x - t.z * offset, z = p.z + t.x * offset;
          points.push(x, height(x, z) + 0.012 + Math.hypot(x, z) * 0.0012, z);
          uvs.push((edgeSide + 1) / 2, (i / steps) * length * 5);
        }
        if (i < steps) {
          const a = points.length / 3 - 2;
          index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    map, transparent: true, opacity: 0.75, roughness: 1, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  mesh.receiveShadow = true;
  return mesh;
}
