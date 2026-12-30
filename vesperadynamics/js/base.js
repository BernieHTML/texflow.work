// The Moon base in the background, concept art after NASA's Artemis renders:
// habitats, vertical solar arrays, a grid power node, landers and Earth.
import * as THREE from 'three';
import { V, paint, solid, box, soft, cylinder, turned, tube, rod, bake } from './kit.js';
import { height, random } from './terrain.js';

const EARTH = 'https://unpkg.com/three-globe@2.31.0/example/img/earth-blue-marble.jpg';
export const NODE = V(-7.5, 0, -7);

const lathe = (points, material) => solid(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 36), material);
const stand = (object, x, z, turn = 0, scale = 1) => {
  object.position.set(x, height(x, z), z);
  object.rotation.y = turn;
  object.scale.setScalar(scale);
  return object;
};

function habitat() {
  const { cream, grey, steel, dark } = paint;
  const group = new THREE.Group();
  const profile = [[0.35, -4.2], [0.55, -4.1], [0.95, -3.1]];
  for (let i = 0; i <= 32; i += 1) {
    const t = i / 32, edge = Math.min(t, 1 - t) * 6.4;
    const round = edge < 1 ? Math.sqrt(1 - (1 - edge) ** 2) : 1;
    profile.push([0.95 + round * 0.95 + Math.abs(Math.sin(t * Math.PI * 7)) * 0.07 * round, -3.1 + t * 6.2]);
  }
  profile.push([0.95, 3.1], [0.55, 4.1], [0.35, 4.2]);
  group.add(turned(lathe(profile, cream), 0, 0, Math.PI / 2));
  group.children[0].position.y = 2.7;
  for (const x of [-1.8, 0, 1.8]) {
    group.add(turned(solid(new THREE.TorusGeometry(1.99, 0.035, 8, 48), steel, x, 2.7, 0), 0, Math.PI / 2));
    for (const z of [-1, 1]) group.add(rod(V(x, 1.5, z * 1.45), V(x, 0.02, z * 1.75), 0.09, grey), cylinder(0.2, 0.06, dark, x, 0.03, z * 1.75));
  }
  group.add(turned(cylinder(0.4, 0.06, dark, 4.22, 2.7, 0), 0, 0, Math.PI / 2));
  return bake(group);
}

// NASA's Vertical Solar Array Technology, as drawn in its concept art.
function solarArray() {
  const { blue, steel, white, grey } = paint;
  const mast = new THREE.Group();
  mast.add(box(1.5, 0.7, 1.1, white, 0, 0.6, 0), box(1.7, 0.1, 1.3, grey, 0, 0.22, 0));
  for (const x of [-0.14, 0.14]) for (const z of [-0.14, 0.14]) mast.add(rod(V(x, 0.9, z), V(x, 9.8, z), 0.022, steel));
  for (let i = 0; i < 14; i += 1) {
    const y = 1 + i * 0.63, s = i % 2 ? 1 : -1;
    for (const z of [-0.14, 0.14]) mast.add(rod(V(-0.14 * s, y, z), V(0.14 * s, y + 0.6, z), 0.014, steel));
  }
  for (const x of [-1.25, -0.55, 0.55, 1.25]) {
    mast.add(box(0.62, 6, 0.04, blue, x, 6.6, 0));
    for (let i = 0; i < 9; i += 1) mast.add(box(0.63, 0.015, 0.05, steel, x, 3.95 + i * 0.66, 0));
  }
  for (const y of [3.55, 9.65]) mast.add(box(3.2, 0.06, 0.08, steel, 0, y, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) mast.add(rod(V(x * 0.6, 0.5, z * 0.4), V(x * 1.4, 0, z * 1.1), 0.05, grey));
  return bake(mast);
}

function powerNode() {
  const { blue, foil, steel, dark, grey } = paint;
  const group = new THREE.Group();
  const eight = (r0, r1, h, y, material) => solid(new THREE.CylinderGeometry(r0, r1, h, 8).rotateY(Math.PI / 8), material, 0, y, 0);
  group.add(eight(0.75, 1, 0.38, 1.12, blue), eight(1, 1, 0.5, 0.68, blue), eight(1.02, 1.02, 0.05, 0.92, foil), eight(1.02, 1.02, 0.05, 0.42, foil), eight(0.77, 0.77, 0.05, 1.32, steel));
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8, c = Math.sin(a), s = Math.cos(a);
    group.add(rod(V(c * 1.01, 0.43, s * 1.01), V(c * 1.01, 0.93, s * 1.01), 0.024, foil), rod(V(c * 1.01, 0.93, s * 1.01), V(c * 0.76, 1.32, s * 0.76), 0.022, foil));
    if (i % 2) group.add(rod(V(c, 0.7, s), V(c * 1.65, 0.06, s * 1.65), 0.035, foil), rod(V(c, 0.43, s), V(c * 1.6, 0.1, s * 1.6), 0.022, steel), cylinder(0.14, 0.05, dark, c * 1.65, 0.03, s * 1.65));
  }
  for (const x of [-0.24, 0.24]) group.add(box(0.05, 0.6, 0.42, foil, x, 1.66, 0));
  group.add(box(0.3, 0.55, 0.3, grey, 0, 1.6, 0), cylinder(0.05, 0.5, steel, 0, 2.05, 0));
  return bake(group);
}

function rocket() {
  const { white, dark, steel } = paint;
  const group = new THREE.Group();
  group.add(lathe([[0, 50], [0.7, 48.6], [2.2, 44], [3.6, 38], [4.4, 32], [4.5, 29], [4.5, 4], [4.2, 3]], white));
  group.add(cylinder(4.55, 3, dark, 0, 27, 0, 36), cylinder(4.54, 0.4, steel, 0, 16, 0, 36), box(2.4, 4, 0.4, dark, 0, 31.5, 4.35));
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    group.add(rod(V(Math.cos(a) * 4, 4.5, Math.sin(a) * 4), V(Math.cos(a) * 6, 0, Math.sin(a) * 6), 0.4, dark));
  }
  return bake(group);
}

function lander() {
  const { white, dark, steel, foil } = paint;
  const group = new THREE.Group();
  group.add(lathe([[0, 14], [2.2, 13.8], [2.8, 12.6], [2.8, 5.5], [2.1, 4.6], [0, 4.6]], white), cylinder(2.85, 0.6, dark, 0, 9.5, 0, 32), cylinder(2, 1.8, foil, 0, 3.8, 0, 12));
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + 0.6, c = Math.cos(a), s = Math.sin(a);
    group.add(rod(V(c * 2.5, 6.5, s * 2.5), V(c * 4.3, 0.2, s * 4.3), 0.16, steel), rod(V(c * 1.9, 3.4, s * 1.9), V(c * 4.1, 0.9, s * 4.1), 0.12, steel), cylinder(0.6, 0.15, dark, c * 4.3, 0.1, s * 4.3));
  }
  return bake(group);
}

function cargoRover() {
  const { white, rubber, foil, steel, cream } = paint;
  const group = new THREE.Group();
  group.add(soft(4.6, 0.35, 1.7, 0.05, white, 0, 0.95, 0), box(0.1, 0.4, 1.6, foil, 0.9, 1.4, 0));
  for (const z of [-0.8, 0.8]) {
    group.add(rod(V(0.7, 1.1, z), V(0.9, 2.2, z), 0.05, white), rod(V(0.9, 2.2, z), V(1.8, 2.2, z), 0.05, white), rod(V(1.8, 2.2, z), V(2.3, 1.1, z), 0.05, white));
    for (const x of [-1.8, 0, 1.8]) group.add(turned(cylinder(0.45, 0.32, rubber, x, 0.45, z * 1.2, 24), Math.PI / 2), turned(cylinder(0.25, 0.34, steel, x, 0.45, z * 1.2, 12), Math.PI / 2));
  }
  group.add(rod(V(0.9, 2.2, -0.8), V(0.9, 2.2, 0.8), 0.05, white), rod(V(1.8, 2.2, -0.8), V(1.8, 2.2, 0.8), 0.05, white));
  group.add(turned(cylinder(0.62, 2.2, cream, -1, 1.75, 0, 28), 0, 0, Math.PI / 2));
  return bake(group);
}

function stars() {
  const points = [];
  for (let i = 0; i < 1100; i += 1) points.push(...V(random() - 0.5, random() * 0.6, random() - 0.5).normalize().multiplyScalar(420).toArray());
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xdfe4ee, size: 1.2, sizeAttenuation: false, transparent: true, opacity: 0.42 }));
}

// Falls back to a plain blue globe if the picture can't be fetched.
function earth(onReady) {
  const material = new THREE.MeshStandardMaterial({ color: 0x3a62a8, roughness: 0.8 });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(13, 48, 32), material);
  globe.position.set(-50, 58, -320);
  globe.rotation.set(0.5, 2.4, 0.3);
  new THREE.TextureLoader().load(EARTH, (map) => {
    map.colorSpace = THREE.SRGBColorSpace;
    Object.assign(material, { map, needsUpdate: true });
    material.color.set(0xffffff);
    onReady(map);
  }, undefined, () => {});
  return globe;
}

export function createBase(onReady) {
  const group = new THREE.Group();
  const many = (model, places) => places.forEach((place) => group.add(stand(model.clone(), ...place)));
  many(habitat(), [[-19, -24, 0.2], [-13, -30, -0.35], [13, -30, 0.1], [21, -31, 0.05], [18, -25, 1.15]]);
  many(solarArray(), [[-11, -13, 0.4], [-27, -40, 0.5], [-34, -52, 0.4], [27, -20, -0.3], [32, -24, -0.3], [-46, -70, 0.3]]);
  many(rocket(), [[26, -128, 0, 0.72], [-12, -140, 0.4, 0.55]]);
  many(lander(), [[33, -78, 0.4], [55, -92, 0.2]]);
  many(cargoRover(), [[4, -44, 0.3], [24, -15, 2.7], [-6, -62, 2.9]]);
  const node = powerNode();
  node.position.copy(NODE);
  group.add(node, stars(), earth(onReady));

  // Grid cables: from the solar array to the node, and on toward the habitats.
  const lay = (points) => tube(new THREE.CatmullRomCurve3(points.map(([x, z]) => V(x, 0, z))).getPoints(50).map((p) => p.setY(height(p.x, p.z) + 0.04)), 0.032, paint.cable, 160);
  group.add(lay([[-10.4, -12.6], [-10.8, -10], [-9, -9], [-8.4, -7.4]]), lay([[-6.7, -7.4], [-3, -10], [2, -9], [6, -14], [12, -18], [14, -28]]));
  return group;
}

export const layCable = (points, radius) => tube(points, radius, paint.cable, 160);
