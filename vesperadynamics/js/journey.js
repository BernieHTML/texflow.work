// The scroll scene. setProgress(p, zoom) drives all of it:
//   p     0 to 1  descend, the rover backs up to the SCIRV unit, an astronaut
//                 plugs in the handle and charging starts
//   zoom  0 to 1  move in on the plugged-in handle, ending on the exact framing
//                 the interactive viewer starts from (connectorView in model.js)
// The rover, astronaut and base are concept art. The unit follows the technical
// drawing, and the handle and inlet are the CAD model.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { V, paint } from './kit.js';
import { loadModel, connectorView, INSERTION } from './model.js';
import { createTerrain, createTracks, height } from './terrain.js';
import { createBase, layCable, NODE } from './base.js';
import { createUnit, REEL, GRID_PORT } from './unit.js';
import { createAstronaut } from './astronaut.js';
import { createRover } from './rover.js';
import { light, pause, graphics, requireGraphicsChip } from './device.js';

const step = THREE.MathUtils.smoothstep, mix = THREE.MathUtils.lerp;
const DOCK_Y = 1.0; // height of the rover's inlet
const DOCKED = V(INSERTION, DOCK_Y, 0);

const CAMERA = [
  [0, V(4, 34, 30), V(0, 0, -6)],
  [0.24, V(5.5, 8, 15), V(0.5, 1, -2)],
  [0.42, V(-1.75, 1.75, 3.6), V(-2.15, 1.2, -0.6)], // the unit
  [0.66, V(-1.55, 1.75, 2.5), V(-0.35, 1.1, 0)],
  [0.8, V(-1.2, 1.65, 3.3), V(-0.55, 1.1, 0)],
  [1, V(-0.6, 1.95, 7.2), V(-0.35, 1.45, -0.6)],
];

// The light logo mark with dark ink, for the off-white unit.
async function darkLogo() {
  const svg = await (await fetch('assets/logo-mark-light.svg')).text();
  const dark = svg.replace('fill="#edf2ed"', 'fill="#161a18"');
  return new THREE.TextureLoader().loadAsync(`data:image/svg+xml,${encodeURIComponent(dark)}`);
}

export async function createJourney(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, ...graphics });
  requireGraphicsChip(renderer);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;

  const [parts, logo] = await Promise.all([
    loadModel(),
    darkLogo(),
    document.fonts.load('600 44px Montserrat').catch(() => {}),
  ]);
  logo.colorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.1;
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 700);

  const sun = new THREE.DirectionalLight(0xfffaf2, 4.4);
  sun.position.set(-15, 7.2, 9.5);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(light ? 1536 : 2560);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 8, bottom: -8, near: 0.5, far: 45 });
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.0002;

  let dirty = true; // something changed that needs a redraw
  scene.add(sun, await createTerrain());
  await pause();
  scene.add(createBase(async (globe) => {
    renderer.initTexture(globe);
    await renderer.compileAsync(scene, camera);
    dirty = true;
  }));
  await pause();
  scene.add(createTracks([
    [[2.6, 0], [8, 0], [14, -0.5], [20, -4], [24, -12]],
    [[14, -0.5], [10, -14], [5, -28], [4, -44], [10, -70]],
    [[-9, -20], [-2, -26], [4, -36], [18, -50], [33, -70]],
    [[-24, -14], [-12, -18], [4, -20], [22, -19], [40, -26]],
  ]));

  await pause();
  const { rover, roll, setCharging: chargeRover } = createRover();
  parts.inlet.position.set(0, DOCK_Y, 0);
  rover.add(parts.inlet);
  scene.add(rover);

  await pause();
  const { unit, setCharging: chargeUnit } = createUnit(logo);
  unit.position.set(-2.55, 0, -0.75);
  unit.rotation.y = 0.32;
  unit.updateMatrixWorld();
  scene.add(unit);
  const fromUnit = (point) => unit.localToWorld(point.clone());

  // Grid cable lying on the surface from the power node to the unit.
  const port = fromUnit(GRID_PORT).setY(GRID_PORT.y - 0.05);
  const grid = [port, port.clone().add(V(-0.16, -0.05, 0.05)), port.clone().add(V(-0.45, 0, 0.1)).setY(0.04)];
  for (const [x, z] of [[-4.6, -0.2], [-5.9, -1.2], [-5.6, -3.2], [-6.9, -4.6], [-7.1, -5.6]]) grid.push(V(x, height(x, z) + 0.04, z));
  grid.push(V(NODE.x + 0.35, 0.65, NODE.z + 0.9));
  scene.add(layCable(grid, 0.026));

  await pause();
  const astronaut = createAstronaut();
  astronaut.group.position.set(DOCKED.x - 0.76, 0, 0.02);
  scene.add(astronaut.group);
  await pause();
  const other = createAstronaut();
  other.pose(V(0.1, 0.92, 0.4), V(0.16, 0.94, -0.38));
  for (const [x, z, turn] of [[-9.6, -4.9, -0.7], [21.5, -12.5, 0.9], [8, -40, 2]]) {
    const copy = other.group.clone();
    copy.position.set(x, height(x, z), z);
    copy.rotation.y = turn;
    scene.add(copy);
  }

  const { handle } = parts;
  scene.add(handle);
  const cable = new THREE.Mesh(new THREE.BufferGeometry(), paint.cable);
  cable.castShadow = cable.receiveShadow = true;
  const pulses = Array.from({ length: 6 }, () => new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 12), new THREE.MeshBasicMaterial({ color: 0x7df0a5, toneMapped: false })));
  scene.add(cable, ...pulses);
  const reel = fromUnit(REEL);

  let cableCurve, lastPose, progress, zoom;
  let sharpness = 1, shadowDue = false, frames = 0, drawn = 0;

  function poseHandle(p) {
    const lift = step(p, 0.44, 0.58), insert = step(p, 0.6, 0.72);
    handle.position.set(DOCKED.x - 0.24 + 0.05 * lift + 0.19 * insert, DOCK_Y - 0.14 * (1 - lift), 0);
    handle.rotation.z = -0.16 * (1 - lift);
    handle.updateMatrixWorld();
    const hold = (x) => astronaut.group.worldToLocal(handle.localToWorld(V(x, 0, 0)));
    astronaut.group.updateMatrixWorld();
    astronaut.pose(hold(-0.29), hold(-0.195));

    const tail = handle.localToWorld(V(-0.322, 0.005, 0));
    cableCurve = new THREE.CatmullRomCurve3([
      reel, reel.clone().add(V(0.14, -0.2, 0.14)), V(-1.95, 0.1, 0.32), V(-1.45, 0.03, 0.62), V(-0.95, 0.03, 0.5),
      V(-0.62, 0.3, 0.3), tail.clone().add(V(-0.05, -0.14, 0.05)), tail,
    ]);
    cable.geometry.dispose();
    cable.geometry = new THREE.TubeGeometry(cableCurve, 90, 0.017, 10);
  }

  const positions = new THREE.CatmullRomCurve3(CAMERA.map((k) => k[1]));
  const targets = new THREE.CatmullRomCurve3(CAMERA.map((k) => k[2]));
  function poseCamera() {
    let i = 0;
    while (i < CAMERA.length - 2 && progress > CAMERA[i + 1][0]) i += 1;
    const t = THREE.MathUtils.clamp((progress - CAMERA[i][0]) / (CAMERA[i + 1][0] - CAMERA[i][0]), 0, 1);
    const u = (i + t) / (CAMERA.length - 1);
    const target = targets.getPoint(u);
    // Step back on narrow screens so the unit and rover both fit.
    const back = THREE.MathUtils.clamp(1.6 - camera.aspect * 0.6, 1, 1.35);
    const offset = positions.getPoint(u).sub(target).multiplyScalar(back);
    let fov = THREE.MathUtils.clamp(38 / Math.min(1, camera.aspect / 1.25), 38, 62);

    if (zoom > 0) {
      const end = connectorView(camera.aspect), mouth = V(0, DOCK_Y, 0);
      const e = zoom * zoom * zoom * (zoom * (zoom * 6 - 15) + 10);
      const endOffset = end.position.sub(end.target);
      // Shrink the distance by a constant ratio, so the move feels even.
      const distance = offset.length() ** (1 - e) * endOffset.length() ** e;
      offset.normalize().lerp(endOffset.normalize(), e).setLength(distance);
      target.lerp(end.target.add(mouth), 1 - (1 - e) ** 2);
      fov = mix(fov, end.fov, e);
    }
    camera.position.copy(target).add(offset);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.lookAt(target);
  }

  return {
    setProgress(p, z = 0) {
      if (p === progress && z === zoom) return;
      // Nothing in the scene moves outside this range, only the camera.
      const pose = THREE.MathUtils.clamp(p, 0.06, 0.72);
      if (pose !== lastPose) {
        lastPose = pose;
        const travel = (1 - step(p, 0.06, 0.45)) * 9;
        rover.position.x = travel;
        roll(travel);
        poseHandle(p);
        shadowDue = true;
      }
      progress = p;
      zoom = z;
      poseCamera();
      dirty = true;
    },
    resize() {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * sharpness);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      poseCamera();
      dirty = true;
    },
    // Below 1 on devices that can't keep up: fewer pixels, shadows less often.
    setSharpness(value) { sharpness = value; this.resize(); },
    // Compile and upload everything while hidden, so the first scroll is smooth.
    async warmUp() {
      this.setProgress(0.5);
      await renderer.compileAsync(scene, camera);
      const culled = [];
      scene.traverse((node) => { if (node.frustumCulled) { culled.push(node); node.frustumCulled = false; } });
      this.render(0);
      culled.forEach((node) => { node.frustumCulled = true; });
    },
    render(time) {
      frames += 1;
      if (shadowDue && (sharpness === 1 || frames % 3 === 0)) {
        renderer.shadowMap.needsUpdate = true;
        shadowDue = false;
      }
      const charge = step(progress, 0.72, 0.8);
      const beat = 0.75 + Math.sin(time / 420) * 0.25;
      chargeRover(charge * beat);
      chargeUnit(charge * (0.7 + beat * 0.3));
      pulses.forEach((pulse, i) => {
        pulse.visible = charge > 0.5;
        pulse.position.copy(cableCurve.getPointAt((time / 3200 + i / pulses.length) % 1));
      });
      renderer.render(scene, camera);
      dirty = shadowDue;
      drawn = time;
    },
    // Once charging, only the lights move: 30 frames a second is plenty on a phone.
    needsDraw(time) { return dirty || (progress > 0.7 && time - drawn > (light ? 30 : 0)); },
  };
}
