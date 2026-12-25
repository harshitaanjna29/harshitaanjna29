import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { createEngine } from "./engine.js";

export function createStage(canvas, calm) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#05080b");
  const room = new THREE.PMREMGenerator(renderer);
  scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
  room.dispose();
  const key = new THREE.DirectionalLight("#cfeaff", 1.1);
  key.position.set(-3, 4, 3);
  scene.add(key);
  const engine = createEngine();
  scene.add(engine.root);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 20);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.5, 0.72);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let ratio = Math.min(window.devicePixelRatio, 1.75);
  let width = 1;
  let height = 1;
  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(ratio);
    composer.setSize(width, height);
    camera.aspect = width / height;
  };
  window.addEventListener("resize", resize);
  resize();

  let slow = 0;
  let shake = 0;
  let aside = 1;
  /** menu is true while the card with text is open: the engine then moves out of its way. */
  return {
    jolt() { if (!calm) shake = 1; },
    draw(degrees, burn, menu, dt) {
      engine.update(degrees, burn);
      aside += ((menu ? 1 : 0) - aside) * (1 - Math.exp(-dt * 5));
      shake *= Math.exp(-dt * 9);
      const narrow = width < 704;
      const far = Math.max(2.3, 1.72 / camera.aspect);
      camera.position.set(-0.34 * far, 0.62 + 0.16 * far, 0.93 * far);
      camera.lookAt(0, 0.38, 0);
      const x = narrow ? 0 : -0.2 * aside;
      const y = narrow ? 0.03 + 0.17 * aside : 0.07;
      camera.setViewOffset(width, height, (x + Math.sin(shake * 40) * shake * 0.012) * width, y * height, width, height);
      composer.render(dt);
      slow = dt > 0.034 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 40) { // weak graphics hardware: fewer pixels first, then no glow
        slow = 0;
        if (ratio > 1) { ratio = 1; resize(); } else bloom.enabled = false;
      }
    },
  };
}
