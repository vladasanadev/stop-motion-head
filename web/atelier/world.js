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
function starShape(r) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5,
      d = i % 2 ? r * 0.44 : r;
    i
      ? s.lineTo(Math.cos(a) * d, Math.sin(a) * d)
      : s.moveTo(Math.cos(a) * d, Math.sin(a) * d);
  }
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
    this.bursts = [];
    this.stars = [];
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
    this.buildCollectibles();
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
    // Continuous paper lip conceals the thigh crop, without dense foreground planting.
    this.slab(this.scene, 23, 0.22, 0.57, C.paper, 0, 0.17, 3.25, 0.1);
    this.slab(this.scene, 23.05, 0.34, 0.09, "#fffaf0", 0, 0.74, 3.25, 0.14);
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
    const leaf = this.extrude(g, leafShape(0.42, 1.25), 0.035, C.teal, {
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
  buildCollectibles() {
    for (let i = 0; i < 5; i++) {
      const star = this.extrude(this.scene, starShape(0.27), 0.11, C.yellow, {
        x: -7.8 + i * 3.8,
        y: 1.76,
        z: 1.82,
      });
      star.userData = { baseY: 1.76, phase: i * 0.8, collected: -100 };
      this.stars.push(star);
    }
    // A single floating paper moon, far enough back to preserve the negative space.
    const moon = this.mesh(new THREE.SphereGeometry(0.64, 32, 16), C.yellow, {
      x: 7.7,
      y: 7.5,
      z: -5.7,
    });
    moon.scale.z = 0.16;
    this.scene.add(moon);
    const orbit = new THREE.Mesh(
      new THREE.RingGeometry(1.02, 1.035, 64),
      this.material("#bdd1d6"),
    );
    orbit.position.copy(moon.position);
    orbit.rotation.x = 0.38;
    this.scene.add(orbit);
  }
  buildRunner(image) {
    this.runnerTextures = [120, 1007].map((x) => {
      const t = new THREE.Texture(image);
      t.colorSpace = THREE.SRGBColorSpace;
      t.repeat.set(680 / 1774, 1);
      t.offset.set(x / 1774, 0);
      t.needsUpdate = true;
      return t;
    });
    this.runner = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 1.8),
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
    const hit = this.raycaster.intersectObjects(
      this.stars.filter((s) => s.visible),
    )[0];
    if (!hit) return;
    hit.object.userData.collected = t;
    const origin = hit.object.position.clone(),
      bits = [];
    for (let i = 0; i < 8; i++) {
      const bit = this.mesh(
        new THREE.PlaneGeometry(0.1, 0.17),
        i % 2 ? C.yellow : C.paper,
      );
      bit.position.copy(origin);
      this.scene.add(bit);
      bits.push(bit);
    }
    this.bursts.push({ t, origin, bits });
  }
  reset() {
    for (const b of this.bursts)
      for (const bit of b.bits) {
        this.scene.remove(bit);
        bit.geometry.dispose();
      }
    this.bursts = [];
    for (const star of this.stars) star.userData.collected = -100;
  }
  render(t) {
    for (const s of this.sway)
      s.mesh.rotation[s.axis] = Math.sin(t * 1.2 + s.phase) * s.amount;
    for (const star of this.stars) {
      star.visible = t - star.userData.collected > 3;
      star.position.y =
        star.userData.baseY + Math.sin(t * 2 + star.userData.phase) * 0.12;
      star.rotation.y = t * 0.8 + star.userData.phase;
    }
    const run = ((Math.floor(t * 14) / 14) * 0.072) % 1;
    this.runner.visible = this.runnerShadow.visible = this.showCharacter;
    this.runner.position.set(
      -10.7 + run * 21.4,
      1.06 + (poseAt(t) ? 0.025 : 0),
      2.2,
    );
    this.runner.material.map = this.runnerTextures[poseAt(t)];
    this.runnerShadow.position.set(this.runner.position.x, 0.24, 2.2);
    // Entry and exit are softly tucked behind the end arches/planting.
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
    for (const b of this.bursts)
      for (let i = 0; i < b.bits.length; i++) {
        const bit = b.bits[i],
          age = t - b.t,
          a = (i * TAU) / 8;
        bit.position
          .copy(b.origin)
          .add(
            new THREE.Vector3(
              Math.cos(a) * age,
              age * 1.8 - age * age,
              Math.sin(a) * age * 0.6,
            ),
          );
        bit.rotation.set(age * 3, a + age, age * 2);
        bit.visible = age < 1.25;
      }
    const dead = this.bursts.filter((b) => t - b.t >= 1.25);
    for (const b of dead)
      for (const bit of b.bits) {
        this.scene.remove(bit);
        bit.geometry.dispose();
      }
    this.bursts = this.bursts.filter((b) => t - b.t < 1.25);
    this.renderer.render(this.scene, this.camera);
  }
}
