import {
  WIDTH as W,
  HEIGHT as H,
  timeline,
  random,
  smooth,
  clamp,
} from "./timeline.js";

const TAU = Math.PI * 2;
function fill(c, color) {
  c.fillStyle = color;
}
let grain;
function paperGrain(c) {
  if (!grain) {
    grain = document.createElement("canvas");
    grain.width = W;
    grain.height = H;
    const g = grain.getContext("2d"),
      r = random(126);
    for (let i = 0; i < 175000; i++) {
      g.fillStyle = i % 2 ? "#fff7df0c" : "#0710200c";
      g.fillRect(r() * W, r() * H, 0.4 + r() * 1.1, 0.4 + r() * 1.3);
    }
  }
  c.drawImage(grain, 0, 0);
}
function paper(c, color, depth = 6) {
  fill(c, color);
  c.shadowColor = "#0d172e40";
  c.shadowBlur = depth * 1.3;
  c.shadowOffsetX = depth * 0.4;
  c.shadowOffsetY = depth;
}
function clearShadow(c) {
  c.shadowBlur = 0;
  c.shadowOffsetX = c.shadowOffsetY = 0;
}
function path(c, pts, close = true) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (close) c.closePath();
}
function poly(c, pts, color, depth = 5) {
  paper(c, color, depth);
  path(c, pts);
  c.fill();
  clearShadow(c);
}
function oval(c, x, y, rx, ry, color, depth = 3) {
  paper(c, color, depth);
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
  clearShadow(c);
}
function rect(c, x, y, w, h, color, depth = 4) {
  paper(c, color, depth);
  c.fillRect(x, y, w, h);
  clearShadow(c);
}
function line(c, pts, color, width = 2) {
  clearShadow(c);
  c.strokeStyle = color;
  c.lineWidth = width;
  path(c, pts, false);
  c.stroke();
}
function star(c, x, y, r, color = "#eac15b", rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2,
      d = i % 2 ? r * 0.43 : r;
    pts.push([Math.cos(a) * d, Math.sin(a) * d]);
  }
  poly(c, pts, color, 4);
  for (let i = 0; i < 5; i++)
    poly(
      c,
      [[0, 0], pts[i * 2], pts[i * 2 + 1]],
      i % 2 ? "#f4d888" : "#d9a94d",
      0,
    );
  c.restore();
}
function halo(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "#ffffff00");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function leaf(c, x, y, s, rot, color) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  paper(c, color, 5);
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(-s * 0.7, -s * 0.35, -s * 0.4, -s * 0.85, 0, -s);
  c.bezierCurveTo(s * 0.55, -s * 0.65, s * 0.4, -s * 0.12, 0, 0);
  c.fill();
  clearShadow(c);
  line(
    c,
    [
      [0, 0],
      [0, -s * 0.85],
    ],
    "#e5dfb333",
    1,
  );
  c.restore();
}
function flower(c, x, y, s, t, col = "#dc6d62") {
  const sway = Math.sin(t * 0.9 + x) * 0.06;
  c.save();
  c.translate(x, y);
  c.rotate(sway);
  line(
    c,
    [
      [0, 0],
      [-s * 0.06, -s * 0.65],
      [0, -s],
    ],
    "#38564b",
    s * 0.035,
  );
  leaf(c, 0, -s * 0.4, s * 0.34, -0.9, "#547467");
  leaf(c, 0, -s * 0.6, s * 0.28, 0.85, "#73917e");
  c.translate(0, -s);
  for (let k = 0; k < 7; k++) {
    c.save();
    c.rotate((k * TAU) / 7);
    oval(c, 0, -s * 0.14, s * 0.115, s * 0.23, k % 2 ? col : "#eeb09a", 3);
    c.restore();
  }
  oval(c, 0, 0, s * 0.12, s * 0.12, "#eac46f", 3);
  c.restore();
}
function arch(c, x, y, w, h, color) {
  paper(c, color, 6);
  c.beginPath();
  c.moveTo(x, y + h);
  c.lineTo(x, y + w / 2);
  c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
  c.lineTo(x + w, y + h);
  c.closePath();
  c.fill();
  clearShadow(c);
}
function windowArch(c, x, y, w, h) {
  arch(c, x, y, w + 12, h + 8, "#eee3cc");
  arch(c, x + 6, y + 6, w, h, "#748e89");
  line(
    c,
    [
      [x + w / 2 + 6, y + 12],
      [x + w / 2 + 6, y + h],
    ],
    "#eee3cc",
    5,
  );
  line(
    c,
    [
      [x + 8, y + h * 0.53],
      [x + w + 3, y + h * 0.53],
    ],
    "#eee3cc",
    5,
  );
}
function shop(c, x, y, s, variant) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  rect(c, 0, -310, 240, 310, variant % 2 ? "#bc775e" : "#7e9989", 7);
  poly(
    c,
    [
      [-9, -310],
      [120, -362],
      [249, -310],
    ],
    "#eee2c9",
    6,
  );
  rect(c, -7, -316, 254, 13, "#d6c8ac", 2);
  for (let k = 0; k < 3; k++) windowArch(c, 22 + k * 73, -270, 47, 88);
  arch(c, 78, -148, 82, 148, "#e6d4b1");
  arch(c, 87, -139, 64, 139, "#2f4e49");
  rect(c, 117, -138, 4, 138, "#b7b39a", 0);
  oval(c, 137, -60, 3, 3, "#e2bf71", 0);
  for (let k = 0; k < 8; k++) {
    poly(
      c,
      [
        [-12 + k * 33, -163],
        [21 + k * 33, -163],
        [26 + k * 33, -125],
        [-18 + k * 33, -125],
      ],
      k % 2 ? "#f2e6d2" : "#b84e43",
      4,
    );
    oval(c, 3 + k * 33, -124, 18, 12, k % 2 ? "#f2e6d2" : "#b84e43", 2);
  }
  rect(c, -15, -48, 72, 48, "#b6b799", 5);
  for (let i = 0; i < 5; i++)
    flower(
      c,
      i * 14 - 4,
      -43,
      50 + (i % 2) * 16,
      0,
      ["#f0c58d", "#ca7969"][i % 2],
    );
  c.restore();
}
function bunting(c, t) {
  c.save();
  const y = 65;
  line(
    c,
    [
      [0, y],
      [220, y + 50],
      [500, y + 65],
      [810, y + 20],
      [1130, y + 70],
      [1600, y + 5],
    ],
    "#6f7960",
    2,
  );
  for (let i = 0; i < 22; i++) {
    let x = i * 78 + ((t * 12) % 78),
      yy = y + 40 + Math.sin(x / 250) * 24;
    poly(
      c,
      [
        [x, yy],
        [x + 37, yy + 2],
        [x + 18, yy + 48 + Math.sin(t + i) * 3],
      ],
      ["#c46955", "#e9c86a", "#728b7b", "#efb29a"][i % 4],
      3,
    );
  }
  c.restore();
}
function clouds(c, t, col = "#f9f0dd") {
  for (let i = 0; i < 7; i++) {
    let x = ((i * 310 - t * 11 + 2400) % 2200) - 300,
      y = 95 + (i % 3) * 75;
    c.save();
    c.translate(x, y);
    poly(
      c,
      [
        [-90, 16],
        [-78, -7],
        [-49, -14],
        [-34, -34],
        [-4, -30],
        [16, -52],
        [52, -42],
        [65, -17],
        [105, -8],
        [114, 14],
      ],
      col,
      8,
    );
    c.restore();
  }
}
function flowerWorld(c, t, travel) {
  fill(c, "#f0ddbf");
  c.fillRect(0, 0, W, H);
  halo(c, 1210, 180, 420, "#fff8dbaa");
  oval(c, 1240, 158, 86, 86, "#f3ca7b", 2);
  clouds(c, t);
  poly(
    c,
    [
      [0, 550],
      [0, 440],
      [250, 360],
      [470, 400],
      [680, 330],
      [1000, 423],
      [1250, 357],
      [1600, 430],
      [1600, 800],
    ],
    "#b2b69a",
    3,
  );
  for (let i = 0; i < 9; i++) {
    const x = ((i * 258 - travel * 0.22 + 2500) % 2300) - 280;
    arch(c, x, 300 + (i % 3) * 15, 180, 390, "#a1af96");
    arch(c, x + 24, 341 + (i % 3) * 15, 132, 360, "#ebd8b8");
  }
  for (let i = 0; i < 7; i++) {
    const x = ((i * 330 - travel * 0.58 + 2600) % 2400) - 350;
    c.save();
    c.translate(x + 110, 680);
    c.scale(1, 0.15 + 0.85 * smooth((1750 - x) / 260));
    c.translate(-x - 110, -680);
    shop(c, x, 680, 0.92, i);
    c.restore();
  }
  poly(
    c,
    [
      [0, 676],
      [410, 652],
      [910, 675],
      [1600, 643],
      [1600, 900],
      [0, 900],
    ],
    "#c1c5a1",
    3,
  );
  poly(
    c,
    [
      [-30, 758],
      [550, 698],
      [980, 704],
      [1630, 764],
      [1630, 925],
      [-30, 925],
    ],
    "#f7e8cc",
    4,
  );
  for (let k = 0; k < 15; k++) {
    let x = ((k * 145 - travel + 2400) % 2300) - 200;
    line(
      c,
      [
        [x, 816],
        [x + 74, 804],
      ],
      "#cabd9b",
      2,
    );
  }
  bunting(c, t);
  for (let i = 0; i < 8; i++) {
    let x = ((i * 270 - travel * 0.8 + 2400) % 2200) - 240;
    flower(
      c,
      x,
      740,
      90 + (i % 3) * 30,
      t,
      ["#d97a71", "#f6d6ac", "#b15d54"][i % 3],
    );
  }
  // Paper butterflies, drifting at different depths.
  for (let i = 0; i < 5; i++) {
    let x = 230 + i * 310 + Math.sin(t + i) * 45,
      y = 260 + Math.sin(t * 1.3 + i * 2) * 65;
    c.save();
    c.translate(x, y);
    c.rotate(Math.sin(t + i) * 0.25);
    let flap = 0.25 + 0.75 * Math.abs(Math.sin(t * 6 + i));
    oval(c, -12 * flap, 0, 14 * flap, 22, "#b65c51", 3);
    oval(c, 12 * flap, 0, 14 * flap, 22, "#edb76d", 3);
    c.restore();
  }
}
function tower(c, x, y, w, h, seed, near = false) {
  const r = random(seed);
  rect(c, x, y - h, w, h, near ? "#172a43" : "#35445d", 6);
  poly(
    c,
    [
      [x + w, y],
      [x + w, y - h],
      [x + w + 22, y - h - 16],
      [x + w + 22, y - 5],
    ],
    near ? "#0e1e33" : "#27354e",
    2,
  );
  rect(c, x + 10, y - h - 14, w - 20, 14, "#46566c", 3);
  line(
    c,
    [
      [x + w * 0.52, y - h - 10],
      [x + w * 0.52, y - h - 70],
    ],
    "#59708a",
    2,
  );
  for (let yy = y - h + 18; yy < y - 10; yy += 23)
    for (let xx = x + 9; xx < x + w - 10; xx += 16) {
      if (r() > 0.43) {
        const color = r() > 0.48 ? "#c48150" : "#86bec4";
        rect(c, xx, yy, 5 + r() * 4, 10, color, 0);
      }
    }
  if (near) {
    let xx = x + w * 0.7;
    rect(c, xx, y - h + 36, 18, h * 0.54, "#133345", 3);
    c.shadowColor = "#58e2e6";
    c.shadowBlur = 18;
    c.strokeStyle = "#82e9e0";
    c.lineWidth = 2;
    c.strokeRect(xx + 4, y - h + 43, 10, h * 0.5);
    clearShadow(c);
    for (let i = 0; i < 4; i++) {
      oval(c, xx + 9, y - h + 67 + i * 34, 3, 9, "#9ff3ec", 0);
    }
  }
}
function neonWorld(c, t, travel) {
  fill(c, "#101e35");
  c.fillRect(0, 0, W, H);
  halo(c, 1100, 330, 600, "#d574405c");
  oval(c, 1170, 245, 170, 170, "#e6a06c", 1);
  oval(c, 1170, 245, 152, 152, "#d79165", 0);
  for (let layer = 0; layer < 3; layer++)
    for (let i = 0; i < 18; i++) {
      const r = random(i * 25 + layer * 381);
      let w = 55 + r() * 75,
        h = 150 + r() * 320 + layer * 55,
        x = ((i * 140 - travel * (0.1 + layer * 0.18) + 3100) % 2700) - 300;
      tower(c, x, 660 + layer * 13, w, h, i + layer * 123, layer === 2);
    }
  // An elevated rail and floating paper vehicles.
  poly(
    c,
    [
      [0, 518],
      [1600, 439],
      [1600, 464],
      [0, 544],
    ],
    "#17253a",
    5,
  );
  line(
    c,
    [
      [0, 519],
      [1600, 440],
    ],
    "#73aeb8",
    2,
  );
  for (let i = 0; i < 6; i++)
    rect(c, i * 320 - ((travel * 0.22) % 320), 505, 11, 190, "#27374d", 3);
  for (let i = 0; i < 4; i++) {
    let x = ((t * (i % 2 ? 80 : -65) + i * 550 + 2300) % 2100) - 250,
      y = 240 + i * 79;
    c.save();
    c.translate(x, y);
    poly(
      c,
      [
        [-50, 0],
        [-21, -18],
        [23, -18],
        [48, 0],
        [24, 13],
        [-38, 13],
      ],
      "#687b88",
      4,
    );
    poly(
      c,
      [
        [-22, -13],
        [18, -13],
        [31, -2],
        [-33, -2],
      ],
      "#a9dae0",
      1,
    );
    line(
      c,
      [
        [-48, 8],
        [-150, 8],
      ],
      "#bd755338",
      3,
    );
    halo(c, 38, 9, 30, "#ffe9bd66");
    c.restore();
  }
  poly(
    c,
    [
      [0, 692],
      [1600, 677],
      [1600, 900],
      [0, 900],
    ],
    "#15273c",
    1,
  );
  for (let i = 0; i < 40; i++) {
    const r = random(i + 901);
    let x = ((r() * 2000 - travel * 0.8 + 2400) % 2000) - 180,
      y = 702 + r() * 190;
    const color = i % 3 ? "#90d4d1" : "#e7a073";
    c.globalAlpha = 0.15 + r() * 0.16;
    poly(
      c,
      [
        [x, y],
        [x + 35 + r() * 85, y],
        [x + 70, y + 4],
        [x - 20, y + 5],
      ],
      color,
      0,
    );
    c.globalAlpha = 1;
  }
  line(
    c,
    [
      [0, 805],
      [1600, 795],
    ],
    "#87939660",
    2,
  );
  // Two hanging lanterns give the dark skyline a tactile foreground.
  for (let i = 0; i < 3; i++) {
    let x = ((i * 710 - travel * 0.55 + 2800) % 2300) - 200,
      y = 155 + (i % 2) * 90;
    line(
      c,
      [
        [x, 0],
        [x, y],
      ],
      "#758382",
      2,
    );
    oval(c, x, y + 50, 47, 62, i % 2 ? "#d78961" : "#8fbec2", 7);
    for (let j = -2; j <= 2; j++)
      line(
        c,
        [
          [x + j * 13, y],
          [x + j * 18, y + 48],
          [x + j * 13, y + 105],
        ],
        "#2331474d",
        2,
      );
    rect(c, x - 20, y - 9, 40, 10, "#b9a781", 2);
    line(
      c,
      [
        [x, y + 113],
        [x, y + 146],
      ],
      "#d7a674",
      4,
    );
    halo(c, x, y + 45, 85, "#f0bd6430");
  }
}
function moonWorld(c, t, travel) {
  fill(c, "#8c98b5");
  c.fillRect(0, 0, W, H);
  halo(c, 1130, 220, 500, "#eee9d966");
  oval(c, 1165, 220, 143, 143, "#f4e8cd", 4);
  oval(c, 1215, 177, 134, 134, "#8f9bb7", 1);
  clouds(c, t, "#c3c7d7");
  for (let l = 0; l < 3; l++) {
    const y = 560 + l * 78,
      pts = [
        [0, 900],
        [0, y],
      ];
    for (let x = 0; x <= 1700; x += 80)
      pts.push([x, y + Math.sin(x / 170 + l * 3 + travel * 0.0006) * 65]);
    pts.push([1700, 900]);
    poly(c, pts, ["#7388a0", "#59778a", "#385a6b"][l], 7);
  }
  for (let i = 0; i < 12; i++) {
    let x = ((i * 180 - travel * 0.3 + 2600) % 2200) - 250;
    const y = 690,
      s = 150 + (i % 3) * 55;
    leaf(c, x, y, s, -0.3, "#698b89");
    leaf(c, x, y, s * 0.8, 0.4, "#829e98");
    line(
      c,
      [
        [x, y],
        [x - 15, y - s * 0.9],
      ],
      "#cad2b080",
      2,
    );
  }
  // A giant porcelain cup; impossible scale, cut from printed paper.
  c.save();
  c.translate(1180 - ((travel * 0.2) % 260), 678);
  c.rotate(-0.07);
  paper(c, "#e8dec8", 10);
  c.beginPath();
  c.ellipse(95, -91, 65, 62, 0, 0, TAU);
  c.ellipse(95, -91, 41, 39, 0, 0, TAU, true);
  c.fill("evenodd");
  clearShadow(c);
  poly(
    c,
    [
      [-116, -143],
      [116, -143],
      [93, -32],
      [63, 0],
      [-60, 0],
      [-92, -30],
    ],
    "#eae4d6",
    9,
  );
  oval(c, 0, -142, 117, 24, "#f3eee1", 4);
  oval(c, 0, -142, 103, 17, "#557d82", 2);
  for (let i = -2; i < 3; i++) star(c, i * 35, -70, 9, "#b69b65", i * 0.2);
  oval(c, 0, 8, 141, 17, "#d6d7ce", 6);
  c.restore();
  poly(
    c,
    [
      [-30, 790],
      [530, 708],
      [850, 716],
      [1630, 810],
      [1630, 900],
      [-30, 900],
    ],
    "#bdc6bf",
    8,
  );
  line(
    c,
    [
      [0, 803],
      [540, 725],
      [850, 733],
      [1600, 818],
    ],
    "#e9e6ce",
    3,
  );
  for (let i = 0; i < 12; i++) {
    let x = i * 149 + Math.sin(i) * 20,
      y = 55 + ((i * 79) % 240);
    line(
      c,
      [
        [x, 0],
        [x, y],
      ],
      "#dedbc277",
      1,
    );
    star(
      c,
      x + Math.sin(t * 0.8 + i) * 4,
      y + 20,
      14 + (i % 3) * 8,
      "#e9c66e",
      Math.sin(t + i) * 0.1,
    );
  }
  for (let i = 0; i < 26; i++) {
    let x = (i * 193.7 + Math.sin(t * 0.4 + i) * 24) % 1600,
      y = 160 + ((i * 81.7) % 460);
    halo(c, x, y, 9 + Math.sin(t * 2 + i) * 3, "#f4e7a888");
    oval(c, x, y, 1.8, 1.8, "#f4eccc", 0);
  }
}

export class PaperWorld {
  constructor(canvas, atlas) {
    this.canvas = canvas;
    this.c = canvas.getContext("2d", { alpha: false });
    this.atlas = atlas;
    this.custom = null;
    this.jump = 0;
    this.stars = [];
    this.collected = new Set();
    this.sparkles = [];
    this.onCollect = () => {};
  }
  setCharacter(image) {
    this.custom = image;
  }
  character(c, t, scene, travel) {
    const step = Math.floor(t * 12) / 12,
      phase = step * 9.5,
      bob = Math.abs(Math.sin(phase)) * 5;
    const jump = this.jump;
    const x = 615,
      y = 764 - bob - jump;
    oval(c, x + 7, 772, 90, 13, "#15243432", 0);
    oval(c, x + 202, 777, 59, 10, "#15243428", 0);
    c.save();
    c.translate(x, y);
    c.rotate(Math.sin(phase) * 0.012);
    const a = this.atlas;
    if (this.custom) {
      const im = this.custom,
        w = (420 * im.width) / im.height;
      c.drawImage(im, -w / 2, -420, w, 420);
    } else {
      // The two trousers are independent paper pieces. Torso overlaps their hinges.
      const scale = 0.455;
      c.scale(scale, scale);
      c.translate(-496, -1024);
      c.save();
      c.translate(447, 590);
      c.rotate(Math.sin(phase) * 0.035);
      c.translate(-447, -590);
      path(c, [
        [425, 536],
        [500, 536],
        [492, 642],
        [480, 736],
        [467, 851],
        [452, 957],
        [453, 1024],
        [307, 1024],
        [307, 947],
        [350, 775],
        [376, 661],
        [407, 570],
      ]);
      c.clip();
      c.drawImage(a, 0, 0);
      c.restore();
      c.save();
      c.translate(547, 590);
      c.rotate(-Math.sin(phase) * 0.035);
      c.translate(-547, -590);
      path(c, [
        [500, 536],
        [587, 536],
        [606, 825],
        [631, 1024],
        [469, 1024],
        [464, 957],
        [473, 844],
        [480, 732],
        [486, 639],
      ]);
      c.clip();
      c.drawImage(a, 0, 0);
      c.restore();
      c.drawImage(a, 303, 12, 386, 668, 303, 12, 386, 668);
    }
    c.restore();
    c.save();
    c.translate(x + 209, y + 5 - Math.max(0, Math.sin(phase + 0.8)) * 13);
    c.rotate(Math.sin(phase + 0.8) * 0.035);
    c.drawImage(a, 920, 497, 390, 468, -82, -187, 164, 197);
    c.restore();
    if (scene === 1) {
      c.save();
      c.globalCompositeOperation = "screen";
      halo(c, x + 45, 690, 140, "#70e9ec19");
      halo(c, x + 210, 720, 90, "#ed8d5e29");
      c.restore();
    }
  }
  foreground(c, scene, t, travel) {
    if (scene === 0) {
      for (let i = 0; i < 7; i++) {
        let x = ((i * 340 - travel * 1.3 + 2900) % 2600) - 330;
        flower(
          c,
          x,
          1000,
          240 + (i % 2) * 65,
          t,
          ["#be5f55", "#edb586", "#cc7e70"][i % 3],
        );
      }
    }
    if (scene === 1) {
      for (let i = 0; i < 130; i++) {
        let x = ((i * 81.71 + t * 130) % 1800) - 100,
          y = ((i * 137.13 + t * 650) % 1100) - 100;
        c.globalAlpha = 0.1 + (i % 3) * 0.065;
        line(
          c,
          [
            [x, y],
            [x - 9, y + 43],
          ],
          "#c6e5e5",
          1.2,
        );
      }
      c.globalAlpha = 1;
      for (let i = 0; i < 3; i++) {
        let x = ((i * 820 - travel * 1.2 + 3000) % 2500) - 300;
        rect(c, x, 0, 19, 900, "#182637", 8);
        line(
          c,
          [
            [x + 19, 0],
            [x + 19, 900],
          ],
          "#96e6d955",
          2,
        );
      }
      const g = c.createLinearGradient(0, 800, 0, 900);
      g.addColorStop(0, "#263d5000");
      g.addColorStop(1, "#a9b8b82b");
      c.fillStyle = g;
      c.fillRect(0, 800, W, 100);
    }
    if (scene === 2) {
      for (let i = 0; i < 9; i++) {
        let x = ((i * 260 - travel * 1.1 + 2900) % 2400) - 280;
        leaf(
          c,
          x,
          1020,
          270 + (i % 2) * 85,
          -0.3 + Math.sin(t * 0.6 + i) * 0.05,
          "#263e50",
        );
        leaf(c, x + 10, 1020, 200 + (i % 3) * 50, 0.65, "#466c73");
      }
    }
  }
  render(seconds, { travelOffset = 0, collectibles = false } = {}) {
    const { t, scene, local, travel: base } = timeline(seconds);
    const travel = base + travelOffset,
      c = this.c;
    c.setTransform(this.canvas.width / W, 0, 0, this.canvas.height / H, 0, 0);
    c.clearRect(0, 0, W, H);
    // Smooth camera with tactile 12fps paper actors, deliberately separate motion clocks.
    const zoom = 1.04 + 0.13 * (1 - smooth(local / 4.6));
    c.save();
    c.translate(W / 2, H * 0.54);
    c.scale(zoom, zoom);
    c.translate(-W / 2, -H * 0.54);
    [flowerWorld, neonWorld, moonWorld][scene](c, t, travel);
    this.character(c, t, scene, travel);
    this.stars = [];
    if (collectibles)
      for (let i = 0; i < 4; i++) {
        let x = ((i * 550 - travel + 2900) % 2100) - 250,
          y = 470 + Math.sin(t + i) * 20,
          id = `${scene}:${i}`;
        if (this.collected.has(id)) continue;
        if (Math.abs(x - 615) < 60 && this.jump > 40) {
          this.collected.add(id);
          this.sparkles.push({ x, y, born: seconds });
          this.onCollect();
          continue;
        }
        this.stars.push({ x, y });
        halo(c, x, y, 45, "#efd48044");
        star(c, x, y, 21, "#eac35d", t * 0.5);
      }
    this.sparkles = this.sparkles.filter((s) => seconds - s.born < 0.8);
    for (const s of this.sparkles) {
      const age = seconds - s.born;
      c.globalAlpha = 1 - age / 0.8;
      for (let k = 0; k < 8; k++)
        star(
          c,
          s.x + Math.cos((k * TAU) / 8) * age * 130,
          s.y + Math.sin((k * TAU) / 8) * age * 130,
          8 * (1 - age),
          "#f5db8a",
          k,
        );
      c.globalAlpha = 1;
    }
    this.foreground(c, scene, t, travel);
    c.restore();
    // Real paper wipe: a folded strip crosses the lens, never a text title card.
    const edge = local;
    if ((edge > 4.72 && scene < 2) || (edge < 0.28 && t >= 5)) {
      const p =
          edge > 4.72 ? smooth((edge - 4.72) / 0.28) : 1 + smooth(edge / 0.28),
        x = -1700 + p * 1700;
      c.save();
      poly(
        c,
        [
          [x, -20],
          [x + 1730, -20],
          [x + 1670, 920],
          [x - 60, 920],
        ],
        "#e8dcc4",
        17,
      );
      poly(
        c,
        [
          [x + 1700, -20],
          [x + 1730, -20],
          [x + 1670, 920],
          [x + 1640, 920],
        ],
        "#c4b79c",
        4,
      );
      c.restore();
    }
    paperGrain(c);
    // Subtle film vignette; no typography, titles, or UI enter this canvas.
    const v = c.createRadialGradient(W / 2, H / 2, 350, W / 2, H / 2, 1000);
    v.addColorStop(0, "#10101a00");
    v.addColorStop(1, "#10101a33");
    c.fillStyle = v;
    c.fillRect(0, 0, W, H);
  }
}
