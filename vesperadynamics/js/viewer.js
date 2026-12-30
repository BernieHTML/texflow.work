// Close-up connector viewer: drag to turn, connect the halves, see the lines.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadModel, connectorView, INSERTION } from './model.js';
import { light, pause, graphics } from './device.js';

export async function createViewer(canvas, { still }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, ...graphics });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const { handle, inlet } = await loadModel();
  await pause();

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  const sun = new THREE.DirectionalLight(0xfff6e8, 2);
  sun.position.set(-2.6, 2, 3);
  scene.add(sun);

  scene.add(handle, inlet);

  // Line view: fade the surfaces and draw the model's hard edges.
  const lineMaterial = new THREE.LineBasicMaterial({ color: 0xa8f0c0, transparent: true, opacity: 1 });
  const lines = [], surfaces = new Set();
  function findEdges() { // slow, so only once someone asks for the outline
    for (const part of [handle, inlet]) {
      for (const mesh of [...part.children]) {
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 24), lineMaterial);
        edges.position.copy(mesh.position);
        part.add(edges);
        lines.push(edges);
        surfaces.add(mesh.material);
      }
    }
  }

  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 40);
  let touched = false, shape = 0, drawn = 0;
  const controls = new OrbitControls(camera, canvas);
  controls.enableZoom = controls.enablePan = false;
  controls.enableDamping = true;
  controls.minPolarAngle = 0.5;
  controls.maxPolarAngle = 2.3;
  controls.autoRotateSpeed = 0.9;
  controls.addEventListener('start', () => { touched = true; controls.autoRotate = false; });
  canvas.style.touchAction = 'pan-y'; // vertical swipes still scroll the page

  let sharpness = 1;
  let gap = 0, goal = 0; // starts plugged in, as the scroll scene leaves it

  return {
    // Matches the last frame of the scroll scene, ready for the cross-fade.
    home() {
      const { target, position } = connectorView(camera.aspect);
      controls.target.copy(target);
      camera.position.copy(position);
      controls.autoRotate = touched = false;
    },
    settle() { controls.autoRotate = !still && !touched; },
    connect(on) { goal = on ? 0 : 1; if (still) gap = goal; },
    outline(on) {
      if (!lines.length) findEdges();
      lines.forEach((line) => { line.visible = on; });
      surfaces.forEach((material) => {
        material.transparent = on;
        material.opacity = on ? 0.05 : 1;
        material.depthWrite = !on;
        material.needsUpdate = true;
      });
    },
    resize() {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(devicePixelRatio, light ? 1.75 : 2) * sharpness);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (camera.aspect !== shape) { shape = camera.aspect; this.home(); }
    },
    setSharpness(value) { sharpness = value; this.resize(); },
    async warmUp() { this.home(); await renderer.compileAsync(scene, camera); this.render(0); },
    render(time) {
      // The same speed at any frame rate.
      gap += (goal - gap) * (1 - Math.exp(-Math.min(100, time - drawn || 0) / 230));
      drawn = time;
      handle.position.x = INSERTION - gap * (INSERTION + 0.17);
      controls.update();
      renderer.render(scene, camera);
    },
  };
}
