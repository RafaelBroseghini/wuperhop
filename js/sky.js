import { ALTITUDE_ZONES } from "./questions.js";

export function seededRand(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const { sin, cos, round, sqrt, abs, PI } = Math;
const tau = PI * 2;
const wrap = (v, n = 1) => ((v % n) + n) % n;
const rand = seededRand(1729);
const dust = Array.from({ length: 1700 }, () => [rand(), rand(), rand(), rand()]);
export const SCREENS_PER_CLIMB = 8;

export function glow(g, x, y, r, color, intensity = 1) {
  const light = g.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, color + "00");
  g.save();
  g.globalAlpha *= intensity;
  g.fillStyle = light;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.restore();
}

function oval(g, x, y, rx, ry, color) {
  g.fillStyle = color;
  for (let dy = -ry; dy <= ry; dy++) {
    const half = Math.floor(rx * sqrt(1 - (dy / ry) ** 2));
    g.fillRect(x - half, y + dy, half * 2 + 1, 1);
  }
}

function spark(g, x, y, size, color) {
  g.fillStyle = color;
  for (let i = -size; i <= size; i++) {
    const half = Math.floor(size * 0.58 * (1 - abs(i / size)) ** 4);
    g.fillRect(x - half, y + i, half * 2 + 1, 1);
  }
  g.fillStyle = "#fffce4";
  g.fillRect(x, y, 1, 1);
}

export function drawSkyTouch(g, touch, progress, still) {
  const { width, height } = g.canvas;
  const x = round(touch.x * width), y = round(touch.y * height);
  g.save();
  g.globalAlpha = Math.min(1, (1 - progress) * 3);
  if (touch.lantern && !still) {
    const dx = round(9 * sin(progress * 7) * progress);
    const dy = round(height * (0.26 * progress + 0.36 * progress ** 2));
    g.translate(x + dx, y - dy);
    glow(g, 0, 0, 23, "#ffa441", 0.85);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? "#ffbb59" : "#fff5a2";
      g.fillRect(round(3 * sin(i + progress * 12)), 7 + round(wrap(i / 6 + progress * 2) * 19), 1, 1);
    }
    g.fillStyle = "#b63441";
    g.fillRect(-4, -5, 9, 11);
    g.fillStyle = "#ff8841";
    g.fillRect(-3, -6, 7, 11);
    g.fillStyle = "#ffcf58";
    g.fillRect(-2, -5, 5, 9);
    spark(g, 0, 0, 3, "#fff6c1");
    g.fillStyle = "#63243a";
    g.fillRect(-2, 5, 5, 1);
    g.fillStyle = "#fff4ab";
    g.fillRect(0, 6, 1, 2);
  } else {
    const tint = touch.onName ? "#ffce66" : "#a3edff";
    const reach = touch.onName ? 48 : 32;
    const radius = still ? 10 : reach * (1 - (1 - progress) ** 2);
    glow(g, x, y, touch.onName ? 25 : 14, tint, 0.85);
    spark(g, x, y, Math.max(1, round((touch.onName ? 11 : 6) * (1 - progress))), tint);
    for (let i = 0; i < 32; i++) {
      const a = i * tau / 32;
      const px = x + round(radius * cos(a)), py = y + round(radius * sin(a));
      if (i % 4 === 0) spark(g, px, py, i % 8 ? 1 : 2, tint);
      else {
        g.fillStyle = tint;
        g.fillRect(px, py, 1, 1);
      }
    }
  }
  g.restore();
}

// One long strip, with the palette of each stop at its actual altitude.
// The gradient, landmarks and particles all use the same camera distance.
function drawBackdrop(g, index, distance, level, t) {
  const { width: w, height: h } = g.canvas;
  const low = ALTITUDE_ZONES[index].sky;
  const high = ALTITUDE_ZONES[index + 1]?.sky ?? low;
  const span = SCREENS_PER_CLIMB;
  const sky = g.createLinearGradient(0, (distance - span) * h, 0, (distance + 0.9) * h);
  const stop = (y, color) => sky.addColorStop(y / (span + 0.9), color);
  high.forEach((color, i) => stop(i * 0.225, color));
  stop(1.8, high[2]);
  stop(3.2, high[0]);
  stop(4.9, low[1]);
  stop(6.4, low[2]);
  low.forEach((color, i) => stop(span + i * 0.225, color));
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);

  const space = Math.min(1, Math.max(0, level - 5));
  const count = Math.min(dust.length, w * h * (0.0026 + space * 0.003));
  for (let i = 0; i < count; i++) {
    const [u, v, depth, phase] = dust[i];
    const x = round(u * w);
    const y = round(wrap(v + level * span * (0.16 + depth ** 4 * 0.8)) * h);
    const pulse = 0.65 + 0.35 * sin(t * (1 + depth * 2) + phase * tau);
    g.globalAlpha = pulse * (0.35 + 0.65 * depth);
    const tint = ["#ffe3aa", "#ffffff", "#b3dfff", "#ffc2df"][i % 4];
    if (depth > 0.92) {
      glow(g, x, y, 6, tint, 0.32);
      spark(g, x, y, round(1 + pulse * 2), tint);
    } else {
      g.fillStyle = tint;
      g.fillRect(x, y, 1, 1);
    }
  }
  g.globalAlpha = 1;

}

export function drawSky(g, incoming, level, t) {
  const { width: w, height: h } = g.canvas;
  const current = Math.floor(level);
  const distance = (level - current) * SCREENS_PER_CLIMB;
  const remaining = SCREENS_PER_CLIMB - distance;
  drawBackdrop(g, current, distance, level, t);
  if (distance < 1.5) {
    g.save();
    g.translate(0, round(distance * h));
    scenes[current](g, w, h, t);
    g.restore();
  }
  if (!distance) return;

  // Feather the underside of the approaching landscape as it passes overhead.
  if (remaining < 1) {
    const edge = round(h * (1 - remaining));
    incoming.clearRect(0, 0, w, h);
    incoming.save();
    incoming.translate(0, edge - h);
    scenes[current + 1](incoming, w, h, t);
    incoming.restore();
    if (edge > 0 && edge < h) {
      const mask = incoming.createLinearGradient(0, edge - Math.min(h / 3, h - edge), 0, edge);
      mask.addColorStop(0, "#fff");
      mask.addColorStop(1, "#ffffff00");
      incoming.save();
      incoming.globalCompositeOperation = "destination-in";
      incoming.fillStyle = mask;
      incoming.fillRect(0, 0, w, h);
      incoming.restore();
    }
    if (edge > 0) g.drawImage(incoming.canvas, 0, 0, w, edge, 0, 0, w, edge);
  }
  drawPassage(g, current, distance, t);
}

function drawPassage(g, current, distance, t) {
  const { width: w, height: h } = g.canvas;
  const space = current >= 5;
  const colors = [
    ["#ffc6ae", "#945388"], ["#ffebae", "#ec8491"], ["#fff0cc", "#c893c3"],
    ["#c7edff", "#6972ba"], ["#90fae0", "#416eb0"]
  ];
  // Larger landmarks pass more slowly than the close-up cloud and dust layers.
  for (let i = 0; i < 5; i++) {
    const [u, v] = dust[current * 5 + i];
    const x = round((i % 2 ? 0.74 + u * 0.16 : 0.1 + u * 0.16) * w);
    const y = round(h * (0.5 + (distance - 1.6 - i * 1.2) * 0.72));
    if (y < -64 || y > h + 64) continue;
    if (space) {
      const palette = i % 2 ? ["#fff2b4", "#ffbc74", "#ff8c64", "#d74572", "#842e74"]
        : ["#efffff", "#a7dfff", "#8888ff", "#6349c2", "#432260"];
      planet(g, x, y, round(7 + v * 12), palette, t);
    } else if (current < 2) {
      for (let n = -2; n <= 2; n++) {
        const lx = x + n * 9, ly = y + round(17 * sin(n * 4 + i + t * 0.4));
        glow(g, lx, ly, 12, "#ff972d", 0.7);
        g.fillStyle = "#ff8d36";
        g.fillRect(lx - 2, ly - 3, 5, 7);
        g.fillStyle = "#fff6ac";
        g.fillRect(lx - 1, ly - 1, 3, 4);
      }
    } else {
      glow(g, x, y, 58, current === 4 ? "#33ffbd" : "#85e5ff", 0.48);
      for (let j = 0; j < 8; j++) {
        const [a, b] = dust[i * 8 + j];
        spark(g, x + round(a * 45 - 22), y + round(b * 52 - 26), 4, "#bcffff");
      }
    }
  }

  // Each object has a fixed altitude along the route. Close ones cover up to
  // three times the camera distance and rush past the edges of the frame.
  const count = Math.ceil(110 * Math.max(1, w / 320));
  for (let i = 0; i < count; i++) {
    const [u, v, d] = dust[(current * 110 + i) % dust.length];
    const altitude = 0.7 + (i + v) / count * (SCREENS_PER_CLIMB - 1.4);
    const y = round(h * (0.5 + (distance - altitude) * (1 + d * 2)));
    if (y < -32 || y > h + 32) continue;
    const x = round(w * (i % 2 ? 0.63 + u * 0.42 : 0.37 - u * 0.42) + sin(t + i) * 4);
    if (space) {
      const tint = i % 2 ? "#ffcf78" : "#94eaff";
      glow(g, x, y, 18, tint, 0.45);
      spark(g, x, y, round(3 + 4 * d), tint);
      for (let j = 0; j < 9; j++) {
        const [a, b] = dust[i * 9 + j];
        g.fillStyle = tint;
        g.fillRect(x + round((a - 0.5) * 25), y + round((b - 0.5) * 38), 1, 2);
      }
    } else {
      const [rim, shade] = colors[current];
      const r = round(3 + d * 12);
      g.globalAlpha = 0.45 + d * 0.4;
      for (const [dy, color] of [[0, rim], [2, shade]]) {
        oval(g, x, y + dy, r, r, color);
        oval(g, x - r, y + dy + 3, r, round(r * 0.65), color);
        oval(g, x + r, y + dy + 2, r, round(r * 0.75), color);
        oval(g, x, y + dy + 6, 3 * r, round(r * 0.35), color);
      }
      g.globalAlpha = 1;
    }
  }
}

function moon(g, x, y, r) {
  glow(g, x, y, r * 4, "#ffbc99", 0.32);
  glow(g, x, y, r * 1.6, "#ffe8af", 0.38);
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d = dx ** 2 + dy ** 2;
      if (d > r * r || (dx - r * 0.42) ** 2 + (dy + r * 0.26) ** 2 < (r * 0.88) ** 2) continue;
      g.fillStyle = d > (r - 1) ** 2 ? "#ffd492" : "#fff5c9";
      g.fillRect(x + dx, y + dy, 1, 1);
    }
  }
}

// Long streamers of cirrus with small, broken-off highlights.
function wisps(g, w, h, t, color, speed) {
  g.fillStyle = color;
  for (let i = 0; i < 32; i++) {
    const [u, v, d] = dust[i];
    const x = round(wrap(u * (w + 100) + t * speed * (1 + d), w + 100)) - 90;
    const y = round((0.32 + v * 0.47) * h);
    g.globalAlpha = 0.06 + d * 0.18;
    g.fillRect(x, y, round(12 + d * 60), 1);
    g.fillRect(x + 8, y - 1, round(22 * d), 1);
    g.fillRect(x + 18, y + 2, round(40 * d), 1);
  }
  g.globalAlpha = 1;
}

function villageSky(g, w, h, t) {
  moon(g, round(w * 0.13), round(h * (w > h ? 0.375 : 0.33)), 11);
  wisps(g, w, h, t, "#ffd2ac", 1.5);
}

function lanterns(g, w, h, t) {
  wisps(g, w, h, t, "#ffae80", 2);
  for (let i = 0; i < w / 5; i++) {
    const [u, v, d] = dust[i + 30];
    const x = round(wrap(u + t * 0.004) * (w + 12) - 6 + sin(t + i) * 3);
    const y = round(wrap(v - t * (0.015 + d * 0.023)) * (h + 20)) - 10;
    const clearance = Math.max(abs(x - w / 2) / 26, abs(y - h * 0.38) / (h * 0.2));
    g.globalAlpha = Math.min(1, Math.max(0, clearance - 0.65) * 2, Math.max(0, y / h * 9 - 0.5));
    const r = 1 + round(d ** 3 * 4);
    glow(g, x, y, 6 * r, "#ff8637", 0.58 + sin(t * 4 + i) * 0.1);
    g.fillStyle = "#e94b35";
    g.fillRect(x - r, y - r, 2 * r + 1, 2 * r + 2);
    g.fillStyle = "#ff9937";
    g.fillRect(x - r + 1, y - r - 1, 2 * r - 1, 2 * r + 4);
    g.fillStyle = "#ffe56c";
    g.fillRect(x - r + 1, y - 1, 2 * r - 1, r + 2);
    g.fillStyle = "#fffbd6";
    g.fillRect(x, y - r + 1, 1, r * 2);
    g.fillRect(x - r + 1, y + r + 2, r * 2 - 1, 1);
  }
  g.globalAlpha = 1;
}

function cloudSea(g, w, h, t) {
  const sunX = round(w * 0.76), sunY = round(h * 0.34);
  glow(g, sunX, sunY, 70, "#ffbd54", 0.85);
  glow(g, sunX, sunY, 32, "#ffef95");
  oval(g, sunX, sunY, 15, 15, "#fffad1");
  wisps(g, w, h, t, "#fff5bc", 4);
  const layers = [
    ["#fff3bb", "#ffd091", "#ffa272"],
    ["#ffe5aa", "#ffab80", "#e57989"],
    ["#ffca97", "#e87e87", "#a85284"],
    ["#ffb18f", "#bb5982", "#653e7f"]
  ];
  layers.forEach(([lit, mid, shade], layer) => {
    const unit = 8 + layer * 4;
    const base = round(h * (0.54 + layer * 0.119));
    const offset = t * (layer + 1) * 2;
    // Sample the upper envelope of overlapping domes to avoid seams.
    for (let x = 0; x < w; x++) {
      const pos = (x - offset) / unit;
      let top = 0;
      for (let j = Math.floor(pos) - 1; j <= Math.ceil(pos) + 1; j++) {
        const [a, b] = dust[wrap(j + layer * 20, dust.length)];
        top = Math.max(top, b * 0.78 + sqrt(Math.max(0, (0.52 + a * 0.7) ** 2 - (pos - j) ** 2)));
      }
      const y = base - round(unit * top + sin(pos * 0.67) * 4);
      g.fillStyle = shade;
      g.fillRect(x, y, 1, h - y);
      g.fillStyle = mid;
      g.fillRect(x, y, 1, round(unit * 0.65 + 3 * sin(pos * 2)));
      g.fillStyle = lit;
      g.fillRect(x, y, 1, round(2 + sin(pos * 3)));
    }
  });
  for (let i = 0; i < 7; i++) {
    const x = round(wrap(t * 9 - i * 10, w + 20)) - 10;
    const y = round(h * 0.28 + sin(t * 1.5 + i) * 3 + (i % 3) * 5);
    const wing = round(sin(t * 5 + i));
    g.fillStyle = "#743866";
    g.fillRect(x, y, 1, 1);
    g.fillRect(x - 2, y + wing, 2, 1);
    g.fillRect(x + 1, y + wing, 2, 1);
  }
}

function jetstream(g, w, h, t) {
  wisps(g, w, h, t, "#b7faff", 36);
  for (let i = 0; i < 7; i++) {
    const x = round(wrap(dust[i][0] * w + t * (28 + i * 3), w + 120)) - 40;
    const y = round(h * (0.2 + 0.09 * i) + 7 * sin(t + i));
    g.fillStyle = "#eaffff";
    for (let j = 0; j < 105; j++) {
      const angle = j * 0.073;
      const r = 11 - j * 0.1;
      g.globalAlpha = 0.6 * (j / 105);
      g.fillRect(x + round(Math.min(65, j) + r * sin(angle + 1.54)), y + round(r * cos(angle + 1.54)), 1, 1);
    }
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 20; i++) {
    const [u, v, d] = dust[i + 50];
    const x = round(wrap(u * w + t * (10 + 12 * d), w + 20)) - 10;
    const y = round((v * 0.86 + 0.08) * h + 6 * sin(t + i));
    const size = 3 + round(d * 5);
    glow(g, x, y, size * 2, "#8dffff", 0.35);
    for (let j = -size; j <= size; j++) {
      const half = round((size - abs(j)) * (0.35 + 0.24 * sin(i + t * 2)));
      g.fillStyle = "#d0ffff";
      g.fillRect(x - half, y + j, half + 1, 1);
      g.fillStyle = j < 0 ? "#7ee6ff" : "#5099ee";
      g.fillRect(x + 1, y + j, half, 1);
    }
    spark(g, x, y - size + 1, 2, "#ffffff");
  }
}

function stratosphere(g, w, h, t) {
  moon(g, round(w * 0.82), round(h * 0.25), 14);
  wisps(g, w, h, t, "#ffabad", 9);
  const horizon = x => round(h * 0.595 + Math.min(w * 0.28, h * 0.46) * (x / w - 0.5) ** 2);
  const twilight = g.createLinearGradient(0, h * 0.57, 0, h * 0.85);
  twilight.addColorStop(0, "#be5289");
  twilight.addColorStop(0.4, "#3c2967");
  twilight.addColorStop(1, "#110f35");
  for (let x = 0; x < w; x++) {
    const y = horizon(x);
    g.fillStyle = "#ff739288";
    g.fillRect(x, y - 10, 1, 6);
    g.fillStyle = "#ffa784";
    g.fillRect(x, y - 5, 1, 6);
    g.fillStyle = "#fff5bd";
    g.fillRect(x, y, 1, 2);
    g.fillStyle = "#97659c";
    g.fillRect(x, y + 2, 1, 4);
    g.fillStyle = twilight;
    g.fillRect(x, y + 6, 1, h - y);
  }
  // Strings of city lights below the last band of sunset.
  for (let i = 0; i < w * 1.8; i++) {
    const [u, v, d] = dust[i % dust.length];
    const x = round(wrap(u * w + t * 1.2, w));
    const y = horizon(x) + 12 + round(v * 7 + 11 * (1 + cos(u * 31) * sin(u * 15)) + d ** 6 * 32);
    g.globalAlpha = 0.32 + d * 0.5;
    g.fillStyle = i % 4 ? "#f19668" : "#fff2b1";
    g.fillRect(x, y, 1, 1);
  }
  g.globalAlpha = 1;
  glow(g, round(w * 0.25), horizon(w * 0.25), 33, "#ff9e51", 0.84);
  spark(g, round(w * 0.25), horizon(w * 0.25), 6, "#fff4b9");
  // A high-flying jet leaves a double contrail.
  const x = round(wrap(t * 18 + w * 0.18, w + 105)) - 12;
  const y = round(h * (0.3 - x / w * 0.14));
  for (let j = 1; j < 90; j++) {
    g.globalAlpha = (1 - j / 90) * 0.8;
    g.fillStyle = "#ffc5dd";
    const trail = round(j * h / w * 0.14);
    g.fillRect(x - j, y + trail, 1, 1);
    g.fillRect(x - j, y + trail + 3, 1, 1);
  }
  g.globalAlpha = 1;
  g.fillStyle = "#ffd7e5";
  g.fillRect(x, y, 14, 2);
  g.fillRect(x + 10, y - 1, 6, 2);
  for (let j = 0; j < 6; j++) {
    g.fillRect(x + 7 - j, y - j, 3, 1);
    g.fillRect(x + 7 - j, y + j, 3, 1);
  }
  g.fillStyle = "#ff614d";
  g.fillRect(x, y - 2, 2, 3);
  spark(g, x + 15, y - 1, 2, "#fff7c9");
}

function aurora(g, w, h, t) {
  for (let i = 0; i < 3; i++) {
    const color = ["#ce70ff", "#36ffc9", "#76fff1"][i];
    const curtain = g.createLinearGradient(0, 0, 0, 1);
    curtain.addColorStop(0, color + "00");
    curtain.addColorStop(0.6, color + "66");
    curtain.addColorStop(0.94, color);
    curtain.addColorStop(1, color + "00");
    g.fillStyle = curtain;
    for (let x = 0; x < w; x++) {
      const a = x / w * 8 + i * 1.7 + sin(t * 0.42) * 1.2;
      const y = round(h * (0.27 + i * 0.145 + 0.11 * sin(a) + 0.044 * cos(2 * a - t * 0.7)));
      const length = round(h * (0.29 + 0.09 * cos(a + t) + dust[x % dust.length][0] * 0.065));
      g.globalAlpha = (0.55 + 0.22 * sin(x * 0.12 + t) + 0.12 * cos(x * 0.73 - t)) * (1 - i * 0.12);
      g.save();
      g.translate(x, y - length);
      g.scale(1, length);
      g.fillRect(0, 0, 1, 1);
      g.restore();
    }
  }
  g.globalAlpha = 1;
}

function orbit(g, w, h, t) {
  const r = round(Math.max(w * 0.59, Math.min(w * 0.88, h * 1.1)));
  const cx = round(w * 0.57), cy = round(h * 0.56) + r;
  const night = g.createLinearGradient(0, h * 0.53, w * 0.8, h * 0.92);
  night.addColorStop(0, "#080d3800");
  night.addColorStop(1, "#080d38eb");
  for (let x = 0; x < w; x++) {
    const a = (x - cx) / r;
    const y = cy - round(r * sqrt(1 - a * a));
    if (y - 4 >= h) continue;
    g.fillStyle = "#447eff";
    g.fillRect(x, y - 4, 1, 5);
    g.fillStyle = "#b3ffff";
    g.fillRect(x, y - 2, 1, 3);
    let lastColor = null;
    let start = y;
    for (let j = y; j < h; j++) {
      const b = (cy - j) / r;
      const z = sqrt(Math.max(0, 1 - a * a - b * b));
      const u = Math.atan2(a, z) * 8 + t * 0.15;
      const v = Math.asin(b) * 18;
      const land = sin(u * 3 + v) + sin(v * 2 + cos(u * 2)) + sin(u + v * 0.8);
      const cloud = sin(u + 2 * v + t * 0.4) + sin(v * 4 + sin(u * 3)) + sin(v * 9 + u * 2);
      const color = z < 0.16 ? "#69cdff" : cloud > 1.25 ? "#abe0ff" :
        land > 0.75 ? "#3daeb2" : "#285ac3";
      if (color === lastColor) continue;
      if (lastColor) {
        g.fillStyle = lastColor;
        g.fillRect(x, start, 1, j - start);
      }
      start = j;
      lastColor = color;
    }
    if (lastColor) {
      g.fillStyle = lastColor;
      g.fillRect(x, start, 1, h - start);
    }
    g.fillStyle = night;
    g.fillRect(x, y - 4, 1, h - y + 4);
  }
  const x = round(w * 0.21 + sin(t * 0.38) * 10), y = round(h * (w < 200 ? 0.24 : 0.31) + cos(t) * 4);
  for (let i = -19; i <= 19; i++) {
    const dy = round(i * (0.38 + sin(t * 0.5) * 0.12));
    g.fillStyle = "#ffbd62";
    g.fillRect(x + i, y + dy - 4, 1, 9);
    g.fillStyle = abs(i) % 4 === 0 ? "#817ffc" : "#353d9c";
    g.fillRect(x + i, y + dy - 3, 1, 7);
  }
  g.fillStyle = "#abadde";
  g.fillRect(x - 5, y - 6, 11, 13);
  g.fillStyle = "#fff0cb";
  g.fillRect(x - 5, y - 6, 7, 9);
  g.fillRect(x, y - 13, 1, 7);
  if (sin(t * 5) > 0) spark(g, x, y - 13, 2, "#ff6a93");
}

function visitors(g, w, h, t) {
  for (let i = 0; i < 2; i++) {
    const x = round(w * (i ? 0.8 : 0.19) + sin(t * 0.7 + i) * w * 0.045);
    const y = round(h * (i ? 0.42 : 0.26) + 6 * cos(t * 1.4 + i));
    glow(g, x, y, 32, "#61ffdb", 0.36);
    for (let j = 0; j < 50; j++) {
      const r = 7 + round(j * 0.28);
      g.fillStyle = "#6bffdd";
      g.globalAlpha = (1 - j / 50) * (0.3 + 0.06 * sin(t * 5 - j * 0.4));
      g.fillRect(x - r, y + j, r * 2, 1);
    }
    g.globalAlpha = 1;
    oval(g, x, y - 4, 11, 12, "#9efffa");
    oval(g, x, y - 4, 10, 11, "#3064a2");
    oval(g, x, y - 7, 6, 5, "#95f884");
    g.fillStyle = "#171443";
    const blink = (t + i) % 3 < 0.15;
    for (const side of [-1, 1]) g.fillRect(x + side * 3 - 1, y - 9, 2, blink ? 1 : 3);
    g.fillRect(x - 1, y - 5, 2, 1);
    g.fillStyle = "#89ee85";
    g.fillRect(x - 3, y - 4, 7, 4);
    g.fillRect(x + 4, y - 4, 4, 2);
    g.fillRect(x + 7, y - 6 + round(sin(t * 8)), 2, 3);
    oval(g, x, y + 1, 18, 5, "#302551");
    oval(g, x, y, 18, 4, "#9979ec");
    oval(g, x, y - 1, 16, 2, "#ebbbff");
    for (let k = -2; k <= 2; k++) {
      g.fillStyle = (k + Math.floor(t * 4)) % 3 ? "#6bffdb" : "#fff4ae";
      g.fillRect(x + k * 6 - 1, y + 1, 3, 2);
    }
  }
}

function planet(g, x, y, r, colors, t) {
  glow(g, x, y, r * 1.6, colors[1], 0.48);
  for (let j = -r; j <= r; j++) {
    const half = Math.floor(sqrt(r ** 2 - j ** 2));
    for (let i = -half; i <= half; i++) {
      const band = (j + 0.27 * i) / r + 0.04 * sin(t + i * 0.26);
      const shade = (i * 0.65 + j * 0.4) / r;
      const stripe = sin(band * 14) + 0.55 * sin(band * 33);
      const c = shade < -0.58 ? 0 : shade > 0.5 ? 4 : shade > 0.22 ? 3 : stripe > 0.7 ? 1 : stripe < -1 ? 3 : 2;
      g.fillStyle = colors[c];
      g.fillRect(x + i, y + j, 1, 1);
    }
  }
}

function nebula(g, w, h, t) {
  const x = round(w * 0.23), y = round(h * (w < 230 ? 0.255 : 0.37) + 3 * sin(t * 0.65));
  const r = round(Math.min(w * 0.12, h * 0.165));
  const ring = side => {
    for (let k = 0; k < 4; k++) {
      g.fillStyle = ["#ff9b68", "#ffda92", "#fff2c9", "#ffb590"][k];
      for (let j = 0; j <= 300; j++) {
        const a = PI * j / 300;
        const dx = (1.58 * r + k * 2) * cos(a);
        const dy = side * (0.3 * r + k) * sin(a) - 0.32 * dx;
        g.fillRect(x + round(dx), y + round(dy), 2, 1);
      }
    }
  };
  ring(-1);
  planet(g, x, y, r, ["#fff1ac", "#ffcc7f", "#fb9065", "#db5271", "#862763"], t);
  ring(1);
  planet(g, round(w * 0.8 + cos(t * 0.34) * 8), round(h * 0.22 + sin(t) * 3), 11,
    ["#e8eaff", "#c0b3ff", "#9f7df2", "#7f50c0", "#4d2885"], t);
  for (let i = 0; i < 18; i++) {
    const [u, v, d] = dust[i];
    const px = round(wrap(u + t * 0.009) * w);
    const py = round(h * (0.6 + v * 0.36 - 0.26 * px / w));
    const size = 2 + round(d * 4);
    oval(g, px, py, size, size - 1, "#522155");
    g.fillStyle = "#b95a86";
    g.fillRect(px - size + 1, py - size + 2, size, 2);
  }
}

function galaxy(g, w, h, t) {
  const x = round(w * 0.72), y = round(h * (w < 200 ? 0.255 : 0.31));
  const r = Math.min(w * 0.36, h * 0.64);
  glow(g, x, y, r, "#6731ef", 0.62);
  glow(g, x, y, r * 0.52, "#fb76dc", 0.55);
  for (let i = 0; i < dust.length; i++) {
    const [u, v, d, b] = dust[i];
    const a = u * 6.7 + (i % 3) * tau / 3 + v * 0.6 - t * 0.095;
    const dx = r * u * cos(a);
    const dy = r * (0.38 * u * sin(a) + 0.15 * (d - 0.5)) - dx * 0.32;
    g.globalAlpha = (1 - u * 0.9) * b;
    g.fillStyle = ["#ff97e4", "#82dfff", "#f5deff"][i % 3];
    g.fillRect(x + round(dx), y + round(dy), 2, 2);
  }
  g.globalAlpha = 1;
  glow(g, x, y, 19, "#fff5ae");
  spark(g, x, y, 7, "#ffefc5");
  for (let i = 0; i < 3; i++) {
    const progress = wrap(t * 0.14 + i / 3);
    const cx = round((0.44 - progress * 0.54) * w);
    const cy = round((0.62 * progress + i * 0.09) * h);
    for (let j = 0; j < 40; j++) {
      g.globalAlpha = (1 - j / 40) ** 2;
      g.fillStyle = "#a5dbff";
      g.fillRect(cx + j, cy - round(j * 0.62), 2, 2);
    }
    g.globalAlpha = 1;
    spark(g, cx, cy, 4, "#fffac6");
  }
}

function summit(g, w, h, t) {
  g.save();
  g.translate(0, round(h * 0.46));
  aurora(g, w, h, t);
  g.restore();
  const x = round(w * 0.155), y = round(h * 0.36);
  const pulse = 1 + 0.12 * sin(t * 2.6);
  glow(g, x, y, 57 * pulse, "#ff9c6b", 0.52);
  glow(g, x, y, 28 * pulse, "#ffdb56", 0.88);
  for (let k = -9; k <= 9; k++) {
    g.fillStyle = "#ffc664";
    g.fillRect(x + k, y + k, 1, 1);
    g.fillRect(x + k, y - k, 1, 1);
  }
  spark(g, x, y, round(16 * pulse), "#ffdb67");
  spark(g, x, y, round(10 * pulse), "#fffbe5");
  const points = [[0, -5], [-6, -10], [-12, -8], [-13, -2], [-10, 4], [0, 13], [10, 4], [13, -2], [12, -8], [6, -10]];
  const size = Math.min(w * 0.009, h * 0.012);
  const cx = round(w * 0.84), cy = round(h * 0.39);
  points.forEach(([a, b], i) => {
    const [c, d] = points[(i + 1) % points.length];
    g.fillStyle = "#ffd1ed88";
    for (let s = 1; s < 6; s++) {
      g.fillRect(cx + round((a + (c - a) * s / 6) * size), cy + round((b + (d - b) * s / 6) * size), 1, 1);
    }
    spark(g, cx + round(a * size), cy + round(b * size), round(2 + sin(t * 2 + i)), "#ffdded");
  });
}

function comets(g, w, h, t) {
  const mx = round(w * 0.2), my = round(h * (w < 200 ? 0.25 : 0.3));
  glow(g, mx, my, 38, "#7cd8ff", 0.45);
  oval(g, mx, my, 13, 13, "#fff4cc");
  oval(g, mx + 5, my - 2, 11, 11, "#182052");
  for (let i = 0; i < 6; i++) {
    const p = wrap(t * (0.11 + (i % 3) * 0.035) + i / 6);
    const cx = round((1.1 - p * 1.25) * w);
    const cy = round((0.14 + (i % 4) * 0.14 + p * 0.34) * h);
    const tint = i % 2 ? "#94f2ff" : "#ffd896";
    for (let j = 0; j < 34; j++) {
      g.globalAlpha = (1 - j / 34) ** 2 * 0.9;
      g.fillStyle = tint;
      g.fillRect(cx + j, cy - round(j * 0.38), 2, j < 8 ? 2 : 1);
    }
    g.globalAlpha = 1;
    glow(g, cx, cy, 11, tint, 0.7);
    spark(g, cx, cy, 4, "#fffbe8");
  }
}

const scenes = [villageSky, lanterns, cloudSea, jetstream, stratosphere, aurora, orbit, visitors, nebula, comets, galaxy, summit];
