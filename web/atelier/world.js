import * as THREE from "./vendor/three.module.js";
import { buildCourse, palette } from "./course.js";
import {
  makePlayer,
  advancePlayer,
  demoPlayer,
  strideFrame,
} from "./movement.js";

// Live 3D paper course with controllable photographic character and camera overview.
export const W = 1920,
  H = 1080;
export const poseAt = (t) => Math.floor(t * 7) % 2;
const TAU = Math.PI * 2;
const C = palette;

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
    this.manual = false;
    this.overview = false;
    this.player = makePlayer();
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
    const span = 27.8;
    this.camera = new THREE.OrthographicCamera(
      -span / 2,
      span / 2,
      (span * H) / W / 2,
      (-span * H) / W / 2,
      0.1,
      100,
    );
    this.camera.position.set(5.5, 13.5, 24);
    this.camera.lookAt(0, 1.1, 0);
    this.scene.add(new THREE.HemisphereLight("#ffffff", "#98b0bb", 1.6));
    const sun = new THREE.DirectionalLight("#fff4de", 2.4);
    sun.position.set(-8, 30, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -35,
      right: 35,
      top: 22,
      bottom: -22,
      near: 0.5,
      far: 100,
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
    this.archShape = archShape;
    this.leafShape = leafShape;
    this.roundedRect = roundedRect;
    buildCourse(this);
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
    this.snail.userData.action = "snail";
    this.targets.push(this.snail);
  }
  buildRunner(image) {
    this.runnerTextures = [20, 510, 1010].map((x) => {
      const t = new THREE.Texture(image);
      t.colorSpace = THREE.SRGBColorSpace;
      t.repeat.set(480 / image.width, 1);
      t.offset.set(x / image.width, 0);
      t.needsUpdate = true;
      return t;
    });
    this.runner = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1016, 2.35).translate(-0.13, 1.105, 0),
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
  hit(x, y) {
    this.pointer.set((x / W) * 2 - 1, 1 - (y / H) * 2);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(this.targets, true)[0];
    if (!hit) return null;
    let o = hit.object;
    while (o && !o.userData.action) o = o.parent;
    return o;
  }
  scatter(x, y, t) {
    const target = this.hit(x, y);
    if (target) this.react(target, t);
  }
  react(target, t) {
    this.reactions.set(target, t);
    if (target.userData.action === "snail") this.surpriseAt = t;
    if (target.userData.action === "portal") this.portalAt = t;
  }
  interactNearest(t) {
    const p = this.manual ? this.player : demoPlayer(t);
    const candidates = this.targets
      .map((o) => ({
        o,
        d: Math.hypot(o.position.x - p.x, o.position.z - p.z),
      }))
      .filter((v) => v.d < 6)
      .sort((a, b) => a.d - b.d);
    if (candidates[0]) this.react(candidates[0].o, t);
  }
  takeControl(t) {
    if (!this.manual) {
      this.player = { ...demoPlayer(t), moving: false };
      this.manual = true;
    }
  }
  step(dt, axis, jump) {
    if (this.manual) advancePlayer(this.player, axis, jump, dt);
  }
  reset() {
    this.surpriseAt = -100;
    this.portalAt = -100;
    this.reactions.clear();
    this.manual = false;
    this.player = makePlayer();
  }
  render(t) {
    for (const s of this.sway)
      s.mesh.rotation[s.axis] = Math.sin(t * 1.2 + s.phase) * s.amount;
    const snailX = 1.3 + Math.sin(t * 0.27) * 0.48;
    this.snail.position.set(-11 + snailX, 0.25, 4.55);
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
    const p = this.manual ? this.player : demoPlayer(t);
    this.runner.visible = this.runnerShadow.visible = this.showCharacter;
    this.runner.position.set(p.x, 0.245 + p.y, p.z);
    this.runner.material.map = this.runnerTextures[strideFrame(p)];
    this.runner.scale.x = p.direction;
    this.runner.material.opacity = 1;
    this.runnerShadow.position.set(p.x, 0.24, p.z);
    this.runnerShadow.material.opacity = 0.15 - p.y * 0.06;
    this.runnerShadow.scale.set(1 + p.y * 0.2, 0.45 + p.y * 0.08, 1);
    const targetX = this.overview ? 0 : Math.max(-15, Math.min(15, p.x + 2.8));
    const span = this.overview ? 58 : 27.8;
    this.camera.left = -span / 2;
    this.camera.right = span / 2;
    this.camera.top = (span * H) / W / 2;
    this.camera.bottom = (-span * H) / W / 2;
    this.camera.position.set(targetX + 5.5, 13.5, 24);
    this.camera.lookAt(targetX, 1.4, 0);
    this.camera.updateProjectionMatrix();
    this.runner.quaternion.copy(this.camera.quaternion);
    this.canvas.dataset.mode = this.manual ? "play" : "demo";
    this.canvas.dataset.playerX = p.x.toFixed(2);
    this.canvas.dataset.playerZ = p.z.toFixed(2);
    this.canvas.dataset.playerY = p.y.toFixed(2);
    this.canvas.dataset.pose = String(strideFrame(p));
    const reacted = (o) => {
      const age = t - (this.reactions.get(o) ?? -100);
      return age >= 0 && age < 2.2 ? Math.sin((age * Math.PI) / 2.2) : 0;
    };
    for (const m of this.mushrooms) {
      const q = reacted(m);
      m.scale.set(
        m.userData.baseScale * (1 - q * 0.12),
        m.userData.baseScale * (1 + q * 0.38),
        m.userData.baseScale * (1 - q * 0.12),
      );
    }
    const near = Math.abs(p.x - 11) < 5,
      wave = Math.max(reacted(this.monster), near ? 0.65 : 0);
    this.monster.position.y = 0.25 + Math.sin(t * 1.5) * 0.035 + wave * 0.1;
    this.monsterArm.rotation.z = -wave * (0.7 + Math.sin(t * 7) * 0.25);
    const blink = t % 4.8 < 0.16 ? 0.1 : 1;
    for (const { eye, pupil, x } of this.monsterEyes) {
      eye.scale.y = pupil.scale.y = blink;
      pupil.position.x = x + Math.max(-0.09, Math.min(0.09, (p.x - 11) * 0.02));
    }
    this.drone.position.set(
      -2 + Math.sin(t * 0.35) * 3.5,
      5.25 + Math.sin(t * 1.2) * 0.22 - reacted(this.drone) * 1.8,
      -1,
    );
    this.drone.rotation.z = Math.sin(t * 0.8) * 0.08;
    for (const target of this.targets) {
      const kind = target.userData.action;
      if (kind === "terminal" || kind === "pod")
        target.rotation.z = Math.sin(t * 14) * reacted(target) * 0.06;
    }
    if (this.portalAt !== undefined) {
      const age = t - this.portalAt;
      const portal = this.targets.find((o) => o.userData.action === "portal");
      portal.scale.setScalar(
        1 + (age >= 0 && age < 2 ? Math.sin((age * Math.PI) / 2) * 0.06 : 0),
      );
    }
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
