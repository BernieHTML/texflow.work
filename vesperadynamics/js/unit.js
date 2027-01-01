// The SCIRV charging terminal, built from the dimensioned drawing in the technical
// document (Fig. 4: front 750, skirt 870, depth 420 / 540, height 1650, radiator
// 510 x 510 mm). Every other position is scaled off that drawing. The front faces
// +z, the drawing's side view looks at the +x side, and the feet stand on y = 0.
import * as THREE from 'three';
import { V, paint, standard, solid, box, cylinder, turned, tube, rod, bake } from './kit.js';
import { sleeveCords, CORD_END } from './model.js';

const BASE = 0.155; // underside of the skirt above the ground
const TOP = BASE + 1.65;
const FRONT = 0.21; // front face of the body
export const REEL = V(0.0485, 0.658, FRONT + 0.06);
export const HOLSTER = V(0.239, 1.103, FRONT + 0.088); // nose of the stowed handle, pointing up
export const GRID_PORT = V(-0.47, 0.37, 0.13);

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
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.06), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6 }));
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

const HALF = Math.PI / 2;
const across = (mesh) => turned(mesh, 0, 0, HALF); // lay a cylinder along x
const forward = (mesh) => turned(mesh, HALF);      // or along z

// D-ring on the lid's edge, lying flat and pointing outward at `angle`.
function ring(x, z, angle) {
  const group = new THREE.Group();
  group.add(box(0.05, 0.02, 0.014, paint.steel, 0, 0, 0.004));
  group.add(solid(new THREE.TorusGeometry(0.024, 0.0065, 8, 20, Math.PI), paint.steel, 0, 0, 0.01));
  group.children[1].rotation.x = HALF;
  group.position.set(x, TOP - 0.012, z);
  group.rotation.y = angle;
  return group;
}

// Upright lug with a hole, for the radiator's tethers.
function lug(x, z) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.03, 0).lineTo(0.03, 0).lineTo(0.03, 0.025).absarc(0.012, 0.025, 0.018, 0, HALF).lineTo(-0.012, 0.043).absarc(-0.012, 0.025, 0.018, HALF, Math.PI).lineTo(-0.03, 0);
  shape.holes.push(new THREE.Path().absarc(0.006, 0.022, 0.008, 0, Math.PI * 2, true));
  const plate = solid(new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: false }), paint.steel, x - 0.011, TOP, z);
  plate.rotation.y = HALF;
  return plate;
}

// Tie-down on the skirt: a block with a bar held out and up from the wall.
function cleat(angle, reach) {
  const group = new THREE.Group();
  group.add(box(0.064, 0.036, 0.014, paint.steel, 0, 0.413, reach + 0.007));
  group.add(rod(V(0, 0.413, reach + 0.01), V(0, 0.43, reach + 0.046), 0.008, paint.steel));
  group.add(across(cylinder(0.0065, 0.123, paint.steel, 0, 0.43, reach + 0.046, 12)));
  group.rotation.y = angle;
  return group;
}

function foot(angle, reach) {
  const leg = new THREE.Group();
  const { grey, steel, dark } = paint;
  leg.add(box(0.068, 0.152, 0.014, steel, 0, 0.2575, reach + 0.007));
  for (const x of [-0.024, 0.024]) for (const y of [0.195, 0.32]) leg.add(forward(cylinder(0.006, 0.008, dark, x, y, reach + 0.017, 10)));
  leg.add(box(0.05, 0.03, 0.03, steel, 0, 0.292, reach + 0.024));
  leg.add(rod(V(0, 0.292, reach + 0.024), V(0, 0.066, reach + 0.1), 0.02, grey));
  leg.add(tube([V(0, 0.2, reach + 0.012), V(0, 0.206, reach + 0.03), V(0, 0.226, reach + 0.046)], 0.008, steel, 10)); // folding brace
  leg.add(across(cylinder(0.025, 0.078, steel, 0, 0.066, reach + 0.1, 24)), across(cylinder(0.01, 0.084, dark, 0, 0.066, reach + 0.1, 16)));
  leg.add(solid(new THREE.CylinderGeometry(0.036, 0.058, 0.028, 32), grey, 0, 0.03, reach + 0.1));
  leg.add(cylinder(0.0615, 0.016, dark, 0, 0.008, reach + 0.1, 32));
  leg.rotation.y = angle;
  return leg;
}

// The 510 mm radiator stands just behind the front edge of the lid, on two arms
// that reach forward and down to the hinge bar on the front face.
function radiator() {
  const { grey, dark, steel } = paint;
  const group = new THREE.Group();
  const y = TOP + 0.02 + 0.255, z = FRONT - 0.039, knob = TOP + 0.48;
  for (const side of [-1, 1]) {
    group.add(box(0.014, 0.51, 0.058, steel, side * 0.2615, y, z), box(0.51, 0.014, 0.058, steel, 0, y + side * 0.248, z));
    // Hinge arm, forward from the panel's foot and down to the bar.
    group.add(box(0.034, 0.028, 0.075, steel, side * 0.181, TOP + 0.034, FRONT + 0.0025));
    group.add(rod(V(side * 0.181, TOP + 0.034, FRONT + 0.03), V(side * 0.181, TOP - 0.071, FRONT + 0.046), 0.016, steel));
    group.add(across(cylinder(0.021, 0.034, steel, side * 0.181, TOP - 0.071, FRONT + 0.046, 24)), across(cylinder(0.021, 0.026, steel, side * 0.212, TOP - 0.071, FRONT + 0.046, 24)));
    group.add(box(0.034, 0.026, 0.046, steel, side * 0.181, TOP - 0.071, FRONT + 0.023));
    // Stopper stud on the front of the panel, tether knob on its side, tether.
    group.add(forward(cylinder(0.0085, 0.085, steel, side * 0.236, knob, FRONT + 0.008, 16)), forward(cylinder(0.014, 0.01, steel, side * 0.236, knob, FRONT + 0.05, 20)));
    group.add(across(cylinder(0.009, 0.04, steel, side * 0.281, knob, z, 16)), box(0.026, 0.04, 0.034, steel, side * 0.3, knob, z));
    group.add(rod(V(side * 0.3, knob, z), V(side * 0.3, TOP + 0.03, -0.095), 0.004, dark), lug(side * 0.3, -0.09));
  }
  group.add(across(cylinder(0.015, 0.4, steel, 0, TOP - 0.071, FRONT + 0.046, 20)));
  group.add(box(0.51, 0.49, 0.01, grey, 0, y, z - 0.018));
  for (let i = 0; i < 17; i += 1) group.add(turned(box(0.508, 0.0275, 0.004, steel, 0, y - 0.2272 + i * 0.0284, z + 0.012), -0.3));
  return group;
}

// The logo mark with dark ink, for the off-white front.
export async function loadLogo() {
  const svg = await (await fetch(new URL('../assets/logo-mark-light.svg', import.meta.url))).text();
  const dark = svg.replace('fill="#edf2ed"', 'fill="#161a18"');
  const logo = await new THREE.TextureLoader().loadAsync(`data:image/svg+xml,${encodeURIComponent(dark)}`);
  logo.colorSpace = THREE.SRGBColorSpace;
  return logo;
}

// `stowed` is an optional charging handle to hang in its place on the front, with
// its cord run to the reel. In the scroll scene the astronaut is holding it.
export function createUnit(logo, stowed) {
  const { white, grey, dark, steel, cable } = paint;
  const body = new THREE.Group();
  body.add(box(0.75, TOP - BASE - 0.38, 0.42, white, 0, (TOP + BASE + 0.38) / 2, 0), skirt());
  body.add(box(0.86, 0.01, 0.53, dark, 0, BASE + 0.005, 0), radiator());

  // Lid: raised inner panel, coolant pipe behind the radiator with its two
  // joints, and D-rings on the corners and the long edges.
  body.add(box(0.645, 0.008, 0.385, white, 0, TOP + 0.004, 0));
  for (const [w, d, x, z] of [[0.645, 0.005, 0, 0.1925], [0.645, 0.005, 0, -0.1925], [0.005, 0.385, 0.3225, 0], [0.005, 0.385, -0.3225, 0]]) body.add(box(w, 0.012, d, grey, x, TOP + 0.006, z));
  body.add(across(cylinder(0.018, 0.44, steel, 0, TOP + 0.03, 0.112, 20)));
  for (const side of [-1, 1]) {
    body.add(across(cylinder(0.012, 0.03, grey, side * 0.232, TOP + 0.03, 0.112, 16)));
    body.add(tube([V(side * 0.245, TOP + 0.03, 0.112), V(side * 0.257, TOP + 0.03, 0.1), V(side * 0.257, TOP + 0.03, 0.02), V(side * 0.257, TOP + 0.03, -0.056)], 0.006, steel, 20));
    body.add(cylinder(0.01, 0.03, steel, side * 0.257, TOP + 0.015, -0.056, 14), solid(new THREE.SphereGeometry(0.016, 18, 12), steel, side * 0.257, TOP + 0.03, -0.056));
    for (const end of [-1, 1]) body.add(ring(side * 0.372, end * 0.207, Math.atan2(side, end)));
    body.add(ring(0, side * 0.213, side > 0 ? 0 : Math.PI));
    // Tether peg on each side.
    body.add(across(cylinder(0.011, 0.045, steel, side * 0.397, 1.048, -0.135, 16)), across(cylinder(0.03, 0.011, steel, side * 0.421, 1.048, -0.135, 24)));
    body.add(cleat(side * HALF, 0.435), cleat(side > 0 ? 0 : Math.PI, 0.27), foot(side * HALF, 0.435), foot(side > 0 ? 0 : Math.PI, 0.27));
  }

  // Power handle: a framed plate with a pull bar hung from its top block.
  const grip = 0.982;
  body.add(box(0.152, 0.165, 0.006, grey, 0, grip, FRONT + 0.003), box(0.152, 0.03, 0.034, steel, 0, grip + 0.0675, FRONT + 0.017));
  for (const side of [-1, 1]) {
    body.add(box(0.008, 0.135, 0.012, steel, side * 0.072, grip - 0.015, FRONT + 0.006));
    body.add(box(0.013, 0.118, 0.012, steel, side * 0.056, grip - 0.003, FRONT + 0.026), box(0.013, 0.026, 0.026, dark, side * 0.056, grip - 0.052, FRONT + 0.013));
  }
  body.add(box(0.152, 0.008, 0.012, steel, 0, grip - 0.0785, FRONT + 0.006), across(cylinder(0.009, 0.125, steel, 0, grip - 0.04, FRONT + 0.028, 16)));

  // Hook that the charging handle hangs from, through the slot in its grip.
  const hook = HOLSTER.y - 0.249, peg = HOLSTER.x + 0.015; // the slot sits 15 mm off centre
  body.add(box(0.05, 0.1, 0.008, grey, peg, hook - 0.01, FRONT + 0.004));
  body.add(tube([V(peg, hook - 0.03, FRONT + 0.006), V(peg, hook, FRONT + 0.036), V(peg, hook, FRONT + 0.09), V(peg, hook + 0.003, FRONT + 0.15), V(peg, hook + 0.024, FRONT + 0.166)], 0.008, steel, 24));

  // Tether and cord reel.
  body.add(forward(cylinder(0.044, 0.1, grey, REEL.x, REEL.y, FRONT + 0.05, 28)));
  for (let i = 0; i < 6; i += 1) body.add(solid(new THREE.TorusGeometry(0.047, 0.0078, 8, 36), cable, REEL.x, REEL.y, FRONT + 0.012 + i * 0.0152));
  body.add(forward(cylinder(0.075, 0.016, steel, REEL.x, REEL.y, FRONT + 0.102, 44)), forward(cylinder(0.03, 0.012, dark, REEL.x, REEL.y, FRONT + 0.111, 28)));

  // Power-in connector for the lunar grid, on the side of the skirt.
  body.add(across(cylinder(0.045, 0.03, steel, -0.445, GRID_PORT.y, GRID_PORT.z, 6)), across(cylinder(0.028, 0.07, grey, -0.47, GRID_PORT.y, GRID_PORT.z)));

  const unit = new THREE.Group();
  unit.add(bake(body));

  if (stowed) {
    sleeveCords(stowed);
    stowed.position.copy(HOLSTER);
    // Nose up, with the open side of the grip toward the unit.
    stowed.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 1, 0), V(0, 0, 1), V(1, 0, 0)));
    stowed.updateMatrix();
    const end = CORD_END.clone().applyMatrix4(stowed.matrix);
    unit.add(stowed, tube([
      end, end.clone().add(V(-0.003, -0.04, -0.005)), V(0.2, 0.592, FRONT + 0.09), V(0.145, 0.572, FRONT + 0.07),
      V(0.085, 0.588, FRONT + 0.056), V(REEL.x, REEL.y - 0.052, FRONT + 0.05),
    ], 0.012, cable, 40));
  }

  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.264), new THREE.MeshStandardMaterial({ map: logo, transparent: true, roughness: 0.6 }));
  badge.position.set(0, 1.43, FRONT + 0.002);
  unit.add(badge);

  const lights = [1.035, 0.793].map((y, i) => {
    const material = standard(0x2a2d2b, 0.4, 0, { emissive: i ? 0x3fe07f : 0xff5a3c, emissiveIntensity: 0 });
    const tag = label(i ? 'ON' : 'OFF');
    tag.position.set(-0.274, y, FRONT + 0.002);
    unit.add(box(0.062, 0.062, 0.006, steel, -0.168, y, FRONT + 0.002), box(0.05, 0.05, 0.012, material, -0.168, y, FRONT + 0.004), tag);
    return material;
  });
  return { unit, setCharging(level) { lights[0].emissiveIntensity = (1 - level) * 1.1; lights[1].emissiveIntensity = level * 1.5; } };
}
