// Pressurised six-wheel rover, concept art in the style of NASA's renders.
// x = 0 is the mouth of the charging inlet on its rear face; it drives toward -x.
import * as THREE from 'three';
import { V, paint, standard, solid, box, soft, cylinder, turned, rod, bake } from './kit.js';

export const WHEEL_RADIUS = 0.38;

function wheel() {
  const group = new THREE.Group();
  const { rubber, grey, foil, dark } = paint;
  const round = (mesh) => turned(mesh, Math.PI / 2);
  group.add(round(solid(new THREE.CylinderGeometry(0.355, 0.355, 0.4, 44, 1, true), rubber)));
  for (const z of [-0.195, 0.195]) {
    group.add(solid(new THREE.TorusGeometry(0.335, 0.022, 10, 44), foil, 0, 0, z), round(cylinder(0.33, 0.01, dark, 0, 0, z * 0.7, 36)), round(cylinder(0.085, 0.05, grey, 0, 0, z, 20)));
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2;
      group.add(turned(box(0.25, 0.026, 0.02, grey, Math.cos(a) * 0.2, Math.sin(a) * 0.2, z * 0.95), 0, 0, a));
    }
  }
  for (let i = 0; i < 26; i += 1) {
    const a = (i / 26) * Math.PI * 2;
    for (const [z, tilt] of [[-0.1, 0.3], [0.1, -0.3]]) {
      const cleat = box(0.03, 0.022, 0.215, grey, Math.cos(a) * 0.364, Math.sin(a) * 0.364, z);
      cleat.rotation.set(0, 0, a + Math.PI / 2);
      cleat.rotateY(tilt);
      group.add(cleat);
    }
  }
  return bake(group);
}

const polygon = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
function panel(points, z, depth, material, bevel = 0.012) {
  const geometry = new THREE.ExtrudeGeometry(polygon(points), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 4 });
  return solid(geometry, material, 0, 0, z);
}

export function createRover() {
  const { white, grey, dark, glass, blue, steel, foil, fabric } = paint;
  const body = new THREE.Group();

  // Chassis, deck and rear charging bay.
  body.add(soft(2.95, 0.42, 1.2, 0.06, white, 1.625, 0.96, 0), soft(2.8, 0.12, 1.1, 0.04, dark, 1.65, 0.72, 0));
  body.add(box(0.02, 0.36, 0.62, grey, 0.148, 0.99, 0), box(2.9, 0.05, 1.5, grey, 1.65, 1.19, 0));
  for (const z of [-0.45, 0.45]) body.add(box(0.04, 0.09, 0.16, foil, 0.15, 1.08, z), box(0.05, 0.05, 0.05, dark, 0.14, 0.87, z));

  // Cabin.
  body.add(panel([[0.55, 1.3], [2.75, 1.3], [3.16, 1.6], [3.18, 1.88], [2.7, 2.48], [2.35, 2.6], [0.78, 2.6], [0.55, 2.36]], -0.66, 1.32, white, 0.09));
  for (const side of [-1, 1]) {
    const z = side > 0 ? 0.755 : -0.767;
    body.add(panel([[2.36, 1.72], [2.9, 1.78], [2.58, 2.28], [2.34, 2.32]], z, 0.012, glass));
    body.add(panel([[1.62, 1.78], [2.2, 1.72], [2.18, 2.32], [1.68, 2.32]], z, 0.012, glass));
    body.add(panel([[2.0, 1.36], [2.72, 1.36], [2.96, 1.55], [2.05, 1.52]], z, 0.012, dark));
    body.add(panel([[0.62, 1.36], [1.42, 1.36], [1.46, 2.5], [0.84, 2.5], [0.62, 2.3]], z, 0.012, blue));
    const hatch = solid(new THREE.TorusGeometry(0.27, 0.025, 10, 36), steel, 1.03, 1.9, side * 0.785);
    body.add(hatch, turned(cylinder(0.25, 0.02, white, 1.03, 1.9, side * 0.78, 36), Math.PI / 2));
    body.add(rod(V(0.8, 2.72, side * 0.5), V(2.4, 2.72, side * 0.5), 0.016, steel));
    for (const x of [0.8, 1.6, 2.4]) body.add(rod(V(x, 2.62, side * 0.5), V(x, 2.72, side * 0.5), 0.012, steel));
    // Suspension.
    for (const x of [0.72, 1.65, 2.58]) {
      body.add(rod(V(x, 0.8, side * 0.5), V(x, WHEEL_RADIUS, side * 0.8), 0.045, grey), rod(V(x - 0.16, 0.95, side * 0.6), V(x, WHEEL_RADIUS + 0.05, side * 0.78), 0.024, foil), box(0.16, 0.2, 0.12, dark, x, 0.72, side * 0.62));
    }
    body.add(box(2.6, 0.02, 0.4, grey, 1.65, 0.93, side * 0.86));
  }
  // Windscreen, lamps, roof gear.
  const screen = soft(0.025, 0.66, 1.16, 0.012, glass, 3.02, 2.245, 0);
  screen.rotation.z = 0.675;
  body.add(screen, turned(box(0.03, 0.68, 0.035, white, 3.028, 2.25, 0), 0, 0, 0.675));
  body.add(soft(0.03, 0.2, 1.0, 0.012, glass, 3.265, 1.74, 0));
  for (const z of [-0.42, -0.25, 0.25, 0.42]) body.add(turned(cylinder(0.055, 0.06, steel, 3.14, 1.22, z, 20), 0, 0, Math.PI / 2));
  body.add(soft(0.7, 0.1, 0.8, 0.03, fabric, 1.2, 2.75, 0), box(0.5, 0.05, 0.6, blue, 2.0, 2.72, 0));
  body.add(cylinder(0.012, 0.7, steel, 0.8, 3.0, -0.4, 10), cylinder(0.05, 0.1, white, 0.8, 3.35, -0.4, 16));
  const dish = solid(new THREE.SphereGeometry(0.24, 28, 12, 0, 7, 0, 0.9), white, 0.85, 2.9, 0.3);
  dish.rotation.set(0.5, 0, 0.9 + Math.PI);
  body.add(dish, rod(V(0.8, 2.6, 0.3), V(0.92, 2.95, 0.3), 0.02, steel));

  const group = new THREE.Group();
  group.add(bake(body));
  const wheels = [];
  const model = wheel();
  for (const x of [0.72, 1.65, 2.58]) for (const z of [-0.96, 0.96]) {
    const copy = model.clone();
    copy.position.set(x, WHEEL_RADIUS, z);
    group.add(copy);
    wheels.push(copy);
  }
  // Charge strip beside the inlet, and cabin tail lights.
  const lamp = standard(0x26302a, 0.5, 0, { emissive: 0x4fe08a, emissiveIntensity: 0 });
  group.add(box(0.01, 0.02, 0.5, lamp, 0.137, 1.14, 0));
  return {
    rover: group,
    roll(distance) { wheels.forEach((w) => { w.rotation.z = -distance / WHEEL_RADIUS; }); },
    setCharging(level) { lamp.emissiveIntensity = level * 1.4; },
  };
}
