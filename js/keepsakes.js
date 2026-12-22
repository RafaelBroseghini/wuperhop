import { ALTITUDE_ZONES, CONFIG, QUESTIONS } from "./questions.js";
import { drawSky, glow, seededRand } from "./sky.js";

// Fragments stay in the browser. A personalized link doesn't require storage.
const names = new URLSearchParams(location.hash.slice(1));
function nameFor(key, fallback) {
  const value = names.get(key)?.trim() || fallback;
  return Array.from(value.replace(/\s+/g, " ")).slice(0, 32).join("");
}
export const recipient = nameFor("to", CONFIG.recipient);
export const sender = nameFor("from", CONFIG.sender);

const inks = {
  x: "#421e3d", w: "#fff5d7", r: "#ef4761", g: "#63e0c1",
  y: "#ffbc4d", b: "#9a5037", p: "#9271cc", a: "#537cd0"
};

// One decorative stamp per memory on the printed postcard.
const souvenirs = [
  ["..w.w....", ".w...w...", "..w.w....", "xxxxxxx..", "xbbbbxxxx", "xgrggx.wx", "xggggxxxx", ".xggx....", "..xx....."],
  ["....x....", "...xyx...", "..xyryx..", "..xyyyx..", ".xryyryx.", ".xyyryyx.", "xyyyyyyyx", "xbbbbbbbx", ".xxxxxxx."],
  ["..x...x..", ".xyx.xyx.", ".xryxyyx.", "xryyryyrx", ".xryyyrx.", "..xrrrx..", "...xxx...", "....x....", "....x...."],
  [".w...w...", "..w.w....", "..www....", "xxxxxxx..", "xwbbwxxxx", "xrrwrx.wx", "xrwwrxxxx", ".xrrx....", "..xx....."],
  ["...xxx...", "...xyx...", "..xxxxx..", ".xywwwyx.", "xywwxwwyx", "xywwxxwyx", "xywwwwwyx", ".xywwwyx.", "..xxxxx.."],
  ["..xx.xx..", ".xywxwwx.", "xwwyywwwx", "xrwrrrwrx", "xrwrrrwrx", ".xwrwrwx.", ".xwrwrwx.", ".xrrwrrx.", "..xxxxx.."],
  [".....xxxx", "....xwwax", "...xwwax.", "x.xwwax..", "xwwwwx...", ".xwwx....", ".xwax....", "xax.x....", "xx......."],
  [".xxxxxxx.", "xppwppwax", "xwwwwwwwx", "xaawggwpx", "xaawggwpx", "xwwwwwwwx", "xppwaawgx", ".xxxxxxx.", ".x.x.x.x."],
  [".xxxx....", "xggggx...", "xggxxx...", "xggx.....", ".xggx.xx.", "..xggxggx", "...xggggx", "....xgggx", ".....xxx."],
  ["...xxxxxx", "...xyyyyx", "...xyxxyx", "...xyx.xy", "...xyx.xy", ".xxxyxxxy", "xyyyxyyyx", "xyyyxyyyx", ".xxx.xxx."],
  [".........", "xxxxxxxxx", "xwrrrrrwx", "xwwrrrwwx", "xwrrwrrwx", "xwwrrrwwx", "xwwwrwwwx", "xxxxxxxxx", "........."]
];

function drawSouvenir(g, index, x, y) {
  const rows = souvenirs[index] ?? souvenirs.at(-1);
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (!inks[row[i]]) continue;
      g.fillStyle = inks[row[i]];
      g.fillRect(x + i, y + j, 1, 1);
    }
  });
}

// Sample the actual glyphs once, then fly each point via a heart-shaped orbit.
function starMap() {
  const mask = document.createElement("canvas");
  const g = mask.getContext("2d");
  const font = '16px "Press Start 2P", sans-serif';
  const text = recipient.toUpperCase();
  g.font = font;
  mask.width = Math.ceil(g.measureText(text).width) + 4;
  mask.height = 26;
  g.font = font;
  g.fillText(text, 2, 20);
  const { width, height } = mask;
  const data = g.getImageData(0, 0, width, height).data;
  const stars = [];
  const random = seededRand(251226);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 110) continue;
      // Golden-angle spacing keeps even a one-letter name's heart complete.
      const a = stars.length * 2.399963;
      stars.push({
        x: x - width / 2, y: y - 12, startX: random(), startY: random() * 0.68,
        heartX: Math.sin(a) ** 3,
        heartY: (5 * Math.cos(2 * a) + 2 * Math.cos(3 * a) + Math.cos(4 * a) - 13 * Math.cos(a) - 2) / 16,
        phase: random()
      });
    }
  }
  return { width, stars };
}

function ease(t) {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
}

let map;
// Everything below is laid out in CSS pixels; density maps those onto the
// canvas, which is drawn at device resolution.
function nameLayout(canvas) {
  map ??= starMap();
  const { clientWidth: w, clientHeight: h } = canvas;
  const density = canvas.width / w;
  const ideal = Math.min(w * 0.82 / map.width, h / 145, 8);
  // Whole device pixels between stars keep the lettering perfectly even.
  let step = Math.round(ideal * density);
  if (step * map.width > w * density * 0.94) step -= 1;
  return { w, h, density, scale: step > 0 ? step / density : ideal };
}

// The name is fully assembled at 5.7s. Hit the closest lit pixel, allowing
// for a fingertip, rather than treating the whole top of the screen as text.
export function starAt(canvas, age, x, y) {
  if (age < 5.7) return null;
  const { w, h, scale } = nameLayout(canvas);
  let nearest = null;
  let distance = 24;
  for (const s of map.stars) {
    const px = w / 2 + s.x * scale;
    const py = h * 0.205 + s.y * scale;
    const d = Math.hypot(px - x, py - y);
    if (d < distance) {
      distance = d;
      nearest = { x: px / w, y: py / h, pitch: s.x / map.width + 0.5 };
    }
  }
  return nearest;
}

export function drawDedication(g, age) {
  const { w, h, density, scale } = nameLayout(g.canvas);
  const snap = v => Math.round(v * density) / density;
  const radius = Math.min(w * 0.2, h * 0.115);
  g.save();
  g.scale(density, density);
  for (const s of map.stars) {
    const gather = ease((age - 0.6 - 0.55 * s.phase) / 1.9);
    const spell = ease((age - 3.7 - 0.45 * s.phase) / 1.55);
    const x = w * 0.5 + radius * s.heartX;
    const y = h * 0.205 + radius * s.heartY;
    const px = s.startX * w * (1 - gather) + x * (gather - spell) + (w / 2 + s.x * scale) * spell;
    const py = s.startY * h * (1 - gather) + y * (gather - spell) + (h * 0.205 + s.y * scale) * spell;
    const twinkle = Math.cos(age * 4 + s.phase * 12);
    const size = Math.max(1, snap((1 - spell) * (2.5 + twinkle) + spell * scale * 0.72));
    g.globalAlpha = ease(age - 0.45) * (0.83 + 0.16 * twinkle);
    g.fillStyle = s.phase < 0.4 ? "#ffdd88" : "#fffce6";
    g.fillRect(snap(px), snap(py), size, size);
    if (twinkle > 0.93 && s.phase < 0.25) {
      const flare = (twinkle - 0.93) / 0.07 * Math.min(9, w * 0.015);
      glow(g, px, py, flare * 2, "#ffba59", 0.6);
      g.fillStyle = "#fffdf0";
      g.fillRect(px - flare, py, size + 2 * flare, 1);
      g.fillRect(px, py - flare, 1, size + 2 * flare);
    }
  }
  g.restore();
}

export async function savePostcard(world, destination, wish = "") {
  await document.fonts.ready;
  const paper = document.createElement("canvas");
  paper.width = 1800;
  paper.height = 1200;
  const g = paper.getContext("2d");
  g.fillStyle = "#fff0d2";
  g.fillRect(0, 0, paper.width, paper.height);
  g.strokeStyle = "#aa633d";
  g.lineWidth = 4;
  g.strokeRect(22, 22, 1756, 1156);

  // Render a fixed print composition, independent of the phone's aspect ratio
  // and of any UI or fireworks visible at the instant the player saves.
  const art = document.createElement("canvas");
  art.width = 340;
  art.height = 148;
  const pixels = art.getContext("2d");
  drawSky(pixels, null, ALTITUDE_ZONES.length - 1, 2.4);
  world.drawBalloon(pixels, 170, 83);
  g.imageSmoothingEnabled = false;
  g.drawImage(art, 50, 50, 1700, 740);
  g.textAlign = "center";
  g.fillStyle = "#ffe4a2";
  g.font = '28px "Press Start 2P"';
  g.fillText(CONFIG.title, 900, 126);
  g.fillStyle = "#fff6e5";
  g.font = '600 84px Caveat, cursive';
  g.fillText(`For ${recipient}`, 900, 261, 1030);

  if (wish) {
    g.fillStyle = "#24143ccc";
    g.fillRect(50, 635, 1700, 155);
    g.fillStyle = "#ffe4a2";
    g.font = '20px "Press Start 2P"';
    g.fillText("OUR CHRISTMAS WISH", 900, 679);
    g.fillStyle = "#fff6e5";
    g.font = '600 56px Caveat, cursive';
    g.fillText(wish, 900, 750, 1560);
  }

  const strip = document.createElement("canvas");
  strip.width = 340;
  strip.height = 11;
  const stamps = strip.getContext("2d");
  QUESTIONS.forEach((_, i) => drawSouvenir(stamps, i, 30 + Math.round(i * 271 / (QUESTIONS.length - 1)), 1));
  g.drawImage(strip, 50, 812, 1700, 55);
  g.fillStyle = "#442941";
  g.font = '600 86px Caveat, cursive';
  g.fillText("I love you :)", 900, 963, 1550);
  g.font = '600 56px Caveat, cursive';
  const next = destination ? `Next stop: ${destination}. ` : "";
  const signoff = [CONFIG.finaleSignoff, sender].filter(Boolean).join(", ");
  g.fillText(`${next}${signoff ? `${signoff} ` : ""}♥`, 900, 1045, 1480);
  g.font = '24px "Press Start 2P"';
  g.fillStyle = "#a44043";
  g.fillText(`NORTH STAR  •  ${CONFIG.date.toUpperCase()}`, 900, 1130, 1600);

  const image = await new Promise(resolve => paper.toBlob(resolve, "image/png"));
  if (!image) throw new Error("Could not generate postcard");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(image);
  link.download = "our-christmas-sky-2026.png";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
