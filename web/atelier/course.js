import * as T from "./vendor/three.module.js";

export const palette = {
  sky: "#dce8e1",
  paper: "#faeed7",
  edge: "#d1ccb3",
  coral: "#dc4f55",
  rose: "#efb7bd",
  teal: "#559c7a",
  deep: "#245f4e",
  mint: "#b4d2ae",
  yellow: "#e8c86b",
  lilac: "#aaa3d0",
  forest: "#173f38",
  jade: "#3e866a",
  lime: "#d3dfad",
  neon: "#b6f3d4",
  peach: "#f1c5ad",
};

export function buildCourse(w) {
  const C = palette,
    S = w.scene;
  const box = (p, a, b, c, col, x, y, z) => w.box(p, a, b, c, col, x, y, z);
  const mesh = (p, g, col, o = {}) => {
    const m = w.mesh(g, col, o);
    p.add(m);
    return m;
  };
  const slab = (a, b, h, col, x, y, z, r = 0.3) =>
    w.slab(S, a, b, h, col, x, y, z, r);
  const pipe = (points, color, r = 0.025) => {
    const curve = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
    );
    return mesh(S, new T.TubeGeometry(curve, 32, r, 6, false), color);
  };
  const lit = (geometry, color, p) => {
    const m = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({ color, toneMapped: false, side: T.DoubleSide }),
    );
    m.position.set(...p);
    S.add(m);
    return m;
  };
  const label = (g, kind) => {
    g.userData.action = kind;
    w.targets.push(g);
    return g;
  };
  w.mushrooms = [];
  w.targets = [];
  w.reactions = new Map();
  w.neon = [];

  // A continuous 54-unit course, with wide lanes and three distinct landmarks.
  slab(54, 12, 1.05, C.edge, 0, -1.06, 0, 0.9);
  slab(54.15, 12.15, 0.14, C.paper, 0, -0.01, 0, 0.9);
  slab(53.7, 11.8, 0.045, "#e6d9bd", 0, -0.72, 0, 0.75);
  slab(50.7, 6.8, 0.1, C.mint, -0.1, 0.13, -2.1, 0.8);
  slab(51.5, 3.3, 0.055, "#f0dfc2", 0, 0.16, 3.15, 0.6);
  slab(52.6, 0.14, 0.1, C.paper, 0, 0.16, 5.1, 0.06);
  // Long folded seams and inset red tabs make the route feel physically constructed.
  for (let i = 0; i < 22; i++)
    slab(
      0.62,
      1.3,
      0.022,
      i % 3 === 0 ? C.peach : C.paper,
      -24.5 + i * 2.3,
      0.22,
      3.2,
      0.12,
    );
  for (const x of [-23, -11, 1, 13, 24]) {
    slab(0.28, 0.8, 0.035, C.coral, x, 0.24, 4.75, 0.04);
    slab(2.9, 1.25, 0.35, C.paper, x, -0.72, 6.2, 0.15);
    slab(2.9, 0.8, 0.35, C.paper, x, -0.38, 5.85, 0.15);
  }
  // Muted garden islands under the darker green silhouettes.
  for (const [x, z, a, b, col] of [
    [-18, -2, 10, 5, C.lime],
    [-6, -3.4, 8, 4, "#99bd99"],
    [5, -2.2, 9, 5, "#c3d5b2"],
    [18, -2.6, 10, 5, "#a7c8a1"],
  ])
    slab(a, b, 0.04, col, x, 0.24, z, 0.9);

  function arch(x, z, width, height, col) {
    const g = new T.Group();
    g.position.set(x, 0.25, z);
    S.add(g);
    w.extrude(g, w.archShape(width, height, 0.52), 0.35, col);
    w.extrude(g, w.archShape(width - 0.48, height - 0.25, 0.1), 0.07, C.rose, {
      z: 0.4,
    });
    w.slab(g, width + 0.6, 1.9, 0.12, C.paper, 0, 0, 0.2, 0.15);
    return g;
  }
  arch(-18, -0.4, 4.7, 5.8, C.coral);
  arch(23, -0.2, 2.8, 4.0, C.lilac);
  const portal = arch(1, -0.8, 4.25, 5.2, C.forest);
  label(portal, "portal");
  const neonArch = w.extrude(
    portal,
    w.archShape(3.42, 4.65, 0.075),
    0.04,
    C.neon,
    { z: 0.45 },
  );
  neonArch.material = new T.MeshBasicMaterial({
    color: C.neon,
    toneMapped: false,
  });
  // Graphic, matte cyberpunk greenhouse: ribbed card, open windows, glowing edges.
  const house = new T.Group();
  house.position.set(-5, 0.25, -3.2);
  S.add(house);
  box(house, 5.8, 2.7, 2.5, C.forest, 0, 1.35, 0);
  box(house, 5.95, 0.16, 2.6, C.coral, 0, 2.78, 0);
  for (let i = 0; i < 4; i++) {
    box(
      house,
      1.15,
      1.65,
      0.05,
      i % 2 ? C.lilac : C.mint,
      -2.12 + i * 1.42,
      1.6,
      1.28,
    );
    for (let j = 0; j < 3; j++)
      box(
        house,
        0.055,
        1.65,
        0.08,
        C.deep,
        -2.55 + i * 1.42 + j * 0.43,
        1.6,
        1.32,
      );
    box(house, 1.12, 0.045, 0.08, C.deep, -2.12 + i * 1.42, 1.5, 1.34);
    box(house, 0.65, 0.12, 0.4, C.coral, -2.12 + i * 1.42, 0.68, 1.5);
    for (let j = 0; j < 2; j++)
      box(house, 0.06, 0.35, 0.06, C.jade, -2.3 + i * 1.42 + j * 0.3, 0.9, 1.5);
  }
  const roof = mesh(house, new T.ConeGeometry(4.25, 1.2, 4), C.jade, {
    y: 3.4,
    ry: Math.PI / 4,
  });
  roof.scale.z = 0.5;
  for (let i = 0; i < 5; i++)
    box(house, 0.055, 0.035, 2.9, C.mint, -2.4 + i * 1.2, 3.03, 0);
  // A little neon botanical terminal, no lettering baked into the scene.
  const terminal = new T.Group();
  terminal.position.set(-9, 0.25, 0.35);
  S.add(terminal);
  label(terminal, "terminal");
  box(terminal, 0.16, 1.2, 0.16, C.deep, 0, 0.6, 0);
  box(terminal, 1.05, 1.2, 0.35, C.coral, 0, 1.55, 0);
  const screen = box(terminal, 0.82, 0.84, 0.04, C.forest, 0, 1.65, 0.2);
  const spiral = [];
  for (let i = 0; i <= 40; i++) {
    const a = i * 0.24,
      r = 0.025 + i * 0.005;
    spiral.push(new T.Vector3(Math.cos(a) * r, 1.65 + Math.sin(a) * r, 0.24));
  }
  const tube = mesh(
    terminal,
    new T.TubeGeometry(new T.CatmullRomCurve3(spiral), 48, 0.018, 5, false),
    C.neon,
  );
  tube.material = new T.MeshBasicMaterial({ color: C.neon });
  for (let i = 0; i < 3; i++)
    mesh(
      terminal,
      new T.CircleGeometry(0.04, 10),
      [C.rose, C.neon, C.yellow][i],
      { x: -0.24 + i * 0.24, y: 1.14, z: 0.21 },
    );
  pipe(
    [
      [-9, 2.75, 0.3],
      [-8, 4.3, -1],
      [-5, 4.55, -3.2],
      [-1.1, 4.1, -2],
    ],
    C.deep,
    0.035,
  );
  for (let i = 0; i < 5; i++) {
    const b = lit(new T.SphereGeometry(0.07, 10, 8), i % 2 ? C.rose : C.neon, [
      -8 + i * 1.5,
      4.32 + Math.sin(i) * 0.15,
      -1 - i * 0.22,
    ]);
    w.neon.push(b);
  }

  // Trees are repeated shapes, but color, height and spacing make a layered canopy.
  for (const [x, z, s, col] of [
    [-25, -3.5, 1.25, C.forest],
    [-23, -4.6, 1.05, C.jade],
    [-21, -2, 1.15, C.teal],
    [-15, -4.7, 1.3, C.deep],
    [-13, -3.2, 0.8, C.jade],
    [-11, -4.7, 1.15, C.teal],
    [-0.5, -4.7, 1.25, C.jade],
    [3, -4.6, 0.9, C.teal],
    [5, -4.2, 1.4, C.forest],
    [16, -4, 1.1, C.jade],
    [19, -4.5, 1.35, C.deep],
    [24, -3, 1.05, C.teal],
    [26, -4.5, 0.9, C.forest],
  ])
    w.paperTree(x, z, s, col);
  w.flower(-14, -0.9, 2.5, C.rose);
  w.flower(18, -1.5, 4.1, C.coral);
  w.flower(20, -2.5, 3.3, C.peach);
  w.flower(21, -0.8, 2.4, C.lilac);

  function mushroom(x, z, size, color = C.coral) {
    const g = new T.Group();
    g.position.set(x, 0.25, z);
    g.scale.setScalar(size);
    S.add(g);
    label(g, "mushroom");
    mesh(g, new T.CylinderGeometry(0.095, 0.14, 0.65, 12), C.paper, {
      y: 0.325,
    });
    const cap = mesh(
      g,
      new T.SphereGeometry(0.46, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      color,
      { y: 0.66 },
    );
    cap.scale.y = 0.65;
    mesh(g, new T.CylinderGeometry(0.46, 0.46, 0.025, 20), C.rose, { y: 0.66 });
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4,
        r = i % 2 ? 0.28 : 0.13;
      const dot = mesh(g, new T.SphereGeometry(0.055, 8, 6), C.paper, {
        x: Math.cos(a) * r,
        y: 0.91 - r * 0.32,
        z: Math.sin(a) * r,
      });
      dot.scale.y = 0.23;
    }
    g.userData.baseScale = size;
    w.mushrooms.push(g);
    return g;
  }
  for (const [x, z, s] of [
    [-24, 0, 1.3],
    [-23.1, 0.4, 0.85],
    [-22, -0.2, 0.7],
    [-20, 1.0, 1.1],
    [-19.3, 0.7, 0.6],
    [-16.2, 0.6, 2.0],
    [-15.2, 1.1, 0.9],
    [-14.5, 0.7, 0.6],
    [-12.2, -0.2, 1.5],
    [-11.3, 0.4, 0.7],
    [-7.8, 0.8, 1.0],
    [-7.1, 1.2, 0.65],
    [-3.5, 0.6, 1.0],
    [-2.8, 0.85, 0.65],
    [3, 1.0, 1.1],
    [3.8, 0.8, 0.65],
    [6.7, 0.8, 1.4],
    [7.6, 0.8, 0.8],
    [14, 0.5, 1.2],
    [14.8, 0.8, 0.65],
    [17.2, 0.7, 1.2],
    [18, 0.95, 0.6],
    [22.1, 1.0, 0.85],
    [25, 0.9, 1.6],
  ])
    mushroom(x, z, s);
  mushroom(-22, -2.1, 3.3, C.coral);
  mushroom(-12, -2.2, 2.7, C.lilac);
  mushroom(16, -2.7, 2.8, C.coral);
  for (let i = 0; i < 28; i++) {
    const x = -25 + i * 1.85,
      z = 0.25 + Math.sin(i * 2.3) * 0.7;
    w.smallDaisy(x, z, 0.55 + (i % 3) * 0.17);
  }
  for (let i = 0; i < 20; i++) {
    const x = -25 + i * 2.6,
      z = -2.2 + Math.sin(i * 3) * 1.2;
    for (let j = 0; j < 3; j++)
      w.extrude(
        S,
        w.leafShape(0.23, 0.75 + (i % 3) * 0.22),
        0.025,
        [C.deep, C.teal, C.jade][j],
        { x: x + j * 0.12, y: 0.25, z, rz: (j - 1) * 0.45 },
      );
  }
  // A red paper vending pod with pale mint buttons.
  const pod = new T.Group();
  pod.position.set(5.5, 0.25, -0.5);
  S.add(pod);
  label(pod, "pod");
  w.extrude(pod, w.roundedRect(1.15, 2.1, 0.22), 0.48, C.coral, { y: 1.05 });
  box(pod, 0.85, 0.9, 0.04, C.forest, 0, 1.33, 0.51);
  for (let i = 0; i < 3; i++)
    mesh(
      pod,
      new T.CylinderGeometry(0.1, 0.1, 0.06, 12),
      [C.neon, C.rose, C.lilac][i],
      { x: -0.23 + i * 0.23, y: 1.3, z: 0.57, rx: Math.PI / 2 },
    );
  box(pod, 0.65, 0.16, 0.07, C.deep, 0, 0.46, 0.52);
  // A hovering folded courier is a small, distinctly futuristic surprise.
  w.drone = new T.Group();
  S.add(w.drone);
  label(w.drone, "drone");
  const droneBody = mesh(w.drone, new T.OctahedronGeometry(0.5), C.rose);
  droneBody.scale.set(1.7, 0.5, 1);
  for (const x of [-0.7, 0.7]) {
    const wing = w.extrude(w.drone, w.leafShape(0.3, 0.75), 0.04, C.paper, {
      x,
      rz: x > 0 ? -Math.PI / 2 : Math.PI / 2,
      rx: 0.25,
    });
  }
  mesh(w.drone, new T.SphereGeometry(0.1, 12, 8), C.neon, { z: 0.44 });
  box(w.drone, 0.32, 0.35, 0.32, C.coral, 0, -0.4, 0);
  box(w.drone, 0.04, 0.37, 0.35, C.paper, 0, -0.4, 0);

  // Friendly moss monster: broad paper silhouette, CRT visor and a huge mushroom hat.
  const beast = new T.Group();
  beast.position.set(11, 0.25, -1.5);
  S.add(beast);
  label(beast, "monster");
  w.monster = beast;
  w.extrude(beast, w.roundedRect(3.6, 3.1, 1.15), 1.1, C.deep, {
    y: 1.95,
    z: -0.55,
  });
  w.extrude(beast, w.roundedRect(2.9, 2.65, 0.9), 0.05, C.teal, {
    y: 1.92,
    z: 0.58,
  });
  for (const x of [-1.05, 1.05]) {
    box(beast, 0.58, 0.8, 0.7, C.deep, x, 0.4, 0);
    box(beast, 0.75, 0.22, 0.95, C.jade, x, 0.11, 0.12);
  }
  const visor = w.extrude(
    beast,
    w.roundedRect(2.35, 0.92, 0.25),
    0.08,
    C.forest,
    { y: 2.4, z: 0.67 },
  );
  const rim = w.extrude(beast, w.roundedRect(2.5, 1.08, 0.3), 0.025, C.neon, {
    y: 2.4,
    z: 0.64,
  });
  w.monsterEyes = [];
  for (const x of [-0.55, 0.55]) {
    const eye = mesh(beast, new T.CircleGeometry(0.24, 24), C.paper, {
      x,
      y: 2.4,
      z: 0.77,
    });
    const pupil = mesh(beast, new T.CircleGeometry(0.095, 20), C.forest, {
      x,
      y: 2.4,
      z: 0.79,
    });
    w.monsterEyes.push({ eye, pupil, x });
  }
  box(beast, 0.45, 0.065, 0.04, C.forest, 0, 1.7, 0.69);
  for (const x of [-1.2, 1.2])
    mesh(beast, new T.CircleGeometry(0.16, 16), C.rose, {
      x,
      y: 1.98,
      z: 0.66,
    });
  const cap = mesh(
    beast,
    new T.SphereGeometry(2.3, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    C.coral,
    { y: 3.5 },
  );
  cap.scale.set(1, 0.4, 0.65);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      r = 0.5 + (i % 3) * 0.45;
    const dot = mesh(beast, new T.SphereGeometry(0.17, 12, 8), C.paper, {
      x: Math.cos(a) * r,
      y: 4.35 - r * 0.12,
      z: Math.sin(a) * r * 0.65,
    });
    dot.scale.y = 0.17;
  }
  w.monsterArm = new T.Group();
  w.monsterArm.position.set(-1.7, 2.0, 0);
  beast.add(w.monsterArm);
  box(w.monsterArm, 1.0, 0.32, 0.3, C.jade, -0.4, 0, 0);
  for (let i = 0; i < 3; i++)
    box(w.monsterArm, 0.13, 0.42, 0.16, C.teal, -0.9 + i * 0.15, 0.17, 0);
  const arm = box(beast, 0.42, 1.35, 0.35, C.jade, 1.95, 1.55, 0);
  arm.rotation.z = 0.25;
  // Tiny mushroom robots around the monster echo its visor without competing with it.
  for (const [x, z] of [
    [8.7, 0.3],
    [13.5, 0.3],
  ]) {
    const bot = mushroom(x, z, 1.1, C.lilac);
    box(bot, 0.38, 0.16, 0.06, C.forest, 0, 0.45, 0.16);
    for (const ex of [-0.1, 0.1])
      box(bot, 0.055, 0.055, 0.02, C.neon, ex, 0.46, 0.2);
  }
  // The sun stays low over the last garden. No collectible stars.
  const sun = mesh(S, new T.SphereGeometry(0.8, 32, 16), C.yellow, {
    x: 19,
    y: 6.8,
    z: -6.0,
  });
  sun.scale.z = 0.16;
  sun.castShadow = sun.receiveShadow = false;
  const ring = mesh(S, new T.RingGeometry(1.02, 1.033, 48), "#adc6b9", {
    x: 19,
    y: 6.8,
    z: -6.0,
  });
  ring.castShadow = ring.receiveShadow = false;
}
