import { glow } from "./sky.js";

// Coordinates are relative to the basket rim. Each rider has their own
// boarding, blink and reaction timing, but they settle into one pose together.
const outfits = [
  { hat: "#ec3854", scarf: "#63e6c5", coat: "#344973", hair: "#663133" },
  { hat: "#36c8ad", scarf: "#ffd166", coat: "#9b3456", hair: "#a55132" }
];
const ink = "#30142b", cream = "#fff8dc", skin = "#ffd6ba";

function block(g, color, x, y, w = 1, h = 1) {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}

// Mirror the same bent elbow and thumb on the outside of each rider.
function cheer(g, x, shoulder, side, coat, scarf, lift) {
  const wrist = x + side * 6;
  const cuff = shoulder - 1 - lift;
  block(g, ink, wrist - 1, cuff, 3, shoulder - cuff + 1);
  block(g, coat, wrist - Number(side > 0), cuff + 1, 2, shoulder - cuff);
  block(g, coat, x + side * 4, shoulder);
  block(g, scarf, wrist - Number(side > 0), cuff, 2);
  block(g, cream, wrist - 1, cuff - 2, 3);
  block(g, cream, wrist - Number(side > 0), cuff - 1, 2);
  block(g, cream, wrist, cuff - 3);
  block(g, cream, wrist - side * 2, cuff - 1);
}

function drawRider(g, x, y, i, pose, t, movement) {
  const side = i ? 1 : -1;
  const { hat, scarf, coat, hair } = outfits[i];
  const chill = movement && pose === "cold" && t % 3.5 < 0.75;
  const raised = pose === "cheer";
  const looking = pose === "awe" && (!movement || t % 4.8 < 3.6);
  const close = pose === "together";
  const bounce = movement && raised ? Math.round(Math.abs(Math.sin(t * 9)) * 2) : 0;
  const head = x - (close ? side : 0) + (chill ? Math.round(Math.sin(t * 30)) : 0);
  const top = y - 10 - bounce - Number(looking);

  // Coat, scarf and hands. Leave the coat anchored when they jump for joy.
  block(g, coat, x - 3, top + 8, 7, y - top - 8);
  block(g, scarf, x - 3, top + 8, 7);
  if (raised) {
    cheer(g, x, top + 9, side, coat, scarf, Number(bounce > 0));
  } else {
    block(g, scarf, x + side * 4 - Number(side < 0), top + 8 + Number(movement && Math.sin(t * 8) > 0), 2);
  }

  block(g, hair, head - 3, top + 3, 7, 5);
  block(g, skin, head - 2, top + 4, 5, 4);
  block(g, "#ff9290", head - 2, top + 6);
  block(g, "#ff9290", head + 2, top + 6);
  const blink = movement && t % 4.3 > 4.14;
  for (const d of [-1, 1]) {
    if (close || blink) block(g, ink, head + (d < 0 ? -2 : 1), top + 5, 2);
    else block(g, ink, head + d, top + 5 - Number(looking), 1, looking ? 2 : 1);
  }
  if (raised || looking) block(g, "#91263c", head, top + 6, 1, raised ? 2 : 1);
  block(g, hat, head - 2, top + 1, 5, 2);
  block(g, hat, head - 3, top + 2, 7);
  block(g, cream, head - 3, top + 3, 7);
  block(g, cream, head + side * 2 - 1, top, 2, 2);
  if (chill) {
    block(g, cream, x - 1, top + 7);
    block(g, cream, x + 1, top + 7);
    block(g, cream, x - 2, top + 8, 5);
  }
}

export function drawCouple(g, cx, rim, boarding, pose, time, movement) {
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1;
    const t = boarding - i * 0.4;
    const step = Math.min(1, Math.max(0, t / 1.1));
    const hop = Math.max(0, (step - 0.61) / 0.39);
    const x = cx + side * (4 + Math.round(26 * (1 - step)));
    const y = rim + Math.round(6 * (1 - hop) - 8 * Math.sin(hop * Math.PI) - Math.abs(Math.sin(4 * Math.PI * step)));
    if (hop < 1) {
      block(g, ink, x - 2, y, 2, 2);
      block(g, ink, x + 1, y, 2, 2);
    }
    drawRider(g, x, y, i, pose, time + i * 0.24, movement);
  }
  if (pose === "together") {
    // Rest in the small gap between the burner flame and their hats, and let
    // the glow do the beating so the heart never touches either one.
    const y = rim - 14;
    glow(g, cx, y + 2, 7, "#ff668d", 0.5 + (movement ? 0.2 * Math.sin(time * 3) : 0));
    block(g, ink, cx - 3, y, 7, 3);
    block(g, ink, cx - 2, y + 3, 5);
    block(g, ink, cx - 1, y + 4, 3);
    block(g, "#ff5072", cx - 2, y, 2);
    block(g, "#ff5072", cx + 1, y, 2);
    block(g, "#ff5072", cx - 2, y + 1, 5, 2);
    block(g, "#ff5072", cx - 1, y + 3, 3);
    block(g, "#ff5072", cx, y + 4);
    block(g, cream, cx - 1, y + 1);
  }
}
