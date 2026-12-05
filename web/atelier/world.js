/**
 * First-landscape visual prototype — generated photographic paper plates,
 * independent foreground and a two-frame photographic runner. Not a 3D mesh world.
 * Camera is locked. No scrolling background or full-screen transitions.
 * Papercraft direction: miniature scale, layered card, botanical detail, side light.
 */
export const W = 1920,
  H = 1080;
export const poseAt = (t) => Math.floor(t * 7) % 2;
export function runnerAt(t) {
  const stepped = Math.floor(t * 14) / 14;
  const x = ((stepped * 119 + 430) % (W + 380)) - 190;
  return { x, y: 1050 - 0.075 * x, pose: poseAt(t) };
}
const TAU = Math.PI * 2;
function glow(c, x, y, r, strength) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,202,112,${strength})`);
  g.addColorStop(1, "rgba(255,202,112,0)");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function wing(c, x, y, size, angle, flap, color) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(flap, 1);
  c.shadowColor = "#593d3426";
  c.shadowBlur = 3;
  c.shadowOffsetY = 2;
  c.fillStyle = color;
  c.strokeStyle = "#9b7661";
  c.lineWidth = 0.65;
  for (const direction of [-1, 1]) {
    c.save();
    c.scale(direction, 1);
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(
      -size * 0.1,
      -size * 1.2,
      size * 1.1,
      -size * 1.1,
      size * 0.8,
      -size * 0.1,
    );
    c.bezierCurveTo(size * 1.2, size * 0.8, size * 0.3, size * 0.8, 0, 0);
    c.fill();
    c.stroke();
    c.shadowBlur = 0;
    c.strokeStyle = "#be9e7f";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(size * 0.65, -size * 0.5);
    c.moveTo(0, 0);
    c.lineTo(size * 0.6, size * 0.35);
    c.stroke();
    c.restore();
  }
  c.restore();
}
export class AtelierWorld {
  constructor(canvas, images) {
    this.canvas = canvas;
    this.c = canvas.getContext("2d", { alpha: false });
    this.images = images;
    this.showCharacter = true;
    this.bursts = [];
    // Follow the actual foreground silhouette so the deliberately cropped sprite
    // stays behind the planting, even through gaps at either side of the path.
    const mask = document.createElement("canvas");
    mask.width = 480;
    mask.height = 270;
    const m = mask.getContext("2d", { willReadFrequently: true });
    m.drawImage(images.foreground, 0, 0, 480, 270);
    const a = m.getImageData(0, 0, 480, 270).data;
    this.plantEdge = Array.from({ length: 480 }, (_, x) => {
      for (let y = 170; y < 270; y++)
        if (a[(y * 480 + x) * 4 + 3] > 180) return y * 4;
      return H + 12;
    });
  }
  runnerY(x) {
    let total = 0,
      count = 0;
    for (let dx = -20; dx <= 20; dx += 4) {
      const col = Math.round((x + dx) / 4);
      if (col >= 0 && col < 480) {
        total += this.plantEdge[col];
        count++;
      }
    }
    return (count ? total / count : H + 12) + 48;
  }
  scatter(x, y, t) {
    this.bursts.push({ x, y, t });
  }
  render(t) {
    const c = this.c;
    c.setTransform(this.canvas.width / W, 0, 0, this.canvas.height / H, 0, 0);
    c.clearRect(0, 0, W, H);
    c.drawImage(this.images.garden, 0, 0, W, H);
    // Small changing practical lights, kept inside the existing lanterns.
    c.save();
    c.globalCompositeOperation = "screen";
    for (const [x, y, r, i] of [
      [263, 554, 46, 0],
      [1188, 402, 58, 1],
      [1285, 439, 35, 2],
      [124, 711, 27, 3],
    ])
      glow(c, x, y, r, 0.025 + 0.015 * Math.sin(t * 0.8 + i));
    c.restore();
    // Independently animated paper butterflies; their folded wings alternate rigid poses.
    for (let i = 0; i < 4; i++) {
      const x = 360 + i * 390 + Math.sin(t * 0.38 + i * 1.7) * 110,
        y = 485 + Math.sin(t * 0.52 + i * 2) * 105;
      const flap =
        0.13 + 0.87 * Math.abs(Math.sin((Math.floor(t * 12) / 12) * 11 + i));
      wing(
        c,
        x,
        y,
        9 + (i % 2) * 3,
        Math.sin(t * 0.6 + i) * 0.35,
        flap,
        i % 2 ? "#f4dbb3" : "#dbb29f",
      );
    }
    if (this.showCharacter) {
      const p = runnerAt(t),
        height = 155,
        width = (height * 680) / 887;
      c.save();
      c.translate(p.x, this.runnerY(p.x) + (p.pose ? 1 : -1));
      c.shadowColor = "#633a2544";
      c.shadowBlur = 5;
      c.shadowOffsetX = 4;
      c.shadowOffsetY = 3;
      c.drawImage(
        this.images.runner,
        p.pose ? 1007 : 120,
        0,
        680,
        887,
        -width * 0.62,
        -height,
        width,
        height,
      );
      c.restore();
    }
    // Reconstructed clean background means these flowers are independent layers,
    // without an immobile duplicate underneath them. Each section hinges in a breeze.
    const fg = this.images.foreground;
    for (const [left, right, phase] of [
      [0, 0.29, 0],
      [0.29, 0.68, 1.5],
      [0.68, 1, 2.7],
    ]) {
      const sx = left * fg.width,
        sw = (right - left) * fg.width,
        dx = left * W,
        dw = (right - left) * W;
      const pivot = dx + dw * 0.5;
      c.save();
      c.translate(pivot, H);
      c.rotate(Math.sin(t * 0.65 + phase) * 0.0025);
      c.translate(-pivot, -H);
      c.drawImage(fg, sx, 0, sw, fg.height, dx - 2, 0, dw + 4, H + 2);
      c.restore();
    }
    // A few falling petals carry the breeze through the scene; no glitter overlay.
    for (let i = 0; i < 10; i++) {
      const life = (t * 0.055 + i * 0.103) % 1,
        x = 180 + i * 171 + Math.sin(life * 5 + i) * 28,
        y = 190 + life * 760;
      c.save();
      c.translate(x, y);
      c.rotate(life * 3 + i);
      c.scale(0.3 + 0.7 * Math.abs(Math.sin(life * 5 + i)), 1);
      c.globalAlpha = 0.65;
      c.fillStyle = i % 3 ? "#d59b93" : "#e8caad";
      c.beginPath();
      c.ellipse(0, 0, 3.1 + (i % 2), 6 + (i % 3), 0, 0, TAU);
      c.fill();
      c.restore();
    }
    this.bursts = this.bursts.filter((b) => t - b.t < 2);
    for (const b of this.bursts) {
      const age = t - b.t;
      for (let i = 0; i < 7; i++) {
        const a = (i * TAU) / 7;
        c.save();
        c.globalAlpha = Math.max(0, 1 - age / 2);
        c.translate(
          b.x + Math.cos(a) * age * 45,
          b.y + Math.sin(a) * age * 25 + age * age * 18,
        );
        c.rotate(a + age);
        c.fillStyle = "#d8a59c";
        c.beginPath();
        c.ellipse(0, 0, 3, 6, 0, 0, TAU);
        c.fill();
        c.restore();
      }
    }
  }
}
