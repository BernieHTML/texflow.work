// A suited astronaut, about 1.9 m tall. Faces +x with +z on their right.
// pose() bends the arms so each hand reaches a point; the rest is fixed.
import * as THREE from 'three';
import { V, paint, solid, box, soft, cylinder, turned, tube, between, bake } from './kit.js';

const UPPER = 0.32, FORE = 0.29;

// Padded sleeve with soft pressure-suit folds, along y, centred on 0.
function sleeve(length, r0, r1, folds) {
  const profile = [];
  for (let i = 0; i <= 40; i += 1) {
    const t = i / 40;
    const fold = 1 + Math.sin(t * folds * Math.PI * 2) * 0.022;
    profile.push(new THREE.Vector2((r0 + (r1 - r0) * t) * fold, (t - 0.5) * length));
  }
  return new THREE.LatheGeometry(profile, 26);
}
const limb = (a, b, r0, r1, folds) => {
  const length = a.distanceTo(b);
  return between(solid(sleeve(length, r0, r1, folds), paint.fabric), a, b, length);
};
const ball = (r, material, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const mesh = solid(new THREE.SphereGeometry(r, 28, 20), material, x, y, z);
  mesh.scale.set(sx, sy, sz);
  return mesh;
};

// Hand wrapped round a bar lying along x. side: +1 palm toward +z, -1 toward -z.
function glove(side) {
  const hand = new THREE.Group();
  hand.add(ball(0.05, paint.grey, 0, 0.012, side * 0.082, 1.15, 1.25, 0.72));
  for (let i = 0; i < 4; i += 1) {
    const finger = solid(new THREE.TorusGeometry(0.081, 0.0145, 10, 20, 2.5), paint.grey, -0.05 + i * 0.033, 0, 0);
    finger.rotation.set(0, side * -Math.PI / 2, 0);
    hand.add(finger);
  }
  const thumb = solid(new THREE.TorusGeometry(0.081, 0.016, 10, 16, 1.5), paint.grey, 0.03, 0, 0);
  thumb.rotation.set(Math.PI, side * Math.PI / 2, 0);
  hand.add(thumb);
  return bake(hand);
}

function bend(shoulder, wrist, pole) {
  const along = wrist.clone().sub(shoulder);
  const d = Math.min(along.length(), UPPER + FORE - 0.002);
  along.normalize();
  const out = pole.clone().addScaledVector(along, -pole.dot(along)).normalize();
  const cos = (UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d);
  return shoulder.clone().addScaledVector(along, UPPER * cos).addScaledVector(out, UPPER * Math.sqrt(Math.max(0, 1 - cos * cos)));
}

export function createAstronaut() {
  const { fabric, white, grey, dark, gold, steel, sage } = paint;
  const suit = new THREE.Group();
  for (const side of [-1, 1]) {
    const hip = V(-0.01, 0.95, side * 0.105), knee = V(0.05 + side * 0.03, 0.53, side * 0.135), ankle = V(side * 0.07 - 0.02, 0.15, side * 0.145);
    suit.add(limb(hip, knee, 0.118, 0.092, 7), limb(knee, ankle, 0.094, 0.082, 7), ball(0.097, fabric, knee.x, knee.y, knee.z));
    suit.add(soft(0.05, 0.13, 0.13, 0.02, white, knee.x + 0.085, knee.y, knee.z));
    suit.add(cylinder(0.094, 0.03, grey, ankle.x, 0.2, ankle.z), soft(0.31, 0.13, 0.145, 0.055, white, ankle.x + 0.05, 0.085, ankle.z), soft(0.33, 0.045, 0.16, 0.02, dark, ankle.x + 0.05, 0.023, ankle.z));
    suit.add(cylinder(0.114, 0.045, sage, hip.x + 0.02, 0.76, side * 0.122));
  }
  suit.add(ball(0.2, fabric, 0, 0.97, 0, 0.92, 0.72, 1.12), solid(new THREE.CylinderGeometry(0.2, 0.2, 0.035, 36).scale(0.92, 1, 1.08), steel, 0, 1.075, 0));
  suit.add(soft(0.37, 0.5, 0.48, 0.15, white, 0.005, 1.31, 0), solid(new THREE.CylinderGeometry(0.19, 0.2, 0.1, 32).scale(0.9, 1, 1.08), fabric, 0, 1.12, 0));

  // Chest controls, life support pack, hoses.
  suit.add(soft(0.1, 0.17, 0.24, 0.02, white, 0.205, 1.27, 0), box(0.012, 0.045, 0.12, dark, 0.257, 1.3, 0));
  for (const z of [-0.07, 0, 0.07]) suit.add(turned(cylinder(0.014, 0.03, grey, 0.262, 1.225, z, 14), 0, 0, Math.PI / 2));
  suit.add(soft(0.25, 0.74, 0.52, 0.045, white, -0.29, 1.3, 0), soft(0.21, 0.1, 0.46, 0.03, grey, -0.28, 1.7, 0));
  suit.add(box(0.255, 0.07, 0.525, sage, -0.29, 1.5, 0), box(0.256, 0.02, 0.526, dark, -0.29, 1.44, 0), box(0.012, 0.3, 0.3, grey, -0.415, 1.22, 0));
  for (const side of [-1, 1]) {
    suit.add(tube([V(-0.2, 1.05, side * 0.24), V(-0.02, 1.0, side * 0.29), V(0.17, 1.1, side * 0.2), V(0.21, 1.21, side * 0.09)], 0.016, grey, 28));
    suit.add(ball(0.112, fabric, 0, 1.475, side * 0.25), solid(new THREE.TorusGeometry(0.108, 0.018, 10, 30), steel, 0.02, 1.47, side * 0.285));
  }

  // Helmet with a gold visor.
  suit.add(cylinder(0.145, 0.05, steel, 0.015, 1.57, 0, 36), ball(0.178, white, 0.015, 1.725, 0, 1, 1.06, 0.98));
  const visor = solid(new THREE.SphereGeometry(0.186, 40, 28, Math.PI - 1.2, 2.4, 0.95, 1.12), gold, 0.022, 1.73, 0);
  visor.scale.y = 1.06;
  suit.add(visor);
  for (const side of [-1, 1]) suit.add(soft(0.1, 0.06, 0.035, 0.012, dark, 0.05, 1.8, side * 0.185), box(0.008, 0.04, 0.025, steel, 0.102, 1.8, side * 0.185));
  suit.add(box(0.055, 0.035, 0.05, dark, 0.03, 1.925, 0));

  const group = new THREE.Group();
  group.add(bake(suit));

  const arms = [1, -1].map((side) => {
    const upper = solid(sleeve(UPPER, 0.094, 0.076, 6), fabric);
    const fore = solid(sleeve(FORE, 0.077, 0.062, 5), fabric);
    const elbow = ball(0.078, fabric, 0, 0, 0);
    const cuff = cylinder(0.069, 0.035, steel, 0, 0, 0);
    const hand = glove(side);
    group.add(upper, fore, elbow, cuff, hand);
    return { side, upper, fore, elbow, cuff, hand, shoulder: V(0.02, 1.465, side * 0.275) };
  });

  function reach(arm, grip) {
    const wrist = grip.clone().add(V(-0.075, 0.045, arm.side * 0.085));
    const elbow = bend(arm.shoulder, wrist, V(-0.75, -0.55, arm.side * 0.75));
    between(arm.upper, elbow, arm.shoulder, UPPER);
    arm.upper.rotateX(Math.PI);
    between(arm.fore, elbow, wrist, FORE);
    arm.elbow.position.copy(elbow);
    arm.cuff.position.copy(wrist);
    arm.cuff.quaternion.copy(arm.fore.quaternion);
    arm.hand.position.copy(grip);
  }
  // Points are in the astronaut's own space.
  return { group, pose(right, left) { reach(arms[0], right); reach(arms[1], left); } };
}
