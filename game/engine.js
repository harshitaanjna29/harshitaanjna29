// The inline-four from my portfolio. Here a cylinder only burns when the player fires it.
import * as THREE from "three";

const SPACING = 0.17;
const THROW = 0.062;
const ROD = 0.2;
const BORE = 0.066;
const DECK = 0.335; // cylinder head above the crank
const FIRES_AT = [0, 540, 180, 360];
const X = [-1.5, -0.5, 0.5, 1.5].map((n) => n * SPACING);

export function createEngine() {
  const steel = new THREE.MeshStandardMaterial({ color: "#aab4ba", metalness: 1, roughness: 0.26 });
  const dark = new THREE.MeshStandardMaterial({ color: "#59646c", metalness: 1, roughness: 0.38 });
  const alloy = new THREE.MeshStandardMaterial({ color: "#8f9ba3", metalness: 0.9, roughness: 0.42, side: THREE.DoubleSide });
  const brass = new THREE.MeshStandardMaterial({ color: "#d98a4a", metalness: 1, roughness: 0.3 });
  const hot = new THREE.MeshStandardMaterial({ color: "#6b6460", metalness: 1, roughness: 0.34, emissive: "#c22a05", emissiveIntensity: 0.1 });
  const glass = new THREE.MeshStandardMaterial({ color: "#7fb7cf", metalness: 0.2, roughness: 0.1, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false });

  const root = new THREE.Group();
  const layers = { head: new THREE.Group(), block: new THREE.Group(), bottom: new THREE.Group(), intake: new THREE.Group(), exhaust: new THREE.Group() };
  Object.values(layers).forEach((group) => root.add(group));
  const crank = new THREE.Group();
  layers.bottom.add(crank);

  const add = (parent, geometry, material, x = 0, y = 0, z = 0, turn = null) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    if (turn === "x") mesh.rotation.z = Math.PI / 2;
    if (turn === "z") mesh.rotation.x = Math.PI / 2;
    parent.add(mesh);
    return mesh;
  };
  const rod = (radius, length, segments = 32) => new THREE.CylinderGeometry(radius, radius, length, segments);
  const tube = (points, radius) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 48, radius, 16);

  // Crankshaft, pulley and flywheel
  [-2, -1, 0, 1, 2].forEach((n) => add(crank, rod(0.027, 0.055), steel, n * SPACING, 0, 0, "x"));
  X.forEach((x, i) => {
    const up = i === 0 || i === 3 ? 1 : -1;
    add(crank, rod(0.024, 0.07), steel, x, THROW * up, 0, "x");
    for (const side of [-1, 1]) {
      const web = add(crank, new THREE.CapsuleGeometry(0.036, THROW * 1.5, 6, 18), dark, x + side * 0.045, -THROW * 0.15 * up, 0);
      web.scale.set(0.42, 1, 1.15);
    }
  });
  add(crank, rod(0.125, 0.03, 64), dark, 0.43, 0, 0, "x");
  add(crank, new THREE.TorusGeometry(0.125, 0.012, 10, 72), steel, 0.43).rotation.y = Math.PI / 2;
  for (let i = 0; i < 8; i++) add(crank, rod(0.012, 0.04, 12), brass, 0.44, Math.cos((i * Math.PI) / 4) * 0.075, Math.sin((i * Math.PI) / 4) * 0.075, "x");
  add(crank, rod(0.07, 0.04, 48), steel, -0.42, 0, 0, "x");
  [0.03, 0.05].forEach((r) => add(crank, new THREE.TorusGeometry(r, 0.005, 8, 40), brass, -0.442).rotation.y = Math.PI / 2);

  // Block: open liners on glass, so that the pistons stay visible
  add(layers.block, new THREE.BoxGeometry(0.72, 0.21, 0.2), glass, 0, 0.225);
  add(layers.block, new THREE.BoxGeometry(0.74, 0.014, 0.21), alloy, 0, 0.115);
  X.forEach((x) => add(layers.block, new THREE.CylinderGeometry(BORE + 0.005, BORE + 0.005, 0.2, 48, 1, true, Math.PI * 0.62, Math.PI * 0.85), alloy, x, 0.225));

  // Head with camshafts, valves and spark plugs
  add(layers.head, new THREE.BoxGeometry(0.74, 0.024, 0.22), alloy, 0, DECK + 0.014);
  add(layers.head, new THREE.BoxGeometry(0.74, 0.13, 0.24), glass, 0, DECK + 0.095);
  const cams = [-1, 1].map((side) => {
    const cam = new THREE.Group();
    cam.position.set(0, DECK + 0.13, side * 0.062);
    add(cam, rod(0.012, 0.8), steel, 0, 0, 0, "x");
    add(cam, rod(0.055, 0.022, 40), brass, -0.41, 0, 0, "x");
    layers.head.add(cam);
    X.forEach((x, i) => {
      const lobe = add(cam, rod(0.021, 0.024), brass, x, 0, 0, "x");
      const angle = ((FIRES_AT[i] / 2 + (side < 0 ? 110 : -110)) * Math.PI) / 180;
      lobe.position.set(x, Math.cos(angle) * 0.011, Math.sin(angle) * 0.011);
    });
    return cam;
  });
  const valves = [];
  X.forEach((x) => [-1, 1].forEach((side) => {
    const valve = new THREE.Group();
    add(valve, rod(0.005, 0.1, 10), steel, 0, 0.05);
    add(valve, new THREE.CylinderGeometry(0.006, 0.026, 0.014, 28), steel);
    add(valve, rod(0.016, 0.042, 20), dark, 0, 0.075);
    valve.position.set(x, DECK, side * 0.032);
    valve.rotation.x = side * 0.24;
    layers.head.add(valve);
    valves.push(valve);
  }));

  const glows = [];
  const sparks = [];
  const signals = [];
  const pistons = [];
  const rods = [];
  X.forEach((x) => {
    add(layers.head, rod(0.009, 0.16, 16), new THREE.MeshStandardMaterial({ color: "#eef1f2", roughness: 0.35 }), x, DECK + 0.08);
    const spark = add(layers.head, new THREE.SphereGeometry(0.012, 16, 12), new THREE.MeshBasicMaterial({ color: "#ffd9a0", transparent: true }), x, DECK - 0.008);
    sparks.push(spark);
    const glow = add(layers.block, rod(BORE, 1, 40), new THREE.MeshBasicMaterial({ color: "#ff6a1e", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), x);
    glows.push(glow);

    const piston = new THREE.Group();
    add(piston, rod(BORE, 0.07, 48), steel, 0, 0.012);
    [0.034, 0.022, 0.01].forEach((y) => add(piston, new THREE.TorusGeometry(BORE, 0.0022, 8, 56), dark, 0, y, 0, "z"));
    add(piston, rod(0.013, 0.11), brass, 0, 0, 0, "z");
    piston.position.x = x;
    layers.block.add(piston);
    pistons.push(piston);

    const link = new THREE.Group();
    add(link, new THREE.BoxGeometry(0.018, ROD - 0.04, 0.026), steel, 0, ROD / 2);
    add(link, new THREE.TorusGeometry(0.031, 0.011, 12, 36), steel).rotation.y = Math.PI / 2;
    link.position.x = x;
    layers.bottom.add(link);
    rods.push(link);
  });

  // Manifolds
  X.forEach((x) => {
    add(layers.exhaust, tube([[x, DECK + 0.03, 0.11], [x, DECK + 0.01, 0.2], [x * 0.75 + 0.05, 0.2, 0.27], [x * 0.25 + 0.12, 0.06, 0.27], [0.16, -0.06, 0.25]], 0.022), hot);
    add(layers.intake, tube([[x, DECK + 0.03, -0.11], [x, DECK + 0.07, -0.2], [x, DECK + 0.02, -0.29]], 0.024), alloy);
  });
  add(layers.exhaust, tube([[0.16, -0.05, 0.25], [0.28, -0.12, 0.22], [0.52, -0.13, 0.16]], 0.036), hot);
  add(layers.intake, new THREE.CapsuleGeometry(0.052, 0.56, 10, 28), alloy, 0, DECK + 0.01, -0.31, "x");

  // The control unit: a small lattice whose signals run to the spark plugs
  const brain = new THREE.Group();
  brain.position.set(0, DECK + 0.4, 0);
  root.add(brain);
  const nodes = [3, 5, 4].flatMap((count, layer) => Array.from({ length: count }, (_, i) => new THREE.Vector3((i - (count - 1) / 2) * 0.12, 0.09 - layer * 0.075, 0)));
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0095, 16, 12), new THREE.MeshBasicMaterial({ color: "#8fdcff" }), nodes.length);
  nodes.forEach((node, i) => dots.setMatrixAt(i, new THREE.Matrix4().setPosition(node)));
  brain.add(dots);
  const edges = [];
  [[0, 3, 3, 8], [3, 8, 8, 12]].forEach(([a, b, c, d]) => {
    for (let i = a; i < b; i++) for (let j = c; j < d; j++) edges.push(nodes[i], nodes[j]);
  });
  const web = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(edges), new THREE.LineBasicMaterial({ color: "#5cc4ee", transparent: true, opacity: 0.4 }));
  brain.add(web);
  const wires = X.map((x, i) => {
    const path = new THREE.CatmullRomCurve3([nodes[8 + i].clone(), new THREE.Vector3(x, -0.12, 0), new THREE.Vector3(x, -0.24, 0)]);
    brain.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(path.getPoints(24)), web.material));
    const signal = add(brain, new THREE.SphereGeometry(0.012, 14, 10), new THREE.MeshBasicMaterial({ color: "#ffb46b", transparent: true }));
    signals.push(signal);
    return path;
  });

  const lamp = new THREE.PointLight("#ff7a2e", 0, 1.6, 2);
  root.add(lamp);
  const fades = [steel, dark, alloy, brass, hot, glass];

  layers.exhaust.visible = false; // keeps the pistons in view

  /** burn holds the strength of the flame in each cylinder, 0 to 1. */
  function update(degrees, burn, explode = 0, shown = 1) {
    root.visible = shown > 0.01;
    if (!root.visible) return;
    const turn = (degrees * Math.PI) / 180;
    crank.rotation.x = turn;
    cams.forEach((cam) => { cam.rotation.x = turn / 2; });
    lamp.intensity = 0;
    X.forEach((x, i) => {
      const cycle = (((degrees - FIRES_AT[i]) % 720) + 720) % 720;
      const a = (cycle * Math.PI) / 180;
      const py = THROW * Math.cos(a);
      const pz = THROW * Math.sin(a);
      const y = py + Math.sqrt(ROD * ROD - pz * pz);
      pistons[i].position.y = y;
      rods[i].position.set(x, py, pz);
      rods[i].rotation.x = -Math.asin(pz / ROD);
      const spark = burn[i];
      const gap = Math.max(DECK - (y + 0.048), 0.001);
      glows[i].scale.y = gap;
      glows[i].position.y = DECK - gap / 2;
      glows[i].material.opacity = spark * 0.75 * shown * (1 - explode);
      sparks[i].material.opacity = Math.max(spark, 0.05);
      sparks[i].scale.setScalar(0.6 + spark * 1.3);
      if (spark > 0) {
        lamp.position.set(x, DECK - 0.02, 0.09);
        lamp.intensity = Math.max(lamp.intensity, spark * 1.5 * shown);
      }
      const lead = (cycle - 540) / 180; // the signal leaves during compression and arrives at the spark
      signals[i].visible = lead > 0;
      if (lead > 0) signals[i].position.copy(wires[i].getPointAt(Math.min(lead, 1)));
      const lift = (from) => { const c = cycle - from; return c > 0 && c < 220 ? Math.sin((c / 220) * Math.PI) * 0.018 : 0; };
      valves[i * 2].position.y = DECK - lift(350);
      valves[i * 2 + 1].position.y = DECK - lift(150);
    });
    layers.head.position.y = explode * 0.2;
    layers.bottom.position.y = -explode * 0.16;
    layers.intake.position.z = -explode * 0.24;
    layers.exhaust.position.z = explode * 0.24;
    brain.position.y = DECK + 0.4 + explode * 0.26;
    fades.forEach((material) => { material.envMapIntensity = 0.62 * shown; });
    hot.emissiveIntensity = 0.16 * shown;
    root.scale.setScalar(0.85 + 0.15 * shown);
  }
  return { root, update };
}
