import * as THREE from "./vendor/three.module.js";

// A small, real-time paper diorama. Fixed orthographic camera, no image scenery.
export const W = 1920,
  H = 1080;
export const poseAt = (t) => Math.floor(t * 7) % 2;
const TAU = Math.PI * 2;
const C = {
  sky: "#dce9ee",
  paper: "#fff7e6",
  edge: "#e0d4b7",
  coral: "#ef7978",
  rose: "#f6aeb5",
  teal: "#459a91",
  deep: "#2f7473",
  mint: "#97c9b1",
  yellow: "#f6cf6f",
  lilac: "#a9afd2",
};

function roundedRect(w, h, r) {
  const s = new THREE.Shape(),
    x = -w / 2,
    y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function archShape(w, h, thickness) {
  const r = w / 2,
    spring = h - r,
    inner = r - thickness;
  const s = new THREE.Shape();
  s.moveTo(-r, 0);
  s.lineTo(-r, spring);
  s.absarc(0, spring, r, Math.PI, 0, true);
  s.lineTo(r, 0);
  s.lineTo(inner, 0);
  s.lineTo(inner, spring);
  s.absarc(0, spring, inner, 0, Math.PI, false);
  s.lineTo(-inner, 0);
  s.closePath();
  return s;
}
function leafShape(w, h) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(-w * 0.9, h * 0.32, -w * 0.48, h * 0.78, 0, h);
  s.bezierCurveTo(w * 0.48, h * 0.78, w * 0.9, h * 0.32, 0, 0);
  return s;
}

export class AtelierWorld {
  constructor(canvas, images) {
    this.canvas = canvas;
    this.showCharacter = true;
    this.surpriseAt = -100;
    this.sway = [];
    this.petals = [];
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(W, H, false);
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(C.sky);
    const span = 29.3;
    this.camera = new THREE.OrthographicCamera(
      -span / 2,
      span / 2,
      (span * H) / W / 2,
      (-span * H) / W / 2,
      0.1,
      100,
    );
    this.camera.position.set(10.5, 13.5, 24);
    this.camera.lookAt(0, 1.1, 0);
    this.scene.add(new THREE.HemisphereLight("#ffffff", "#98b0bb", 1.6));
    const sun = new THREE.DirectionalLight("#fff4de", 2.4);
    sun.position.set(-6, 18, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -18,
      right: 18,
      top: 16,
      bottom: -16,
      near: 0.5,
      far: 60,
    });
    sun.shadow.normalBias = 0.045;
    sun.shadow.bias = -0.0002;
    sun.shadow.radius = 4;
    sun.shadow.blurSamples = 8;
    this.scene.add(sun);
    this.materials = new Map();
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshBasicMaterial({ color: C.sky, toneMapped: false }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.65;
    this.scene.add(floor);
    const shade = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.ShadowMaterial({ opacity: 0.16, color: "#456979" }),
    );
    shade.rotation.x = -Math.PI / 2;
    shade.position.y = -1.64;
    shade.receiveShadow = true;
    this.scene.add(shade);
    this.buildIsland();
    this.buildArchitecture();
    this.buildPlants();
    this.buildSun();
    this.buildSmallDetails();
    this.buildSnail();
    this.buildRunner(images.runner);
    this.buildAir();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
  }
  material(color) {
    if (!this.materials.has(color))
      this.materials.set(
        color,
        new THREE.MeshStandardMaterial({
          color,
          roughness: 1,
          metalness: 0,
          side: THREE.DoubleSide,
        }),
      );
    return this.materials.get(color);
  }
  mesh(geometry, color, p = {}) {
    const m = new THREE.Mesh(geometry, this.material(color));
    m.position.set(p.x ?? 0, p.y ?? 0, p.z ?? 0);
    m.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  box(parent, w, h, d, color, x, y, z) {
    const m = this.mesh(new THREE.BoxGeometry(w, h, d), color, { x, y, z });
    parent.add(m);
    return m;
  }
  extrude(parent, shape, depth, color, p = {}) {
    const m = this.mesh(
      new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: false,
        curveSegments: 32,
      }),
      color,
      p,
    );
    parent.add(m);
    return m;
  }
  slab(parent, w, d, thick, color, x, y, z, r = 0.4) {
    return this.extrude(parent, roundedRect(w, d, r), thick, color, {
      x,
      y,
      z,
      rx: -Math.PI / 2,
    });
  }
  buildIsland() {
    // The broad, uninterrupted route reads at thumbnail scale. All pieces have real card thickness.
    this.slab(this.scene, 24, 8.6, 0.95, C.edge, 0, -0.96, 0, 0.8);
    this.slab(this.scene, 24.12, 8.72, 0.13, C.paper, 0, -0.01, 0, 0.8);
    this.slab(this.scene, 23.6, 8.25, 0.06, "#e9dfc7", 0, -0.7, 0, 0.65);
    // One calm teal garden bed and a cream walkway, not a wall of ornament.
    this.slab(this.scene, 20.9, 4.9, 0.09, C.mint, -0.3, 0.12, -1, 0.7);
    this.slab(this.scene, 21.9, 1.7, 0.06, "#f0e7d0", -0.15, 0.15, 2.25, 0.65);
    // A low curb keeps the route readable without concealing the runner.
    this.slab(this.scene, 23, 0.16, 0.12, C.paper, 0, 0.17, 3.45, 0.07);
    for (let i = 0; i < 5; i++)
      this.box(
        this.scene,
        0.62,
        0.04,
        1.18,
        "#fff9ed",
        -8.9 + i * 4.25,
        0.235,
        2.25,
      );
    // Two broad entrance steps, with a little cut-paper overhang.
    this.slab(this.scene, 3.6, 1.1, 0.3, C.paper, 8.4, -0.68, 4.58, 0.18);
    this.slab(this.scene, 3.6, 0.9, 0.3, C.paper, 8.4, -0.38, 4.17, 0.18);
  }
  buildArchitecture() {
    const pavilion = new THREE.Group();
    pavilion.position.set(-4.5, 0.23, -0.9);
    this.scene.add(pavilion);
    this.extrude(pavilion, archShape(4.6, 5.1, 0.65), 0.48, C.coral, {
      z: -0.2,
    });
    // Recessed second arch is a simple folded-paper echo, not filigree.
    this.extrude(pavilion, archShape(4.05, 4.65, 0.18), 0.12, C.rose, {
      z: 0.3,
    });
    this.slab(pavilion, 5.3, 2.8, 0.2, C.paper, 0, 0, 0.3, 0.12);

    // A ribbon-like portal at the far end gives the route a destination.
    this.extrude(this.scene, archShape(2.55, 3.65, 0.38), 0.3, C.lilac, {
      x: 9,
      y: 0.2,
      z: 0.48,
    });
    this.slab(this.scene, 3.05, 1.9, 0.11, C.paper, 9, 0.2, 0.75, 0.18);
    // Three folded pennants, deliberately sparse.
    const rope = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.1, 4.5, -0.45),
      new THREE.Vector3(0.5, 3.72, -0.45),
      new THREE.Vector3(3.3, 4.25, -0.45),
    ]);
    this.scene.add(
      this.mesh(new THREE.TubeGeometry(rope, 24, 0.018, 4, false), C.deep),
    );
    for (let i = 0; i < 3; i++) {
      const p = rope.getPoint(0.27 + i * 0.21),
        s = new THREE.Shape();
      s.moveTo(-0.23, 0);
      s.lineTo(0.23, 0);
      s.lineTo(0.08, -0.63);
      s.closePath();
      const flag = this.extrude(
        this.scene,
        s,
        0.018,
        [C.yellow, C.coral, C.paper][i],
        { x: p.x, y: p.y, z: p.z },
      );
      this.sway.push({ mesh: flag, phase: i, axis: "y", amount: 0.12 });
    }
  }
  paperTree(x, z, size, color) {
    const g = new THREE.Group();
    g.position.set(x, 0.23, z);
    g.scale.setScalar(size);
    this.scene.add(g);
    this.box(g, 0.13, 2.5, 0.13, C.deep, 0, 1.25, 0);
    const crown = leafShape(1.22, 3.35);
    this.extrude(g, crown, 0.045, color, { y: 0.7, ry: 0.17 });
    this.extrude(g, crown, 0.045, color === C.teal ? C.deep : C.teal, {
      y: 0.7,
      ry: Math.PI / 2 + 0.17,
    });
    this.sway.push({ mesh: g, phase: x, axis: "z", amount: 0.016 });
  }
  flower(x, z, height, color) {
    const g = new THREE.Group();
    g.position.set(x, 0.23, z);
    this.scene.add(g);
    this.box(g, 0.09, height, 0.09, C.deep, 0, height / 2, 0);
    this.extrude(g, leafShape(0.42, 1.25), 0.035, C.teal, {
      y: height * 0.28,
      rz: -0.8,
      ry: 0.2,
    });
    this.extrude(g, leafShape(0.39, 1.15), 0.035, C.mint, {
      y: height * 0.48,
      rz: 0.8,
      ry: 0.2,
    });
    const bloom = new THREE.Group();
    bloom.position.y = height;
    g.add(bloom);
    // Five large folded petals. Two flat facets per petal make the paper crease visible.
    for (let i = 0; i < 5; i++) {
      const petal = new THREE.Group();
      petal.rotation.z = (i * TAU) / 5;
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.bezierCurveTo(-0.7, 0.35, -0.61, 1.35, 0, 1.2);
      shape.bezierCurveTo(0.61, 1.35, 0.7, 0.35, 0, 0);
      this.extrude(petal, shape, 0.035, color, { ry: 0.18, z: 0.02 });
      bloom.add(petal);
    }
    const center = this.mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.15, 24),
      C.yellow,
      { rx: Math.PI / 2, z: 0.12 },
    );
    bloom.add(center);
    this.sway.push({ mesh: g, phase: x * 2, axis: "z", amount: 0.025 });
  }
  buildPlants() {
    this.paperTree(-9, -1.4, 1.14, C.teal);
    this.paperTree(-7.7, -2.7, 0.78, C.mint);
    this.paperTree(0.3, -2.3, 1.12, C.teal);
    this.paperTree(1.8, -2.8, 0.75, C.mint);
    this.paperTree(10.3, -2, 0.8, C.teal);
    this.flower(5, -0.5, 3.65, C.rose);
    this.flower(7, -1.4, 2.85, C.coral);
    // Low folded grass only at the corners; the middle stays open.
    for (const [x, z, s] of [
      [-10.4, 1.3, 0.8],
      [-7.1, -0.3, 0.65],
      [2.4, 0.5, 0.7],
      [10.3, 1.1, 0.7],
    ]) {
      for (let j = 0; j < 3; j++)
        this.extrude(
          this.scene,
          leafShape(0.24 * s, 1.2 * s),
          0.025,
          j === 1 ? C.deep : C.teal,
          { x: x + j * 0.12, y: 0.23, z, rz: (j - 1) * 0.5 },
        );
    }
  }
  buildSun() {
    const sun = this.mesh(new THREE.SphereGeometry(0.64, 32, 16), C.yellow, {
      x: 7.7,
      y: 5.65,
      z: -5.0,
    });
    sun.scale.z = 0.16;
    sun.castShadow = false;
    sun.receiveShadow = false;
    this.scene.add(sun);
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.84, 0.852, 64),
      this.material("#bdd1d6"),
    );
    halo.position.copy(sun.position);
    halo.rotation.x = 0.15;
    this.scene.add(halo);
  }
  smallDaisy(x, z, size = 1) {
    const g = new THREE.Group();
    g.position.set(x, 0.23, z);
    g.scale.setScalar(size);
    this.scene.add(g);
    this.box(g, 0.035, 0.45, 0.035, C.deep, 0, 0.225, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5,
        petal = this.mesh(new THREE.CircleGeometry(0.12, 12), C.paper, {
          x: Math.sin(a) * 0.14,
          y: 0.5 + Math.cos(a) * 0.14,
          z: 0.02,
        });
      g.add(petal);
    }
    g.add(
      this.mesh(new THREE.CircleGeometry(0.075, 16), C.yellow, {
        y: 0.5,
        z: 0.04,
      }),
    );
    this.sway.push({ mesh: g, phase: x * 3, axis: "z", amount: 0.04 });
  }
  mushroom(x, z, size) {
    const g = new THREE.Group();
    g.position.set(x, 0.23, z);
    g.scale.setScalar(size);
    this.scene.add(g);
    this.box(g, 0.12, 0.35, 0.12, C.paper, 0, 0.175, 0);
    const cap = this.mesh(new THREE.ConeGeometry(0.34, 0.22, 12), C.coral, {
      y: 0.43,
    });
    g.add(cap);
    // Three small printed dots, all in the same paper palette.
    for (const [px, py, pz] of [
      [-0.12, 0.43, 0.19],
      [0.12, 0.44, 0.14],
      [0, 0.49, -0.06],
    ]) {
      const dot = this.mesh(new THREE.SphereGeometry(0.035, 8, 6), C.paper, {
        x: px,
        y: py,
        z: pz,
      });
      dot.scale.y = 0.3;
      g.add(dot);
    }
  }
  buildSmallDetails() {
    for (const [x, z, s] of [
      [-10.2, 0.1, 0.9],
      [-9.7, 0.35, 0.65],
      [-6.9, 0.05, 0.75],
      [-1.6, -1.4, 0.8],
      [-1.2, -1.25, 0.55],
      [3.35, -0.2, 0.7],
      [8.3, -2.35, 0.8],
    ])
      this.smallDaisy(x, z, s);
    this.mushroom(-7.1, 1.0, 0.9);
    this.mushroom(-7.65, 1.15, 0.62);
    this.mushroom(3.4, -1.3, 0.8);
    this.mushroom(3.85, -1.1, 0.55);
    // A tiny watering can lives by the giant flowers.
    const can = new THREE.Group();
    can.position.set(5.8, 0.23, 1.05);
    this.scene.add(can);
    can.add(
      this.mesh(new THREE.CylinderGeometry(0.23, 0.2, 0.4, 20), C.lilac, {
        y: 0.22,
      }),
    );
    const spout = this.mesh(
      new THREE.CylinderGeometry(0.07, 0.09, 0.55, 12),
      C.lilac,
      { x: 0.32, y: 0.37, rz: -0.9 },
    );
    can.add(spout);
    can.add(
      this.mesh(
        new THREE.TorusGeometry(0.23, 0.035, 6, 24, Math.PI * 1.5),
        C.lilac,
        { x: -0.21, y: 0.28, rz: 0.8 },
      ),
    );
    // A few broad flat stones make a small side path toward the main arch.
    for (const [x, z, rotation] of [
      [-4.3, 1.15, 0.1],
      [-4.05, 1.62, -0.1],
      [-3.8, 2, 0.1],
    ]) {
      const stone = this.slab(
        this.scene,
        0.52,
        0.3,
        0.04,
        C.paper,
        x,
        0.23,
        z,
        0.12,
      );
      stone.rotation.z = rotation;
    }
    // A miniature post box adds one small human-scale object.
    const post = new THREE.Group();
    post.position.set(-2.9, 0.23, -1.75);
    this.scene.add(post);
    this.box(post, 0.07, 0.8, 0.07, C.deep, 0, 0.4, 0);
    this.box(post, 0.55, 0.33, 0.29, C.rose, 0, 0.83, 0);
    this.box(post, 0.33, 0.025, 0.018, C.coral, 0, 0.86, 0.155);
    this.box(post, 0.04, 0.22, 0.04, C.coral, 0.32, 1.02, 0);
    this.box(post, 0.16, 0.1, 0.035, C.coral, 0.38, 1.09, 0);
  }
  buildSnail() {
    this.snail = new THREE.Group();
    this.scene.add(this.snail);
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-0.58, 0);
    bodyShape.quadraticCurveTo(-0.65, 0.18, -0.25, 0.24);
    bodyShape.lineTo(0.35, 0.24);
    bodyShape.quadraticCurveTo(0.57, 0.56, 0.67, 0.35);
    bodyShape.lineTo(0.7, 0.05);
    bodyShape.quadraticCurveTo(0.1, -0.07, -0.58, 0);
    this.extrude(this.snail, bodyShape, 0.18, C.teal, { z: -0.09 });
    for (const z of [-0.075, 0.075]) {
      const stalk = this.box(
        this.snail,
        0.025,
        0.24,
        0.025,
        C.deep,
        0.62,
        0.48,
        z,
      );
      stalk.rotation.z = -0.22;
      this.snail.add(
        this.mesh(new THREE.SphereGeometry(0.045, 12, 8), C.deep, {
          x: 0.65,
          y: 0.61,
          z,
        }),
      );
    }
    // A folded teacup takes the place of a shell.
    this.snail.add(
      this.mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.055, 32), C.rose, {
        x: -0.12,
        y: 0.27,
      }),
    );
    const profile = [
      new THREE.Vector2(0.23, 0),
      new THREE.Vector2(0.3, 0.36),
      new THREE.Vector2(0.265, 0.36),
      new THREE.Vector2(0.2, 0.04),
    ];
    this.snail.add(
      this.mesh(new THREE.LatheGeometry(profile, 32), C.paper, {
        x: -0.12,
        y: 0.3,
      }),
    );
    this.snail.add(
      this.mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.018, 32), C.coral, {
        x: -0.12,
        y: 0.61,
      }),
    );
    this.snail.add(
      this.mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 24), C.paper, {
        x: -0.45,
        y: 0.49,
      }),
    );
    this.cupFlower = new THREE.Group();
    this.cupFlower.position.set(-0.12, 0.63, 0);
    this.snail.add(this.cupFlower);
    this.box(this.cupFlower, 0.025, 0.36, 0.025, C.deep, 0, 0.18, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5;
      this.cupFlower.add(
        this.mesh(new THREE.CircleGeometry(0.085, 12), C.rose, {
          x: Math.sin(a) * 0.1,
          y: 0.39 + Math.cos(a) * 0.1,
          z: 0.03,
        }),
      );
    }
    this.cupFlower.add(
      this.mesh(new THREE.CircleGeometry(0.05, 12), C.yellow, {
        y: 0.39,
        z: 0.04,
      }),
    );
    this.cupSteam = [];
    for (let i = 0; i < 2; i++) {
      const strip = this.box(
        this.snail,
        0.045,
        0.28,
        0.015,
        C.paper,
        -0.24 + i * 0.22,
        0.88,
        0.01,
      );
      this.cupSteam.push(strip);
    }
    this.interactive = [...this.snail.children];
  }
  buildRunner(image) {
    this.runnerTextures = [0, 740].map((x) => {
      const t = new THREE.Texture(image);
      t.colorSpace = THREE.SRGBColorSpace;
      t.repeat.set(768 / image.width, 1);
      t.offset.set(x / image.width, 0);
      t.needsUpdate = true;
      return t;
    });
    this.runner = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7625, 2.35).translate(-0.2, 1.11, 0),
      new THREE.MeshBasicMaterial({
        map: this.runnerTextures[0],
        transparent: true,
        alphaTest: 0.12,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    this.runner.quaternion.copy(this.camera.quaternion);
    this.scene.add(this.runner);
    this.runnerShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.4, 24),
      new THREE.MeshBasicMaterial({
        color: "#597b79",
        transparent: true,
        opacity: 0.13,
        depthWrite: false,
      }),
    );
    this.runnerShadow.rotation.x = -Math.PI / 2;
    this.runnerShadow.scale.y = 0.45;
    this.scene.add(this.runnerShadow);
  }
  buildAir() {
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      this.scene.add(g);
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.quadraticCurveTo(0.45, 0.5, 0.55, 0.1);
      s.quadraticCurveTo(0.6, -0.2, 0, 0);
      const left = this.extrude(g, s, 0.015, i % 2 ? C.coral : C.paper);
      const right = this.extrude(g, s, 0.015, i % 2 ? C.coral : C.paper);
      right.scale.x = -1;
      this.petals.push({ g, left, right, i });
    }
  }
  scatter(x, y, t) {
    this.pointer.set((x / W) * 2 - 1, 1 - (y / H) * 2);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    if (this.raycaster.intersectObjects(this.interactive, true).length)
      this.surpriseAt = t;
  }
  reset() {
    this.surpriseAt = -100;
  }
  render(t) {
    for (const s of this.sway)
      s.mesh.rotation[s.axis] = Math.sin(t * 1.2 + s.phase) * s.amount;
    const snailX = 1.3 + Math.sin(t * 0.27) * 0.48;
    this.snail.position.set(snailX, 0.25, 2.5);
    this.snail.rotation.z = Math.sin(t * 2) * 0.012;
    const surpriseAge = t - this.surpriseAt;
    const automatic =
      t % 15 > 5.9 && t % 15 < 9.4
        ? Math.min(1, ((t % 15) - 5.9) * 3, (9.4 - (t % 15)) * 3)
        : 0;
    const clicked =
      surpriseAge >= 0 && surpriseAge < 3
        ? Math.min(1, (3 - surpriseAge) * 4)
        : 0;
    const bloom = Math.max(0, automatic, clicked);
    this.cupFlower.scale.setScalar(Math.max(0.001, bloom));
    for (let i = 0; i < 2; i++) {
      this.cupSteam[i].position.y = 0.82 + ((t * 0.3 + i * 0.25) % 0.45);
      this.cupSteam[i].rotation.z = Math.sin(t * 2 + i) * 0.22;
      this.cupSteam[i].visible = bloom < 0.2;
    }
    const run = ((Math.floor(t * 14) / 14) * 0.072) % 1,
      x = -10.7 + run * 21.4;
    // Fully visible feet land on the route. A small hop clears the passing teacup snail.
    const hop = Math.max(0, 1 - Math.abs(x - snailX) / 1.45);
    const jump = Math.sin((hop * Math.PI) / 2) * 1.25;
    this.runner.visible = this.runnerShadow.visible = this.showCharacter;
    this.runner.position.set(x, 0.245 + jump + (poseAt(t) ? 0.025 : 0), 2.65);
    this.runner.material.map = this.runnerTextures[poseAt(t)];
    this.runnerShadow.position.set(x, 0.24, 2.65);
    this.runnerShadow.material.opacity = 0.15 - jump * 0.07;
    this.runnerShadow.scale.set(1 + jump * 0.25, 0.45 + jump * 0.12, 1);
    this.runner.material.opacity = Math.min(1, run * 30, (1 - run) * 30);
    for (const { g, left, right, i } of this.petals) {
      g.position.set(
        -2 + i * 3.6 + Math.sin(t * 0.5 + i) * 0.8,
        3.1 + Math.sin(t * 0.8 + i) * 0.45,
        0.8 + Math.cos(t * 0.6 + i),
      );
      g.rotation.y = -0.35;
      const flap =
        0.15 + Math.abs(Math.sin((Math.floor(t * 12) / 12) * 9 + i)) * 1.1;
      left.rotation.y = flap;
      right.rotation.y = -flap;
    }
    this.renderer.render(this.scene, this.camera);
  }
}
