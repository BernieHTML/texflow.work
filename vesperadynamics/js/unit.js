// The SCIRV unit, built from the dimensioned drawing in the technical document
// (front 750, skirt 870, depth 420 / 540, height 1650, radiator 510 x 510 mm).
// The front faces +z and the feet stand on y = 0.
import * as THREE from 'three';
import { V, paint, standard, solid, box, soft, cylinder, turned, tube, rod, bake } from './kit.js';

const BASE = 0.155; // underside of the skirt above the ground
const TOP = BASE + 1.65;
const FRONT = 0.21; // front face of the body
export const REEL = V(0.05, 0.655, FRONT + 0.075);
export const GRID_PORT = V(-0.47, 0.42, 0);

function label(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1c1f1d';
  ctx.font = '600 44px Montserrat, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 124, 34);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.045), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6 }));
  return mesh;
}

// Rectangular skirt: straight walls with a sloped shoulder up to the body.
function skirt() {
  const ring = (w, d, y) => [[-w, y, d], [w, y, d], [w, y, -d], [-w, y, -d]];
  const rings = [ring(0.435, 0.27, BASE), ring(0.435, 0.27, BASE + 0.333), ring(0.375, 0.21, BASE + 0.397)];
  const points = [], uvs = [];
  for (let k = 0; k < 2; k += 1) for (let i = 0; i < 4; i += 1) {
    const a = rings[k][i], b = rings[k][(i + 1) % 4], c = rings[k + 1][(i + 1) % 4], d = rings[k + 1][i];
    points.push(...a, ...b, ...c, ...a, ...c, ...d);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return solid(geometry, paint.white);
}

const eye = (x, y, z) => solid(new THREE.TorusGeometry(0.026, 0.008, 8, 20), paint.steel, x, y, z);

function foot(angle, reach) {
  const leg = new THREE.Group();
  const { grey, steel, dark } = paint;
  leg.add(box(0.07, 0.15, 0.016, steel, 0, 0.26, reach + 0.008));
  for (const x of [-0.022, 0.022]) for (const y of [0.205, 0.315]) leg.add(turned(cylinder(0.006, 0.01, dark, x, y, reach + 0.02, 8), Math.PI / 2));
  leg.add(rod(V(0, 0.29, reach + 0.02), V(0, 0.075, reach + 0.115), 0.021, grey));
  leg.add(rod(V(0, 0.2, reach + 0.02), V(0, 0.14, reach + 0.08), 0.012, steel));
  leg.add(turned(cylinder(0.03, 0.05, steel, 0, 0.07, reach + 0.115), 0, 0, Math.PI / 2));
  leg.add(solid(new THREE.CylinderGeometry(0.03, 0.058, 0.03, 28), grey, 0, 0.035, reach + 0.115));
  leg.add(cylinder(0.062, 0.02, dark, 0, 0.01, reach + 0.115, 28));
  leg.rotation.y = angle;
  return leg;
}

export function createUnit(logo) {
  const { white, grey, dark, steel, foil } = paint;
  const body = new THREE.Group();
  body.add(soft(0.75, TOP - BASE - 0.38, 0.42, 0.012, white, 0, (TOP + BASE + 0.38) / 2, 0), skirt());
  body.add(box(0.86, 0.02, 0.53, dark, 0, BASE, 0));

  // Radiator: framed 510 mm panel with louvres, hinged on the front edge.
  const panelY = TOP + 0.025 + 0.255, panelZ = FRONT + 0.035;
  for (const side of [-1, 1]) {
    body.add(box(0.02, 0.51, 0.045, steel, side * 0.245, panelY, panelZ), box(0.51, 0.02, 0.045, steel, 0, panelY + side * 0.245, panelZ));
    // Hinge arms, stoppers, tether knobs and the lines back to the rear hooks.
    body.add(box(0.03, 0.12, 0.02, steel, side * 0.185, TOP - 0.02, FRONT + 0.03));
    body.add(turned(cylinder(0.012, 0.012, dark, side * 0.225, TOP + 0.48, panelZ + 0.026, 14), Math.PI / 2));
    body.add(turned(cylinder(0.009, 0.05, steel, side * 0.278, TOP + 0.48, panelZ, 12), 0, 0, Math.PI / 2), turned(cylinder(0.02, 0.016, steel, side * 0.306, TOP + 0.48, panelZ, 16), 0, 0, Math.PI / 2));
    body.add(rod(V(side * 0.285, TOP + 0.48, panelZ), V(side * 0.3, TOP + 0.04, -0.12), 0.0035, dark));
    body.add(box(0.03, 0.03, 0.05, steel, side * 0.3, TOP + 0.015, -0.12), turned(eye(side * 0.3, TOP + 0.04, -0.12), 0, Math.PI / 2));
  }
  body.add(box(0.47, 0.47, 0.012, grey, 0, panelY, panelZ - 0.01));
  for (let i = 0; i < 16; i += 1) body.add(turned(box(0.47, 0.026, 0.005, steel, 0, panelY - 0.225 + i * 0.03, panelZ + 0.006), -0.35));
  body.add(turned(cylinder(0.014, 0.46, steel, 0, TOP - 0.075, FRONT + 0.03, 16), 0, 0, Math.PI / 2));

  // Lid: inset panel, coolant loop, lifting eyes.
  body.add(box(0.64, 0.012, 0.32, grey, 0, TOP + 0.004, -0.02));
  body.add(turned(cylinder(0.02, 0.44, steel, 0, TOP + 0.035, -0.08, 16), 0, 0, Math.PI / 2));
  for (const side of [-1, 1]) body.add(tube([V(side * 0.22, TOP + 0.035, -0.08), V(side * 0.25, TOP + 0.035, -0.05), V(side * 0.25, TOP + 0.03, 0.05), V(side * 0.25, TOP, 0.07)], 0.008, steel, 16));
  for (const x of [-1, 1]) for (const z of [-1, 1]) body.add(turned(eye(x * 0.385, TOP - 0.02, z * 0.22), Math.PI / 2));

  // Side tether hooks and skirt cleats.
  for (const side of [-1, 1]) {
    body.add(turned(cylinder(0.01, 0.045, steel, side * 0.395, 1.049, 0, 12), 0, 0, Math.PI / 2), turned(cylinder(0.024, 0.01, steel, side * 0.42, 1.049, 0, 18), 0, 0, Math.PI / 2));
    for (const z of [-1, 1]) body.add(rod(V(side * 0.3, 0.45, z * 0.27), V(side * 0.3, 0.475, z * 0.315), 0.008, steel));
  }
  body.add(box(0.05, 0.026, 0.014, steel, 0, 0.415, 0.277), box(0.12, 0.012, 0.012, grey, 0, 0.415, 0.277));

  // Power handle: a recessed tray with a pull bar.
  body.add(box(0.148, 0.165, 0.008, dark, 0, 0.985, FRONT + 0.003), box(0.148, 0.022, 0.03, steel, 0, 1.06, FRONT + 0.014));
  for (const x of [-0.06, 0.06]) body.add(box(0.014, 0.12, 0.022, steel, x, 0.985, FRONT + 0.014));
  body.add(turned(cylinder(0.011, 0.12, foil, 0, 0.935, FRONT + 0.03, 14), 0, 0, Math.PI / 2));

  // Empty cradle: the astronaut has the charging handle.
  body.add(box(0.1, 0.24, 0.012, grey, 0.245, 0.96, FRONT + 0.006));
  for (const y of [0.9, 1.03]) body.add(turned(solid(new THREE.TorusGeometry(0.058, 0.01, 10, 24, Math.PI), steel, 0.245, y, FRONT + 0.02), Math.PI / 2, 0, 0));

  // Tether and cord reel.
  const spin = (mesh) => turned(mesh, Math.PI / 2);
  body.add(spin(cylinder(0.05, 0.12, grey, REEL.x, REEL.y, FRONT + 0.06, 28)));
  for (let i = 0; i < 6; i += 1) body.add(solid(new THREE.TorusGeometry(0.056, 0.009, 8, 32), paint.cable, REEL.x, REEL.y, FRONT + 0.022 + i * 0.0155));
  body.add(spin(cylinder(0.077, 0.012, steel, REEL.x, REEL.y, FRONT + 0.008, 36)), spin(cylinder(0.077, 0.014, steel, REEL.x, REEL.y, FRONT + 0.118, 36)), spin(cylinder(0.026, 0.02, dark, REEL.x, REEL.y, FRONT + 0.126, 24)));

  // Power-in connector for the lunar grid, on the side of the skirt.
  body.add(turned(cylinder(0.045, 0.03, steel, -0.445, GRID_PORT.y - 0.05, 0, 6), 0, 0, Math.PI / 2), turned(cylinder(0.028, 0.07, grey, -0.47, GRID_PORT.y - 0.05, 0), 0, 0, Math.PI / 2));

  body.add(foot(0, 0.27), foot(Math.PI, 0.27), foot(Math.PI / 2, 0.435), foot(-Math.PI / 2, 0.435));

  const unit = new THREE.Group();
  unit.add(bake(body));

  const lights = [1.035, 0.793].map((y, i) => {
    const material = standard(0x2a2d2b, 0.4, 0, { emissive: i ? 0x3fe07f : 0xff5a3c, emissiveIntensity: 0 });
    const tag = label(i ? 'ON' : 'OFF');
    tag.position.set(-0.262, y, FRONT + 0.002);
    unit.add(box(0.075, 0.075, 0.006, steel, -0.171, y, FRONT + 0.002), box(0.058, 0.058, 0.012, material, -0.171, y, FRONT + 0.004), tag);
    return material;
  });

  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.264), new THREE.MeshStandardMaterial({ map: logo, transparent: true, roughness: 0.6 }));
  badge.position.set(0, 1.43, FRONT + 0.002);
  unit.add(badge);
  return { unit, setCharging(level) { lights[0].emissiveIntensity = (1 - level) * 1.1; lights[1].emissiveIntensity = level * 1.5; } };
}
