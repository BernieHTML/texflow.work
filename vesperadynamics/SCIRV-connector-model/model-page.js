// The connector on its own page: it spins, can be dragged, zoomed, plugged
// together and shown full screen.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadModel, INSERTION } from '../js/model.js';
import { graphics, requireGraphicsChip } from '../js/device.js';

const page = document.body;
const canvas = document.querySelector('canvas');
const button = Object.fromEntries([...document.querySelectorAll('[data-model]')].map((b) => [b.dataset.model, b]));
const APART = 0.16; // gap between the halves, enough to see the pins and sockets

/* ---------- Full screen ---------- */
const enter = page.requestFullscreen ?? page.webkitRequestFullscreen; // the second name is older Safari
const element = () => document.fullscreenElement ?? document.webkitFullscreenElement;
let idle = 0;
function stir() {
  page.classList.remove('is-idle');
  clearTimeout(idle);
  if (element()) idle = setTimeout(() => page.classList.add('is-idle'), 2500);
}
function toggleFullScreen() {
  if (element()) (document.exitFullscreen ?? document.webkitExitFullscreen).call(document);
  else enter.call(page)?.catch?.(() => {});
}
if (enter) { // iPhones don't let a page go full screen, so the button stays hidden there
  button.full.hidden = false;
  button.full.addEventListener('click', () => { button.full.blur(); toggleFullScreen(); });
  addEventListener('keydown', (event) => { if (event.key === 'f' && !event.metaKey && !event.ctrlKey) toggleFullScreen(); });
  for (const name of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(name, () => {
    button.full.textContent = element() ? 'Exit full screen' : 'Full screen';
    stir();
  });
  for (const name of ['pointermove', 'pointerdown', 'keydown']) addEventListener(name, stir);
}

/* ---------- Model ---------- */
async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, ...graphics });
  requireGraphicsChip(renderer);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const { handle, inlet } = await loadModel();
  inlet.remove(inlet.children.at(-1)); // the mounting plate belongs to the rover

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  const sun = new THREE.DirectionalLight(0xfff6e8, 2);
  scene.add(sun, handle, inlet);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 40);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.autoRotateSpeed = 2.4; // one turn in 25 seconds
  camera.position.set(-0.5, 0.42, 1);

  let goal = 1, gap = 1, last = 0, distance = 0;
  function pose() {
    handle.position.x = INSERTION - gap * (INSERTION + APART);
    // Keep the middle of the whole connector in the middle of the screen.
    controls.target.x = (handle.position.x - 0.51 + 0.145) / 2;
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Far enough back for the full length to fit, however narrow the screen,
    // while keeping whatever zoom the visitor has chosen.
    const fit = Math.max(1.35, 0.43 / (Math.tan(THREE.MathUtils.degToRad(15)) * camera.aspect));
    const offset = camera.position.clone().sub(controls.target);
    camera.position.copy(controls.target).add(offset.setLength(distance ? offset.length() * fit / distance : fit));
    controls.minDistance = fit * 0.35;
    controls.maxDistance = fit * 1.8;
    distance = fit;
  }
  function draw(time) {
    const step = Math.min(100, time - last || 0) / 1000;
    last = time;
    const before = controls.target.x;
    gap += (goal - gap) * (1 - Math.exp(-step / 0.23));
    pose();
    camera.position.x += controls.target.x - before;
    controls.update(step);
    // The light travels with the viewer, so no side is ever in the dark.
    sun.position.set(-1.2, 1.4, 1.6).applyQuaternion(camera.quaternion);
    renderer.render(scene, camera);
  }

  pose();
  new ResizeObserver(() => { resize(); draw(last); }).observe(canvas);
  resize();

  function spin(on) {
    controls.autoRotate = on;
    button.spin.textContent = on ? 'Stop spinning' : 'Spin';
  }
  spin(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  button.spin.addEventListener('click', () => spin(!controls.autoRotate));
  button.connect.addEventListener('click', () => {
    goal = 1 - goal;
    button.connect.textContent = goal ? 'Connect' : 'Disconnect';
  });
  canvas.addEventListener('keydown', ({ key }) => {
    const turn = { ArrowLeft: -0.15, ArrowRight: 0.15 }[key];
    if (turn) camera.position.sub(controls.target).applyAxisAngle(camera.up, turn).add(controls.target);
  });
  renderer.setAnimationLoop(draw);
}

start().catch((error) => {
  console.warn('3D view unavailable:', error);
  canvas.hidden = true;
  document.querySelector('.model-still').hidden = false;
  button.spin.hidden = button.connect.hidden = true;
});
